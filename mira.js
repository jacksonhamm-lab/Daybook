/* Mira: what she says. Lines and the conversations built from his day; no app state is read here.
   index.html builds a plain context (APP.mira) and does the actions; city.js shows the steps. See docs/MIRA.md.
   Every line: a stable id, `say` (fixed words, no data: the part a voice clip can carry) and maybe `info` (the data,
   shown only). Her voice: warm, a little teasing, proud of him, never nagging. No em dashes. */
(() => {
  const L = {
    'greet.morning': ['Morning, sleepyhead.', 'There you are. Morning.', 'Morning. Coffee first, then the world.', 'Hey, early bird.'],
    'greet.day': ['Hey, you.', 'Look who came home.', 'Afternoon. Miss me?', 'Oh, hi. I was just thinking about you.'],
    'greet.evening': ['There you are. Long day?', 'Hey. Come sit a minute.', 'Evening. You look like you need a break.', 'Finally. I was getting bored.'],
    'greet.late': ['You should be asleep, you know.', 'Late again. I waited up.', 'Still up? Me too.', 'Can\'t sleep either?'],
    'greet.again': ['Back already? Couldn\'t stay away.', 'Hi again.', 'You again. Good.'],
    'brief.intro': ['Here\'s your day.', 'Okay. Here\'s what we\'ve got.', 'Let me catch you up.'],
    'brief.shift': ['You\'re working today.', 'The shop\'s expecting you today.', 'Work today. Wear something nice.'],
    'brief.shift.live': ['You\'re on the clock. Go be charming.', 'You\'re at work. I\'ll be here.'],
    'brief.shift.done': ['Work\'s done for today. Good.', 'You already did your shift. Nice.'],
    'brief.sess': ['You\'ve got a session today.', 'The gym\'s calling your name.', 'Training day. Don\'t make that face.'],
    'brief.sess.prog': ['You started your session. Finish it for me?', 'Halfway through a workout? Go on.'],
    'brief.sess.done': ['You already trained. I noticed.', 'Workout done. Show off.'],
    'brief.rest': ['Rest day. Doctor\'s orders. Mine.', 'No gym today. Rest, I mean it.'],
    'brief.tasks': ['Your list\'s waiting.', 'A few things on your list.', 'Here\'s what\'s on your plate.'],
    'brief.tasks.clear': ['Your list\'s clear. Look at you.', 'Everything\'s done already? Who are you?'],
    'brief.tasks.none': ['Nothing on your list. Suspicious.', 'Empty list today. Lucky you.'],
    'brief.late': ['And a few that got away from you.', 'Some of yesterday\'s are still hanging around.'],
    'brief.decide': ['Something\'s waiting on you to decide.', 'One thing needs an answer from you.'],
    'brief.school': ['School\'s got something coming up.', 'Don\'t forget your schoolwork.'],
    'brief.school.over': ['School\'s a little behind. Just saying.', 'Some schoolwork slipped. We can fix that.'],
    'brief.payday': ['Payday\'s coming.', 'Money\'s coming soon. Take me somewhere nice.'],
    'brief.submit': ['Don\'t forget your hours for Len.', 'Len needs your hours. Don\'t make him chase you.'],
    'brief.end': ['That\'s it. Go get it.', 'That\'s everything. I\'ll be here.', 'Okay, that\'s your day. Go on.'],
    'brief.end.late': ['That\'s it. Now go to bed.', 'That\'s everything. Sleep, okay?'],
    'checkin.open': ['So. How\'d today go?', 'Sit. Tell me about your day.', 'Come here. How was it?'],
    'checkin.tasks': ['These are still open.', 'What happened with these?'],
    'checkin.clear': ['Everything\'s done. I\'m a little impressed.', 'Clean list. Come here.'],
    'checkin.none': ['Quiet day. Those are allowed.', 'Nothing on the list today. Good.'],
    'checkin.sess': ['You skipped the gym today. I\'ll allow it. Once.', 'No workout today? Tomorrow, then.'],
    'checkin.good': ['Good day. Sleep well, okay?', 'Proud of you. Get some rest.'],
    'checkin.moved': ['Tomorrow, then. I\'ll remind you.', 'Okay. We go again tomorrow.'],
    'checkin.left': ['Some are still open. That\'s okay.', 'Not everything. Nobody does everything.'],
    'review.open': ['The week\'s almost over. Here\'s how it went.', 'Sunday. Let\'s look at your week.'],
    'review.hours': ['Hours at the shop.', 'Here\'s your week at work.'],
    'review.sess': ['The gym this week.', 'Your training this week.'],
    'review.study': ['Study time.', 'Your schoolwork hours.'],
    'review.tasks': ['Your list this week.', 'Here\'s what you got done.'],
    'review.good': ['Not bad at all. I\'m proud of you.', 'Good week. Really.'],
    'review.meh': ['Next week we go again. Together.', 'Some weeks are like that. New one tomorrow.'],
    'idle': ['I\'m here.', 'Mm?', 'Take your time.'],
    // M2: her calls (the phone in the apartment), her reactions anywhere, the evening nudge
    'call.one': ["Hey, it's me. Did this one happen?", "It's me. This one's still waiting."],
    'call.many': ["Hey, it's me. A few things slipped by.", "It's me. Some things got away from you today."],
    'call.none': ["Hey, it's me. Nothing's waiting. I just wanted to hear you.", "It's me. All clear. I just missed you."],
    'react.clear': ["That's everything done. I'm proud of you.", "List cleared. Come home and show off."],
    'react.best': ["New best? Look at you.", "Stronger every week. I noticed."],
    'react.home': ["Shift's done. Come home.", "Off work? Good. I'm waiting."],
    'nudge.gym': ["Still time for the gym, you know.", "Your workout's waiting. Just saying."],
    // M4: their LINK grows (a reaction), and the first talk after it tells him what's new
    'quest.clear': ["All three done. Show off.", "Quests cleared. I'm keeping count, you know.", "That's the day's three. Not bad, hunter."],
    'quest.em': ["Hey. Something just came up. Check your quests.", "Emergency. You've got till midnight.", "Drop everything. Well, almost. New quest."],
    'link.up': ["We're getting closer. I like it.", "Look at us. Closer every week.", "You keep showing up. I noticed."],
    'link.new': ["I made a few changes around here.", "Notice anything new? I did it for you.", "I've been saving something for you."],
    // M3: her holo call (gym rest, castle study clock, shop clock-in) and Tell Mira's answers
    'holo.rest': ["Breathe. I've got the clock.", "Rest. I'm counting.", "Shake it out. I'll tell you when."],
    'holo.rest.up': ["Up. Next set.", "Time. Go again.", "That's your rest. Back to it."],
    'holo.study.ask': ["Want me to keep the time?", "Studying? I'll watch the clock."],
    'holo.study.start': ["Okay. Focus. I'll keep the time.", "Clock's running. I won't distract you. Much."],
    'holo.study.on': ["Still at it? Good.", "The clock's still going. I'm watching."],
    'holo.study.hour': ["An hour in. Stretch, then back to it.", "Another hour. I'm impressed."],
    'holo.study.done': ["Good session. I'm proud of you.", "Done studying? Come tell me what you learned."],
    'holo.shop.ask': ["Clocking in? I'll watch the hours.", "At the shop? Don't forget to clock in."],
    'holo.shop.in': ["Have a good shift. I'll be here.", "Clocked in. I'll count the hours with you."],
    'tell.task': ["Got it. I'll hold you to it.", "Added. Don't make me remind you twice.", "Okay. It's on your list."],
    'tell.note': ["Noted. It's safe with me.", "I wrote it down for you."],
    'tell.huh': ["Say that again?", "Hm? Tell me again."],
    // M4: he picked what she wears
    'fit.pick': ["You like it? I'll wear it for you.", "Good choice. I knew you'd pick that one.", "This one? Okay. Just for you."],
    // p29: her phone calls, wherever he is (city.js callStep). The gym call says nudge.gym, the check-in call the check-in's own
    'call.remind': ["Hey, it's me. You asked me to remind you.", "It's me. Isn't it about time for this one?", "Hey. Time for this one."],
    'call.remind.next': ["And this one.", "One more."],
    'call.ok.done': ["Nice. One less thing.", "Good. I knew you would."],
    'call.ok.later': ["Okay. I'll call you back in two hours.", "Two hours. I'm holding you to it."],
    'call.ok.tomorrow': ["Tomorrow, then. I won't forget.", "Okay. It's on tomorrow's list."],
    'call.clockout': ["You're still clocked in. Heading home?", "Still at the shop? Your shift ended a while ago."],
    'call.clockout.still': ["Okay. I'll check on you in an hour.", "Fine. Don't stay too late."],
    'call.len': ["It's hours day. Len's waiting on yours.", "It's me. Your hours need to go to Len."],
    'call.len.done': ["Copied. Paste it to him and you're done.", "Done. Send it before you forget."],
    'call.later': ["Okay. I'll call back later.", "Later, then. I'll be around."],
    'call.study': ["Something's due for school. Don't leave it to the last minute.", "School thing coming up. Just so you know."],
    'call.pow': ["Fresh snow up at the mountain. Thought you'd want to know.", "It's dumping up there. Just saying."],
    'call.skip': ["Fine. Rest up. Tomorrow, though.", "A rest day it is. Just this once."],
    'call.week': ["It's Sunday. Let's plan your week.", "New week tomorrow. Want to set it up with me?"],
  };
  // what she says out loud when her voice is Japanese (the English stays on screen as the subtitle), by variant id
  const JA = {
    'greet.morning.1': 'おはよう、ねぼすけさん。',
    'greet.morning.2': 'あ、いた。おはよう。',
    'greet.morning.3': 'おはよう。まずコーヒー、世界はそのあとね。',
    'greet.morning.4': 'あら、早起きさんだ。',
    'greet.day.1': 'ねえ、そこのきみ。',
    'greet.day.2': 'あれ、誰かと思ったら。おかえり。',
    'greet.day.3': 'こんにちは。寂しかった？',
    'greet.day.4': 'あ、ちょうどきみのこと考えてたとこ。',
    'greet.evening.1': 'おかえり。長い一日だった？',
    'greet.evening.2': 'ねえ、ちょっと座って。',
    'greet.evening.3': 'おつかれ。ひと休みしたほうがいいって顔してる。',
    'greet.evening.4': 'やっと来た。退屈してたんだから。',
    'greet.late.1': 'もう寝てなきゃだめでしょ。',
    'greet.late.2': 'また遅いんだから。起きて待ってたよ。',
    'greet.late.3': 'まだ起きてるの？私も。',
    'greet.late.4': 'きみも眠れないの？',
    'greet.again.1': 'もう戻ってきたの？離れられないんだ。',
    'greet.again.2': 'また会ったね。',
    'greet.again.3': 'また来た。よかった。',
    'brief.intro.1': '今日の予定、言うね。',
    'brief.intro.2': 'よし。今日はこんな感じ。',
    'brief.intro.3': '今日のこと、教えてあげる。',
    'brief.shift.1': '今日はお仕事の日。',
    'brief.shift.2': '今日はお店がきみを待ってるよ。',
    'brief.shift.3': '今日は仕事。かっこいい服、着てってね。',
    'brief.shift.live.1': '今は仕事中でしょ。愛想よくね。',
    'brief.shift.live.2': 'お仕事中だね。ここで待ってる。',
    'brief.shift.done.1': '今日の仕事はおしまい。えらい。',
    'brief.shift.done.2': 'シフト、もう終わったんだ。いいね。',
    'brief.sess.1': '今日はトレーニングあるよ。',
    'brief.sess.2': 'ジムがきみを呼んでるよ。',
    'brief.sess.3': '今日はトレーニングの日。そんな顔しないの。',
    'brief.sess.prog.1': 'トレーニング、途中でしょ。私のために最後までやって？',
    'brief.sess.prog.2': 'まだ途中？ほら、がんばって。',
    'brief.sess.done.1': 'もうトレーニングしたんだ。ちゃんと見てたよ。',
    'brief.sess.done.2': 'トレーニング完了。かっこつけちゃって。',
    'brief.rest.1': '今日は休みの日。これは命令。私の。',
    'brief.rest.2': '今日はジムなし。ちゃんと休んで。本気で言ってるの。',
    'brief.tasks.1': 'やることリストが待ってるよ。',
    'brief.tasks.2': 'リストにいくつか残ってるよ。',
    'brief.tasks.3': '今日やることは、これ。',
    'brief.tasks.clear.1': 'リスト、全部終わってる。やるじゃん。',
    'brief.tasks.clear.2': 'もう全部終わったの？ほんとにきみ？',
    'brief.tasks.none.1': 'リスト、空っぽ。あやしいなあ。',
    'brief.tasks.none.2': '今日はリストなし。よかったね。',
    'brief.late.1': 'それと、取りこぼしたのがいくつか。',
    'brief.late.2': '昨日の分が、まだ残ってるよ。',
    'brief.decide.1': '決めてほしいことがあるの。',
    'brief.decide.2': 'ひとつ、きみの返事待ちだよ。',
    'brief.school.1': '学校の課題、もうすぐだよ。',
    'brief.school.2': '学校の課題、忘れないでね。',
    'brief.school.over.1': '学校のほう、ちょっと遅れてるよ。言っとくけど。',
    'brief.school.over.2': '課題、少し遅れちゃったね。大丈夫、取り戻せるよ。',
    'brief.payday.1': 'もうすぐお給料日。',
    'brief.payday.2': 'もうすぐお金入るね。どこか素敵なとこ連れてって。',
    'brief.submit.1': 'レンさんに勤務時間送るの、忘れないでね。',
    'brief.submit.2': 'レンさんが勤務時間待ってるよ。催促させちゃだめ。',
    'brief.end.1': '以上！がんばってきて。',
    'brief.end.2': 'これで全部。ここで待ってるね。',
    'brief.end.3': 'はい、今日はこんな感じ。いってらっしゃい。',
    'brief.end.late.1': '以上。さ、もう寝なさい。',
    'brief.end.late.2': 'これで全部。ちゃんと寝てね？',
    'checkin.open.1': 'それで、今日はどうだった？',
    'checkin.open.2': '座って。今日のこと聞かせて。',
    'checkin.open.3': 'こっちおいで。どうだった？',
    'checkin.tasks.1': 'これ、まだ残ってるよ。',
    'checkin.tasks.2': 'これはどうなったの？',
    'checkin.clear.1': '全部終わってる。ちょっと見直しちゃった。',
    'checkin.clear.2': 'リスト、きれいに完了。こっちおいで。',
    'checkin.none.1': '静かな一日だったね。そういう日もあっていいの。',
    'checkin.none.2': '今日はリストなし。いいね。',
    'checkin.sess.1': '今日、ジムさぼったでしょ。…今回だけ、許してあげる。',
    'checkin.sess.2': '今日はトレーニングなし？じゃあ、明日ね。',
    'checkin.good.1': 'いい一日だったね。ぐっすり眠ってね？',
    'checkin.good.2': 'えらいね。ゆっくり休んで。',
    'checkin.moved.1': 'じゃあ、明日ね。ちゃんと教えてあげる。',
    'checkin.moved.2': 'オッケー。明日またがんばろ。',
    'checkin.left.1': 'まだ残ってるのもあるけど、大丈夫。',
    'checkin.left.2': '全部じゃなくていいの。全部できる人なんていないよ。',
    'review.open.1': '今週ももうすぐおしまい。どうだったか見てみよ。',
    'review.open.2': '日曜日だね。今週を振り返ろっか。',
    'review.hours.1': 'お店で働いた時間。',
    'review.hours.2': '今週のお仕事はこんな感じ。',
    'review.sess.1': '今週のジム。',
    'review.sess.2': '今週のトレーニング。',
    'review.study.1': '勉強の時間。',
    'review.study.2': '学校の勉強、これだけやったよ。',
    'review.tasks.1': '今週のリスト。',
    'review.tasks.2': '今週できたこと。',
    'review.good.1': '全然悪くないじゃん。誇らしいよ。',
    'review.good.2': 'いい一週間だったね。ほんとに。',
    'review.meh.1': '来週またがんばろ。一緒にね。',
    'review.meh.2': 'そういう週もあるよ。明日からまた新しい一週間。',
    'idle.1': 'ここにいるよ。',
    'idle.2': 'ん？',
    'idle.3': 'ゆっくりでいいよ。',
    'call.one.1': "もしもし、私。これ、やった？",
    'call.one.2': "私だよ。これ、まだ待ってるよ。",
    'call.many.1': "もしもし、私。いくつか過ぎちゃってるよ。",
    'call.many.2': "私だよ。今日、取りこぼしちゃったのがあるよ。",
    'call.none.1': "もしもし、私。何も残ってないよ。声が聞きたかっただけ。",
    'call.none.2': "私だよ。全部大丈夫。ちょっと寂しかっただけ。",
    'react.clear.1': "全部終わったね。誇らしいよ。",
    'react.clear.2': "リスト完了。帰ってきて自慢して。",
    'react.best.1': "自己ベスト？すごいじゃん。",
    'react.best.2': "毎週強くなってる。ちゃんと見てるよ。",
    'react.home.1': "お仕事おつかれ。早く帰ってきて。",
    'react.home.2': "仕事終わった？よかった。待ってるね。",
    'nudge.gym.1': "まだジム間に合うよ。",
    'nudge.gym.2': "トレーニングが待ってるよ。言っとくけど。",
    'holo.rest.1': "深呼吸して。時間は私が見てるから。",
    'holo.rest.2': "休憩ね。数えてるよ。",
    'holo.rest.3': "ほぐしておいて。時間になったら言うね。",
    'holo.rest.up.1': "はい、次のセット。",
    'holo.rest.up.2': "時間だよ。もう一回。",
    'holo.rest.up.3': "休憩おしまい。戻って。",
    'holo.study.ask.1': "時間、私が計ってあげようか？",
    'holo.study.ask.2': "勉強する？時計は私が見てるよ。",
    'holo.study.start.1': "よし。集中して。時間は私が計るね。",
    'holo.study.start.2': "時計スタート。邪魔しないよ。たぶんね。",
    'holo.study.on.1': "まだ頑張ってる？えらい。",
    'holo.study.on.2': "時計、まだ動いてるよ。ちゃんと見てる。",
    'holo.study.hour.1': "一時間たったよ。ちょっと伸びして、また続けよう。",
    'holo.study.hour.2': "また一時間。すごいね。",
    'holo.study.done.1': "いい勉強だったね。誇らしいよ。",
    'holo.study.done.2': "勉強おわり？何を覚えたか教えてね。",
    'holo.shop.ask.1': "出勤する？時間は私が見てるね。",
    'holo.shop.ask.2': "お店にいるの？打刻、忘れないでね。",
    'holo.shop.in.1': "いいシフトになるといいね。ここで待ってる。",
    'holo.shop.in.2': "出勤したね。一緒に時間数えようね。",
    'tell.task.1': "了解。ちゃんと見てるからね。",
    'tell.task.2': "追加したよ。二回言わせないでね。",
    'tell.task.3': "うん。リストに入れたよ。",
    'tell.note.1': "メモしたよ。ちゃんと預かっとくね。",
    'tell.note.2': "書いておいたよ。",
    'tell.huh.1': "もう一回言って？",
    'tell.huh.2': "ん？もう一回教えて。",
    'link.up.1': "私たち、近づいてるね。うれしい。",
    'link.up.2': "見て、毎週もっと近くなってる。",
    'link.up.3': "ちゃんと続けてるね。気づいてるよ。",
    'link.new.1': "ちょっと部屋を変えてみたの。",
    'link.new.2': "何か新しいの、気づいた？あなたのためだよ。",
    'link.new.3': "とっておきのがあるの。",
    'fit.pick.1': "気に入った？あなたのために着るね。",
    'fit.pick.2': "いい選択。それを選ぶと思ってた。",
    'fit.pick.3': "これ？いいよ。あなただけのためにね。",
    'call.remind.1': "もしもし、私。リマインドしてって言ってたでしょ。",
    'call.remind.2': "私だよ。…これ、そろそろやる時間じゃない？",
    'call.remind.3': "ねえ、これの時間だよ。",
    'call.remind.next.1': "あと、これも。",
    'call.remind.next.2': "もうひとつ。",
    'call.ok.done.1': "いいね。ひとつ減った。",
    'call.ok.done.2': "えらい。やると思ってた。",
    'call.ok.later.1': "わかった。二時間後にまた電話するね。",
    'call.ok.later.2': "二時間ね。約束だよ。",
    'call.ok.tomorrow.1': "じゃあ明日ね。忘れないから。",
    'call.ok.tomorrow.2': "うん。明日のリストに入れておくね。",
    'call.clockout.1': "まだ出勤中になってるよ。帰る？",
    'call.clockout.2': "まだお店？シフト、とっくに終わってるよ。",
    'call.clockout.still.1': "わかった。一時間後にまた様子を見るね。",
    'call.clockout.still.2': "しょうがないな。遅くならないでね。",
    'call.len.1': "今日は勤務時間の提出日。レンさんが待ってるよ。",
    'call.len.2': "私。勤務時間、レンさんに送らなきゃ。",
    'call.len.done.1': "コピーしたよ。貼り付けて送ったら終わり。",
    'call.len.done.2': "できた。忘れないうちに送ってね。",
    'call.later.1': "わかった。あとでまたかけるね。",
    'call.later.2': "じゃあ、あとでね。近くにいるから。",
    'call.study.1': "学校の締め切りがあるよ。ギリギリにしないでね。",
    'call.study.2': "もうすぐ学校の締め切りだよ。一応ね。",
    'call.pow.1': "山に新雪だよ。知りたいかなと思って。",
    'call.pow.2': "山、すごい雪だって。一応ね。",
    'call.skip.1': "いいよ、休んで。でも明日はね。",
    'call.skip.2': "今日は休みの日ね。今回だけだよ。",
    'call.week.1': "日曜日だよ。来週の計画を立てよう。",
    'call.week.2': "明日から新しい週。一緒に準備する？",
  };
  // stable for the day: the same line until tomorrow, a different one on another day
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const line = (id, seed, info, go) => { const v = L[id] || [''], k = hash(seed + '|' + id) % v.length; return { id: id + '.' + (k + 1), say: v[k], info: info || '', go: go || '' }; };
  const band = h => h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'evening' : 'late';
  const greet = (c, again) => line(again ? 'greet.again' : 'greet.' + band(c.hour), c.date);
  const titles = (L2, n = 2) => L2.slice(0, n).map(t => t.title).join(' · ') + (L2.length > n ? ` +${L2.length - n}` : '');

  // the day: only what's there, in the order he'll meet it
  function brief(c, again) {
    const s = c.date, out = [greet(c, again), line('brief.intro', s)], T = c.tasks;
    if (c.shift.live) out.push(line('brief.shift.live', s, c.shift.since ? 'SINCE ' + c.shift.since : '', 'shop|cClock'));
    else if (c.shift.on && c.shift.over) out.push(line('brief.shift.done', s, c.shift.times));
    else if (c.shift.on) out.push(line('brief.shift', s, c.shift.times, 'shop|cClock'));
    if (c.sess.rest) out.push(line('brief.rest', s));
    else if (c.sess.done) out.push(line('brief.sess.done', s, c.sess.label + ' ✓'));
    else if (c.sess.skip) { /* p44: he said why he skipped it; she lets it be */ }
    else out.push(line(c.sess.started ? 'brief.sess.prog' : 'brief.sess', s, c.sess.label + (c.sess.prog ? ' · ' + c.sess.prog : ''), 'gym|cSess'));
    if (T.total && !T.open.length) out.push(line('brief.tasks.clear', s, `${T.total} DONE`));
    else if (T.open.length) out.push(line('brief.tasks', s, `${T.open.length} TO DO: ${titles(T.open)}`, 'apartment|cToday'));
    else if (!T.late) out.push(line('brief.tasks.none', s));
    if (T.late) out.push(line('brief.late', s, `${T.late} LATE`, 'apartment|cToday'));
    if (c.decide) out.push(line('brief.decide', s, `${c.decide} NEEDS A DECISION`, 'apartment|cDecide'));
    if (c.school.over) out.push(line('brief.school.over', s, `${c.school.over} LATE`, 'castle|cDue'));
    else if (c.school.next) out.push(line('brief.school', s, `${c.school.next.title} · ${c.school.next.when}`, 'castle|cDue'));
    if (c.pay.submit) out.push(line('brief.submit', s, c.pay.submit, 'shop|cPay'));
    else if (c.pay.soon) out.push(line('brief.payday', s, c.pay.soon));
    out.push({ ...line(c.hour >= 21 || c.hour < 5 ? 'brief.end.late' : 'brief.end', s), end: true });
    return out;
  }
  // the evening: what's still open today, one tap each; then a word on how it went
  function checkin(c, again) {
    const s = c.date, T = c.tasks, out = [greet(c, again), line('checkin.open', s)];
    if (T.open.length) out.push({ ...line('checkin.tasks', s, `${T.open.length} LEFT`), tasks: T.open.map(t => ({ id: t.id, d: t.d, title: t.title })) });
    else out.push(line(T.total ? 'checkin.clear' : 'checkin.none', s, T.total ? `${T.total} DONE` : ''));
    if (!c.sess.rest && !c.sess.done && !c.sess.skip) out.push(line('checkin.sess', s, c.sess.label, 'gym|cSess'));
    out.push({ id: 'checkin.end', say: '', info: '', end: true, after: true });
    return out;
  }
  // after the check-in's taps: how it went
  const checkinEnd = (c, r) => line(!r.left && !r.moved ? 'checkin.good' : r.left ? 'checkin.left' : 'checkin.moved', c.date + '|' + r.done + r.moved + r.left);
  // Sunday evening: the week, then the check-in
  function review(c, again) {
    const s = c.date, W = c.week, out = [greet(c, again), line('review.open', s)];
    out.push(line('review.hours', s, `${W.hours} H`, 'shop|cShifts'));
    out.push(line('review.sess', s, `${W.sessDone} OF ${W.sessPlan} SESSIONS`, 'gym|cSplit'));
    if (c.school.on) out.push(line('review.study', s, `${W.study} OF ${W.studyGoal} H`, 'castle|cStudy'));
    out.push(line('review.tasks', s, `${W.done} DONE` + (W.slipped ? ` · ${W.slipped} SLIPPED` : '')));
    out.push(line(W.good ? 'review.good' : 'review.meh', s));
    return out.concat(checkin(c, true).slice(1));
  }
  // which conversation the moment calls for
  const which = c => c.dow === 6 && c.hour >= 17 ? 'review' : c.hour >= 21 || c.hour < 5 ? 'checkin' : 'brief';
  const talk = (kind, c, again) => (kind === 'review' ? review : kind === 'checkin' ? checkin : brief)(c, again);
  /* M4: LINK, how close they are. Points come from what he has done (index.html linkPts); a level at each of these;
     each level from 2 brings one thing (a close-up pose, a thing in the apartment, an evening spot). id: what city.js checks */
  const LINK_AT = [0, 60, 160, 300, 480, 700, 960, 1260, 1600, 2000];
  const UNLOCKS = [
    { lv: 2, kind: 'pose', id: 'closeStretch', name: 'A stretch, close up' },
    { lv: 2, kind: 'fit', id: 'crimson', name: 'Her outfit in crimson' },
    { lv: 3, kind: 'thing', id: 'lights', name: 'String lights on the glass' },
    { lv: 4, kind: 'spot', id: 'eveBed', name: 'Evenings in bed with her phone' },
    { lv: 4, kind: 'fit', id: 'emerald', name: 'Her outfit in emerald' },
    { lv: 5, kind: 'pose', id: 'closeBehind', name: 'Hands behind her back' },
    { lv: 6, kind: 'thing', id: 'ramen', name: 'Late ramen on the table' },
    { lv: 6, kind: 'fit', id: 'violet', name: 'Her outfit in violet' },
    { lv: 7, kind: 'spot', id: 'eveRead', name: 'Evenings reading by the glass' },
    { lv: 8, kind: 'thing', id: 'heart', name: 'A neon heart over the bed' },
    { lv: 8, kind: 'fit', id: 'pearl', name: 'Her outfit in pearl' },
    { lv: 9, kind: 'pose', id: 'closeKiss', name: 'A kiss, blown' },
    { lv: 10, kind: 'thing', id: 'tree', name: 'A blossom tree by the glass' },
    { lv: 10, kind: 'fit', id: 'gold', name: 'Her outfit in gold' },
  ];
  /* her outfit's colours: navy is the one she came in; the rest come with LINK (UNLOCKS kind 'fit'). rgb: the shader's
     tint (city.js FIG_FS), sw: the swatch on her card */
  const FITS = [
    { id: 'navy', name: 'NAVY', rgb: null, sw: '#26304a' },
    { id: 'crimson', name: 'CRIMSON', rgb: [.8, .06, .12], sw: '#c8102e' },
    { id: 'emerald', name: 'EMERALD', rgb: [.05, .62, .38], sw: '#0c9e62' },
    { id: 'violet', name: 'VIOLET', rgb: [.5, .18, .85], sw: '#7f2ed9' },
    { id: 'pearl', name: 'PEARL', rgb: [.95, .93, .92], sw: '#efeceb' },
    { id: 'gold', name: 'GOLD', rgb: [.9, .62, .16], sw: '#e59e29' },
  ];
  window.Mira = { L, JA, LINK_AT, UNLOCKS, FITS, line, band, which, talk, brief, checkin, checkinEnd, review, idle: c => line('idle', c.date + Math.random()) };
})();
