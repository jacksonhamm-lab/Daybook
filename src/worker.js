// Arcadia's Worker (the app was Daybook; the Worker is still named daybook): the sync, push, sky and model APIs and the reminder cron. Everything else is a static asset.

import { sendPush } from './push.js';
import { schoolReminders } from './school-reminders.js';
import { DurableObject } from 'cloudflare:workers';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Each sync code's state lives in its own Durable Object. It's strongly consistent:
// KV could hand the other device a minute-old copy, which then overwrote newer changes.
// Every read and compare-and-write runs one at a time inside the object.
export class Store extends DurableObject {
  async read() { return (await this.ctx.storage.get('state')) || null; }
  // first use: carry over the copy that used to live in KV
  async seed(old) {
    const cur = await this.ctx.storage.get('state');
    if (cur) return cur;
    const start = old && old.data ? old : { rev: 0, data: null };
    if (start.data) await this.ctx.storage.put('state', start);
    return start;
  }
  async write(rev, data) {
    const cur = (await this.ctx.storage.get('state')) || { rev: 0 };
    if ((cur.rev || 0) !== rev) return { ok: false, rev: cur.rev || 0 };
    const next = { rev: rev + 1, at: Date.now(), data };
    await this.ctx.storage.put('state', next);
    return { ok: true, rev: next.rev, at: next.at };
  }
}
const storeFor = (hash, env) => env.STORE.get(env.STORE.idFromName(hash));
async function readState(hash, env) {
  const stub = storeFor(hash, env);
  return (await stub.read()) || stub.seed(await env.SYNC.get('state:' + hash, 'json'));
}
const writeState = (hash, env, rev, data) => storeFor(hash, env).write(rev, data);

// Sync store: one JSON blob per sync code, keyed by the hash of the code so the
// code itself is never written down. SYNC_KEYS (a secret) lists the allowed hashes.
async function syncApi(request, env) {
  const code = (request.headers.get('x-sync-key') || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!code || code.length < 16) return json({ error: 'missing code' }, 401);
  const hash = await sha256(code);
  const allowed = (env.SYNC_KEYS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!allowed.includes(hash)) return json({ error: 'unknown code' }, 401);

  if (request.method === 'GET') return json(await readState(hash, env));
  if (request.method === 'PUT') {
    const body = await request.text();
    if (body.length > 2000000) return json({ error: 'too large' }, 413);
    let data;
    try { data = JSON.parse(body); } catch (e) { return json({ error: 'bad json' }, 400); }
    const cur = await readState(hash, env);   // also makes sure the KV copy has been carried over first
    // an older app copy never removes keys it doesn't know
    if (cur && cur.data && data && typeof data === 'object' && !Array.isArray(data)) {
      for (const k of Object.keys(cur.data)) if (!Object.prototype.hasOwnProperty.call(data, k)) data[k] = cur.data[k];
    }
    const res = await writeState(hash, env, +(request.headers.get('if-match') || 0), data);
    if (!res.ok) return json({ error: 'conflict', rev: res.rev }, 409); // caller re-reads and merges
    return json({ rev: res.rev, at: res.at });
  }
  return json({ error: 'method not allowed' }, 405);
}

/* ---------------- reminders ----------------
   Every minute the cron reads each synced state, works out what is due in the
   user's own timezone, and pushes it. A per-day "sent" list stops repeats. */

async function auth(request, env) {
  const code = (request.headers.get('x-sync-key') || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!code || code.length < 16) return null;
  const hash = await sha256(code);
  const allowed = (env.SYNC_KEYS || '').split(',').map(s => s.trim()).filter(Boolean);
  return allowed.includes(hash) ? hash : null;
}

async function pushApi(request, env, url) {
  const hash = await auth(request, env);
  if (!hash) return json({ error: 'unknown code' }, 401);
  const subsKey = 'push:' + hash;
  const subs = (await env.SYNC.get(subsKey, 'json')) || [];

  if (url.pathname === '/api/push/subscribe' && request.method === 'POST') {
    const sub = await request.json();
    if (!sub || !sub.endpoint || !sub.keys) return json({ error: 'bad subscription' }, 400);
    const next = subs.filter(s => s.endpoint !== sub.endpoint);
    next.push({ endpoint: sub.endpoint, keys: sub.keys, added: Date.now() });
    await env.SYNC.put(subsKey, JSON.stringify(next));
    const index = (await env.SYNC.get('subs-index', 'json')) || [];
    if (!index.includes(hash)) await env.SYNC.put('subs-index', JSON.stringify([...index, hash]));
    return json({ ok: true, devices: next.length });
  }
  if (url.pathname === '/api/push/unsubscribe' && request.method === 'POST') {
    const { endpoint } = await request.json();
    await env.SYNC.put(subsKey, JSON.stringify(subs.filter(s => s.endpoint !== endpoint)));
    return json({ ok: true });
  }
  if (url.pathname === '/api/push/test') {
    if (!subs.length) return json({ error: 'no devices registered' }, 400);
    await deliver(hash, subs, { title: 'Arcadia', body: 'Reminders are working.', tag: 'test' }, env);
    return json({ ok: true, devices: subs.length });
  }
  return json({ error: 'not found' }, 404);
}

// Read, change, compare-and-write; retry if a device synced in between.
async function mutateState(hash, env, fn) {
  for (let i = 0; i < 3; i++) {
    const cur = await readState(hash, env);
    if (!cur.data) return false;
    const next = fn(JSON.parse(JSON.stringify(cur.data)));
    if (!next) return false;
    if ((await writeState(hash, env, cur.rev || 0, next)).ok) return true;
  }
  return false;
}

async function reminderApi(request, env) {
  const hash = await auth(request, env);
  if (!hash) return json({ error: 'unknown code' }, 401);
  const { id, action, date } = await request.json();
  const day = date || localNow('UTC').date;
  const ok = await mutateState(hash, env, S => {
    const t = (S.tasks || []).find(x => x.id === id);
    if (!t) return null;
    t.u = Date.now();
    if (action === 'done') {
      if (t.repeat) { t.doneOn = t.doneOn || {}; t.doneOn[day] = true; } else t.done = true;
    } else if (action === 'snooze') {
      const d = new Date(day + 'T12:00:00Z');
      d.setUTCDate(d.getUTCDate() + 1);
      t.date = d.toISOString().slice(0, 10);
      if (t.repeat) { t.doneOn = t.doneOn || {}; t.doneOn[day] = true; } // today's run is handled
    }
    return S;
  });
  // Let it fire again tomorrow.
  if (ok && action === 'snooze') {
    const sent = (await env.SYNC.get('sent:' + hash, 'json')) || { keys: [] };
    sent.keys = (sent.keys || []).filter(k => k !== 't:' + id);
    await env.SYNC.put('sent:' + hash, JSON.stringify(sent), { expirationTtl: 172800 });
  }
  return json({ ok });
}

async function deliver(hash, subs, payload, env) {
  const dead = await Promise.all(subs.map(s => sendPush(s, payload, env)));
  const alive = subs.filter((s, i) => !dead[i]);
  if (alive.length !== subs.length) await env.SYNC.put('push:' + hash, JSON.stringify(alive));
}

// "now" as the user sees it, e.g. { date: '2026-09-24', hm: '08:05', dow: 3 }
export function localNow(tz) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' })
    .formatToParts(new Date()).reduce((o, p) => (o[p.type] = p.value, o), {});
  const hour = parts.hour === '24' ? '00' : parts.hour;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hm: `${hour}:${parts.minute}`,
    dow: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday),
  };
}
const dowOf = date => (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7;
export const occursOn = (t, date) => {
  if (!t.repeat) return t.date === date;
  if (t.date && date < t.date) return false;
  const w = dowOf(date), r = t.repeat.t;
  return r === 'daily' || (r === 'weekdays' && w < 5) || (r === 'weekly' && w === t.repeat.dow);
};
const isDone = (t, date) => (t.repeat ? !!(t.doneOn && t.doneOn[date]) : !!t.done);
// Fire on the minute, or up to 10 minutes late if a run was missed.
export const dueNow = (hm, target) => {
  const m = s => (+s.slice(0, 2)) * 60 + (+s.slice(3, 5));
  const diff = m(hm) - m(target);
  return diff >= 0 && diff <= 10;
};

async function runReminders(hash, env) {
  const subs = (await env.SYNC.get('push:' + hash, 'json')) || [];
  if (!subs.length) return;
  const stored = await readState(hash, env);
  const S = stored && stored.data;
  if (!S) return;
  const st = S.settings || {};
  if (st.remindOff) return;
  const tz = st.tz || 'America/Edmonton';
  let now;
  try { now = localNow(tz); } catch (e) { now = localNow('UTC'); }

  const sentKey = 'sent:' + hash;
  const sent = (await env.SYNC.get(sentKey, 'json')) || {};
  if (sent.date !== now.date) { sent.date = now.date; sent.keys = []; }
  const already = k => sent.keys.includes(k);
  const outgoing = [];

  // Morning brief
  if (st.remindDaily && dueNow(now.hm, st.remindAt || '08:00') && !already('brief')) {
    // School work isn't a task of the day: it's counted on its own
    const tasks = (S.tasks || []).filter(t => t.cat !== 'school' && occursOn(t, now.date) && !isDone(t, now.date));
    const school = (S.tasks || []).filter(t => t.cat === 'school' && !t.done && t.date === now.date).length;
    const shift = (S.shifts || {})[now.date];
    const wo = (S.workouts || {})[now.date] || {};
    const session = wo.s || (S.template || [])[dowOf(now.date)] || 'REST';
    const bits = [`${tasks.length} task${tasks.length === 1 ? '' : 's'}`];
    if (shift && shift.start && shift.end) bits.push(`shift ${shift.start}–${shift.end}`);
    if (session !== 'REST') bits.push(session + (wo.done ? ' done' : ''));
    if (school) bits.push(`${school} school due`);
    outgoing.push({ key: 'brief', payload: { title: 'Today', body: bits.join(' · '), tag: 'brief', url: '/' } });
  }

  // Hours go to Len on the Monday of payday week.
  if (st.remindSubmit !== false && dueNow(now.hm, st.remindAt || '08:00') && !already('submit')) {
    const cyc = Math.max(1, +st.payCycle || 14);
    const anchorMs = Date.parse((st.payAnchor || '2026-09-25') + 'T12:00:00Z');
    const todayMs = Date.parse(now.date + 'T12:00:00Z');
    const gapDays = Math.round((todayMs - anchorMs) / 864e5);
    const send = st.paySubmitDays == null ? 4 : +st.paySubmitDays;
    const untilPayday = ((-gapDays % cyc) + cyc) % cyc; // days from today to the next payday
    if (untilPayday === send) {
      outgoing.push({ key: 'submit', payload: { title: 'Send your hours', body: 'Payday Friday — Len enters them tomorrow', tag: 'submit', url: '/' } });
    }
  }

  // Per-task reminders. With nag mode on (settings.nag = minutes), a reminder that's still
  // open is sent again every N minutes, replacing the last one and alerting again, until
  // Done or Tomorrow is tapped. It stops at 10:30pm. The app icon badge shows how many are open.
  const mins = s => (+s.slice(0, 2)) * 60 + (+s.slice(3, 5));
  const at = t => t.snooze && t.snooze.d === now.date ? t.snooze.at : t.remind;   // +2h on a repeating task moves only today's
  const open = (S.tasks || []).filter(t => t.cat !== 'school' && t.remind && occursOn(t, now.date) && !isDone(t, now.date) && mins(at(t)) <= mins(now.hm));
  const nag = Math.max(0, st.nag == null ? 240 : +st.nag || 0);   // minutes; default every 4 hours
  sent.last = sent.last || {};
  (S.tasks || []).forEach(t => {
    if (t.cat === 'school' || !t.remind || !occursOn(t, now.date) || isDone(t, now.date)) return;
    const payload = { title: t.title, body: 'Due now · swipe for Done or Tomorrow', tag: 't:' + t.id, url: '/', id: t.id, date: now.date, badge: open.length };
    const k = 't:' + t.id + '@' + at(t);
    if (dueNow(now.hm, at(t)) && !already(k)) { outgoing.push({ key: k, payload, stamp: t.id }); return; }
    if (!nag || !already(k) || mins(now.hm) > mins('22:30')) return;
    const late = mins(now.hm) - mins(at(t)), last = sent.last[t.id] || 0;
    if (Date.now() - last < nag * 60000 - 20000) return;
    payload.body = `Still open · ${late < 60 ? late + ' min' : Math.floor(late / 60) + 'h ' + (late % 60) + 'm'} overdue · Done or Tomorrow`;
    outgoing.push({ key: null, payload, stamp: t.id });
  });

  // School: a paper or a post coming due, the residency, a new course, the Sunday look ahead
  for (const r of schoolReminders(S, now, st.remindAt || '08:00')) if (!already(r.key)) outgoing.push(r);

  // forget nag timestamps for reminders that are no longer open
  const openIds = new Set(open.map(t => t.id)); Object.keys(sent.last).forEach(id => { if (!openIds.has(id)) delete sent.last[id]; });
  if (!outgoing.length) return;
  for (const item of outgoing) {
    await deliver(hash, subs, item.payload, env);
    if (item.key) sent.keys.push(item.key);
    if (item.stamp) sent.last[item.stamp] = Date.now();
  }
  await env.SYNC.put(sentKey, JSON.stringify(sent), { expirationTtl: 172800 });
}

// Dex's 3D models (Jackson's own VRoid avatar and outfits). The repo is public, so they are
// never committed: they live in KV, already gzipped, and are sent as-is behind Access.
// Upload: npx wrangler kv key put --binding SYNC --remote "model:ski.vrm" --path models/ski.vrm.gz
async function modelApi(url, env) {
  const name = url.pathname.slice('/models/'.length);
  // Mira's voice clips (ElevenLabs, made with tools/mira-voice.mjs): KV key voice:<lang>/<line id>.mp3, sent as they are
  const v = name.match(/^voice\/(ja|en)\/([a-z]+(?:\.[a-z]+)*\.\d+)\.mp3$/);
  if (v) {
    const clip = await env.SYNC.get(`voice:${v[1]}/${v[2]}.mp3`, 'arrayBuffer');
    if (!clip) return new Response('Not found', { status: 404 });
    return new Response(clip, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=2592000, immutable', 'x-content-type-options': 'nosniff' } });
  }
  // p42: his music, songs he adds himself: KV key music:<id>.m4a, sent as they are (the list is /api/music)
  const mu = name.match(/^music\/([a-z0-9-]+)\.m4a$/);
  if (mu) {
    const song = await env.SYNC.get(`music:${mu[1]}.m4a`, 'arrayBuffer');
    if (!song) return new Response('Not found', { status: 404 });
    return new Response(song, { headers: { 'content-type': 'audio/mp4', 'cache-control': 'private, max-age=2592000, immutable', 'x-content-type-options': 'nosniff' } });
  }
  // the .vrm models, and anims.json: Dex's Mixamo clips (also private: the licence doesn't allow sharing them raw)
  if (!/^([a-z]+\.(vrm|glb)|anims\.json)$/.test(name)) return new Response('Not found', { status: 404 });
  const body = await env.SYNC.get('model:' + name, 'arrayBuffer');
  if (!body) return new Response('Not found', { status: 404 });
  return new Response(body, {
    encodeBody: 'manual',
    headers: { 'content-type': name.endsWith('.json') ? 'application/json' : 'model/gltf-binary', 'content-encoding': 'gzip', 'cache-control': 'private, max-age=2592000, immutable', 'x-content-type-options': 'nosniff' },
  });
}

// p42: the music list (id, title, artist, measured LUFS), KV key music:list, read fresh so a new song needs no new build.
// Upload: npx wrangler kv key put --binding SYNC --remote "music:m1.m4a" --path m1.m4a, then the list as music:list
async function musicList(env) {
  let j = await env.SYNC.get('music:list'); try { JSON.parse(j); } catch (e) { j = null; }
  return new Response(j || '{"tracks":[]}', { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

// The city's sky: the weather where he lives, from Open-Meteo, cached ten minutes. The place is the secret SKY_AT
// ("lat,lon", set in the dashboard so it stays out of the repo); without it, the visitor's rough place from Cloudflare.
// The page works the sun out itself from the place and the clock.
async function skyApi(request, env, ctx) {
  const cf = request.cf || {};
  const [la, lo] = (env.SKY_AT || '').split(',').map(s => parseFloat(s));
  const ok = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180;
  const [lat, lon] = ok(la, lo) ? [la, lo] : [parseFloat(cf.latitude), parseFloat(cf.longitude)];
  if (!ok(lat, lon)) return json({ error: 'no place' }, 404);
  const at = [Math.round(lat * 100) / 100, Math.round(lon * 100) / 100];
  const key = new Request(`https://sky.daybook/${at[0]},${at[1]}`), cache = caches.default;
  const priv = body => new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': 'private, max-age=600' } });
  const hit = await cache.match(key); if (hit) return priv(hit.body);
  const q = `https://api.open-meteo.com/v1/forecast?latitude=${at[0]}&longitude=${at[1]}&current=weather_code,cloud_cover,precipitation,snowfall,temperature_2m,visibility,wind_speed_10m&hourly=precipitation,snow_depth&past_hours=3&forecast_hours=1&timezone=GMT`;
  let w; try { const r = await fetch(q); if (!r.ok) throw new Error(r.status); w = await r.json(); } catch (e) { return json({ at, error: 'weather' }, 502); }
  const c = w.current || {}, h = w.hourly || {};
  const recent = (h.precipitation || []).reduce((s, x) => s + (x || 0), 0);
  const depth = (h.snow_depth || []).filter(x => x != null).pop() || 0;
  const body = JSON.stringify({ at, t: Date.now(), code: c.weather_code, cloud: c.cloud_cover, precip: c.precipitation, snowfall: c.snowfall, temp: c.temperature_2m, vis: c.visibility, wind: c.wind_speed_10m, recent, depth });
  // the Cache API won't keep a private response, so the kept copy says public; browsers get private
  ctx.waitUntil(cache.put(key, new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=600' } })));
  return priv(body);
}

/* p35: new ski films and gear for the chalet (the ski lodge). Public feeds, fetched here and kept 3 h in the edge
   cache; a feed that fails is skipped. YouTube: the long-form uploads playlist (UULF) where it exists, Shorts dropped */
const yt = q => `https://www.youtube.com/feeds/videos.xml?${q}`;
const SKI_FEEDS = [
  ['films', 'TGR', yt('playlist_id=UULFziB6WaaUPEFSE2X1TNqUTg'), { drop: /\b(bike|mtb|surf)/i }],
  ['films', 'Matchstick', yt('playlist_id=UULF_BxhpdU7sH-LEIHJ6V_CoQ')],
  ['films', 'Warren Miller', yt('playlist_id=UULFWlxX4qotbZPngfcrRDcklg')],
  ['films', 'Level 1', yt('playlist_id=UULFYK_rnKYOcQ_8X9XTgupUpA')],
  ['films', 'Red Bull Snow', yt('playlist_id=UULFTtEhdlWz5erVK734-Gn0VQ'), { keep: /\b(ski|skis|skier|skiers|skiing|freeski)/i, drop: /snowboard/i }],
  ['films', 'Armada', yt('playlist_id=UULFCfIemdHk2ap5KhzigCj8Yw')],
  ['gear', 'SkiEssentials', yt('playlist_id=UULFgijSqjxEFzRJuQwNBRrTDg')],
  ['gear', 'Atomic', yt('playlist_id=UULF1CczmIgweCWgmBBj4zGC8g')],
  ['gear', 'Newschoolers', yt('playlist_id=UULF27MqEZBoxV0Cs7ZbMtBk1g')],
  ['gear', 'Blister', yt('channel_id=UCtO_XPxffrwSiKzSJboZcBg'), { keep: /\b(ski|skis|boot|boots|binding|bindings|goggle|goggles|helmet|skin|skins|jacket|outerwear)/i, drop: /\b(bike|bikes|mtb|emtb|epic|ripley)\b/i }],
  ['gear', 'POWDER', 'https://www.powder.com/feed', { cat: /gear|apparel/i }],
  ['gear', 'SKI Mag', 'https://www.skimag.com/gear/feed/'],
  ['gear', 'SKI Mag', 'https://www.skimag.com/gear/ski-reviews/feed/'],
  ['gear', 'Outside', 'https://www.outsideonline.com/outdoor-gear/snow-sports-gear/feed/', { drop: /snowboard/i }],
];
const unent = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
function parseFeed(xml) {
  return (xml.match(/<(entry|item)[\s>][\s\S]*?<\/\1>/g) || []).slice(0, 25).map(it => {
    const tag = n => { const m = it.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`)); return m ? unent(m[1]).trim() : ''; };
    const flat = unent(it);
    const l = (it.match(/<link[^>]*href="([^"]+)"/) || [])[1] || tag('link');
    const img = (it.match(/<media:thumbnail[^>]*url="([^"]+)"/) || it.match(/<media:content[^>]*url="([^"]+)"[^>]*medium="image"/) || it.match(/<enclosure[^>]*url="([^"]+)"[^>]*type="image/) || flat.match(/<img[^>]*src="([^"]+)"/) || [])[1] || '';
    const cats = (it.match(/<category[^>]*>[\s\S]*?<\/category>/g) || []).map(c => unent(c.replace(/<\/?category[^>]*>/g, ''))).join(' | ');
    const d = Date.parse(tag('published') || tag('pubDate') || tag('updated')) || 0;
    return { t: tag('title').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), l: unent(l).trim(), img: unent(img), d, cats };
  });
}
async function skiFeedsApi(ctx) {
  const key = new Request('https://skifeeds.daybook/v1'), cache = caches.default;
  const priv = body => new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': 'private, max-age=1800' } });
  const hit = await cache.match(key); if (hit) return priv(hit.body);
  const got = await Promise.allSettled(SKI_FEEDS.map(async ([kind, src, u, o = {}]) => {
    const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(r.status);
    return parseFeed(await r.text()).filter(x => /^https:\/\//.test(x.l) && x.t && !/\/shorts\//.test(x.l) && (!o.keep || o.keep.test(x.t)) && (!o.drop || !o.drop.test(x.t)) && (!o.cat || o.cat.test(x.cats)))
      .slice(0, 8).map(x => ({ kind, src, t: x.t, l: x.l, img: /^https:\/\//.test(x.img) ? x.img : '', d: x.d }));
  }));
  const all = got.flatMap(g => g.status === 'fulfilled' ? g.value : []), seen = new Set();
  const pick = k => all.filter(x => x.kind === k && !seen.has(x.l) && seen.add(x.l)).sort((a, b) => b.d - a.d).slice(0, 40).map(({ kind, ...x }) => x);
  const body = JSON.stringify({ t: Date.now(), films: pick('films'), gear: pick('gear'), failed: got.filter(g => g.status !== 'fulfilled').length });
  if (all.length) ctx.waitUntil(cache.put(key, new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=10800' } })));
  return priv(body);
}

export default {
  async scheduled(event, env, ctx) {
    const index = (await env.SYNC.get('subs-index', 'json')) || [];
    for (const hash of index) {
      try { await runReminders(hash, env); } catch (e) {}
    }
  },

  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname.startsWith('/models/')) return modelApi(new URL(request.url), env);
    const url = new URL(request.url);
    if (url.pathname === '/api/state') return syncApi(request, env);
    if (url.pathname === '/api/sky') return skyApi(request, env, ctx);
    if (url.pathname === '/api/ski-feeds') return skiFeedsApi(ctx);
    if (url.pathname.startsWith('/api/push/')) return pushApi(request, env, url);
    if (url.pathname === '/api/reminder' && request.method === 'POST') return reminderApi(request, env);
    if (url.pathname === '/api/music') return musicList(env);
    if (url.pathname === '/api/vapid') return json({ key: env.VAPID_PUBLIC || '' });
    return env.ASSETS.fetch(request);
  },
};
