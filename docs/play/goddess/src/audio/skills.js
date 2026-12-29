// 十二位角色的招式、普攻、裝備各用哪些聲音疊起來：[音效, 音量, 晚幾秒, 音高]
const deal = (name, n, gap, volume, rise = 0) => Array.from({ length: n }, (_, i) => [name, volume, i * gap, 1 + i * rise]);

export const FX = {
  // 呂布：方天畫戟、赤兔馬
  'lubu.q': [['broad', .95, 0, .88], ['castBlade', .45]], 'lubu.q2': [['broad', .9, 0, 1.04]],
  'lubu.w': [['gallop', .95], ['gust', .4]], 'lubu.w2': [['heavy', .7], ['shove', .6]],
  'lubu.e': [['wardrum', .95], ['fury', .45, .05]], 'lubu.cleave': [['broad', .32, 0, 1.15]],
  'lubu.r': [['leap', .8, 0, .8], ['castDark', .5]], 'lubu.r2': [['slam2', 1], ['boom', .7], ['crack', .6, .04]], 'lubu.r3': [['slam', .85], ['crack', .5, .06]],
  // 趙雲：長槍
  'zhao.q': [['spear', .8]], 'zhao.q2': [['spear', .9, 0, .85], ['dragon', .6]],
  'zhao.w': [['dodge', .7], ['leap', .6]], 'zhao.w2': [['shove', .75], ['heavy', .4]], 'zhao.w3': [['shield', .7]],
  'zhao.e': [['spin', .75, 0, .9], ['spin', .7, .36, .96], ['spin', .7, .72, 1.02]],
  'zhao.r': [['gallop', .8], ['castBlade', .5]], 'zhao.r1': [['spear', .75], ['dodge', .35]], 'zhao.r2': [['dragon', 1], ['slam', .6, .05]],
  // 織田信長：鐵砲隊
  'nobu.p': [['puff', .5, 0, .95], ['puff', .4, .05, 1.05]], 'nobu.q': [['volley', .8]],
  'nobu.w2': [['puff', .4]], 'nobu.e': [['wardrum', .6], ['dodge', .5]], 'nobu.e2': [['castBlade', .6], ['edge', .8, .02, .85]],
  'nobu.r': [['drumroll', .85], ['wardrum', .7, .42]], 'nobu.r1': [['volley', 1, 0, .9], ['boom', .62]],
  // 服部半藏：手裏劍、煙霧、影子
  'hanzo.p': [['knife', .32]], 'hanzo.w': [['castPoof', .75]], 'hanzo.w2': [['poof', .8], ['boom', .4, 0, 1.3]],
  'hanzo.e': [['castPoof', .7], ['poof', .5, .06, 1.1]], 'hanzo.r': [['castDark', .8]], 'hanzo.r1': [['knife', .75], ['edge', .5]], 'hanzo.r2': [['castBlade', .8], ['poof', .7, .04]],
  // 孫尚香：弓、火箭
  'shang.q': [['leap', .6], ['dodge', .5]], 'shang.q2': [['snipe', .75]], 'shang.e': [['castBow', .6], ...deal('bow', 4, .028, .55, .03)], 'shang.r': [['castBow', .7], ['fury', .45]],
  // 米菈：撲克牌、收盤鐘
  'mira.p': [['gold', .4]], 'mira.q': deal('paper', 5, .035, .6, .02), 'mira.w': [['place', .7], ['place', .7, .07], ['place', .7, .14]], 'mira.w2': [['poof', .7], ['boom', .34, 0, 1.4], ['paper', .5]],
  'mira.e': [['castPoof', .6], ...deal('paper', 4, .03, .5, .04)], 'mira.r': [['closingBell', .95]],
  // 諸葛亮：羽扇、琴、風
  'zhuge.e': [['guqin', .95], ['whisper', .5, .35]],
  // 宙斯：雷
  'zeus.q': [['bolt', .6, 0, 1.12], ['shock', .5]], 'zeus.w': [['arc', .4]], 'zeus.w2': [['bolt', 1], ['boom', .42]], 'zeus.e': [['shield', .6], ['arc', .5]],
  'zeus.r': [['bolt', .5, 0, 1.06]], 'zeus.r2': [['bolt', 1, 0, .86], ['boom', 1], ['crack', .5, .03]],
  // 紫宮露娜：唱歌
  'luna.p': [['chime', .3]], 'luna.q': [['aria', 1]], 'luna.w2': [['heal', .35]], 'reprise.hop': [['heal', .35]], 'luna.e': [['castStage', .7], ['cheers', .5, .08]],
  // 刀霸翎：獅王
  'ren.p': [['aegis', .5]], 'ren.q': [['roar', 1], ['gust', .4]], 'ren.w': [['wardrum', .7], ['aegis', .7, .05]],
  'ren.e': [['leap', .6], ['skid', .6]], 'ren.e2': [['slam', .8], ['shove', .7]], 'ren.r': [['gong', .85], ['slam2', .7]], 'ren.r2': [['roar', 1, 0, .85], ['slam2', .9, .08]],
  // 西瓜：天上掉下來的貓掌、金龍
  'xigua.w': [['say_xigua', .8], ['gust', .4], ['shield', .4, .2]],
  // 柯基犬：叫個不停
  'corgi.w': [['skid', .5], ['patCorgi', .7]], 'corgi.bite': [['bite', .6]], 'corgi.e': [['say_corgi', .9], ['heal', .45, .15]], 'corgi.r1': [['patCorgi', .85, 0, .92], ['gust', .3]], 'corgi.r2': [['say_corgi', 1, 0, .82], ['slam', .5, .04]],
  // 裝備自己發動的效果：小聲一點，不要搶
  'item.bolt': [['arc', .3]], 'item.bomb': [['boom', .3, 0, 1.35]], 'item.knife': [['knife', .25]], 'item.splash': [['splash', .2]], 'item.split': [['edge', .22]], 'item.wave': [['castBlade', .22]], 'item.zap': [['arc', .4]],
  // ── 流派 ──
  'blood.q': [['fury', .5], ['wardrum', .5]], 'blood.ring': [['broad', 1, 0, .8], ['sip', .9, .06, .85], ['heavy', .5, .03]], 'onslaught.ring': [['broad', 1, 0, .8], ['slam', .5, .04]],
  'phoenix.peck': [['spear', .5]], 'phoenix.fly': [['spear', .6, 0, 1.18], ['castBlade', .2, 0, 1.3]], 'phoenix.q': [['phoenix', .75], ['spear', .8, 0, .92], ['spear', .5, .07, 1.1]], 'longslope.w': [['gallop', .9], ['shield', .4]], 'longslope.hit': [['shove', .55], ['heavy', .4]],
  'muskets.fire': [['musket', .55]], 'muskets.q': [['wardrum', .7], ['clack', .8, .02, .85], ['clack', .7, .11, .95]],
  'backstab.cut': [['edge', .36], ['heavy', .2]], 'backstab.q': [['castPoof', .5], ['dodge', .6], ['poof', .4, .05, 1.2]], 'doubles.throw': [['knife', .35, 0, 1.1]],
  'lionclaw.hit': [['claw', .9, 0, .8], ['swat', .3, 0, .9]], 'lionclaw.leap': [['renbalingTrial', .6], ['leap', .45]], 'lionclaw.land': [['claw', 1, 0, .68], ['slam', .55], ['heavy', .5]], 'lionclaw.q': [['roar', .7, 0, 1.12], ['leap', .8]], 'unmoved.q': [['roar', 1, 0, .86], ['slam2', .8, .04], ['gust', .5]],
  'catfist.drop': [['pawSlam', .7, .07]], 'catfist.tell': [['gust', .4]], 'catfist.slam': [['slam2', 1], ['pawSlam', 1, 0, .78], ['windOut', .6]],
  'chaser.bite': [['bite', .8]], 'chaser.leap': [['leap', .4, 0, 1.25]], 'special.pop': [['pop', .7], ['paper', .6, .04], ['chime', .3, .05, 1.335]],
  'rapid.bird': [['castBow', .6], ['gust', .4], ['blaze', .3]], 'wildfire.blast': [['boom', .34, 0, 1.25], ['blaze', .35]],
  'dealer.q': [['castChips', .7], ...deal('paper', 3, .04, .5)], 'dealer.fold': [['paper', .35, 0, .8]], 'dealer.win': [['poof', .5], ['gold', .6, .03]],
  'repeater.shoot': [['clack', .42], ['bow', .5], ['bow', .4, .025, 1.06]], 'repeater.q': [['castWind', .7], ['clack', .8, 0, .85], ['volley', .4, .05, 1.2]], 'repeater.lance': [['snipe', .95, 0, .85], ['gust', .6], ['boom', .4, .03, 1.2]], 'eightgates.burst': [['fan', .5], ['edge', .22, .02, 1.2]],
  'thunder.arc': [['arc', .42], ['shock', .4]], 'thunder.bolt': [['bolt', .55, 0, 1.18]], 'thunder.burst': [['arc', .4, 0, .85], ['shock', .3, .02]], 'thunder.q': [['bolt', .7, 0, .95], ['shield', .5], ['arc', .6, .05]], 'twice.ready': [['rune', .6], ['arc', .4]], 'twice.cast': [['castHoly', .6]], 'twice.echo': [['gong', .3, 0, 1.4], ['arc', .5]],
  'lieflat.bonk': [['knock', .8, 0, .72], ['koSplat', .85, .015]], 'rock.riff': [], 'rock.q': [['riffbig', 1, 0, 1.335], ['cheers', .5, .1]],
};
// 普攻流派的這些就是普攻：隊友的小聲一點，自己的也不壓低配樂
export const BASIC = new Set('phoenix.peck phoenix.fly muskets.fire backstab.cut doubles.throw lionclaw.hit lionclaw.leap lionclaw.land catfist.drop chaser.bite chaser.leap rapid.bird dealer.fold repeater.shoot eightgates.burst thunder.arc thunder.bolt thunder.burst rock.riff'.split(' '));
const CHORDS = [1, 1, 4 / 3, 3 / 2]; // 搖滾一輪四下：F、降B、C，第四下回到 F 重重一刷
// 會變的：第幾下、多大
export const FIT = {
  'phoenix.peck': e => ({ rate: 1 + e.n * .025 }), 'muskets.fire': e => ({ also: e.all ? [['musket', .6, .035, .9], ['volley', .45]] : null }), 'backstab.cut': e => ({ also: e.big ? [['heavy', .7], ['edge', .6, 0, .8]] : null }),
  'lionclaw.hit': e => ({ rate: 1 + e.i * .1 }), 'lionclaw.land': e => ({ volume: e.big ? 1 : .75 + .35 * (e.far ?? 0), also: e.big || e.far > .8 ? [['slam2', .7]] : null }), 'unmoved.q': e => ({ volume: .75 + .45 * e.full, also: e.all ? [['boom', .6, .05]] : null }),
  'catfist.drop': e => ({ also: e.stop ? [['slam', .8, .09], ['heavy', .6, .09]] : null }), 'chaser.bite': e => ({ volume: .75 + .35 * e.full, also: e.full >= 1 ? [['heavy', .6], ['bite', .6, .035, .8]] : null }), 'chaser.leap': e => ({ also: e.big ? [['patCorgi', .8]] : null }),
  'dealer.win': e => ({ also: e.big ? [['closingStamp', .9], ['boom', .6], ['gold', .6, .08, 1.12]] : null }), 'rock.riff': e => ({ also: e.beat ? [['riffbig', .7]] : [['riff', .56, 0, CHORDS[e.i]]] }),
  'zhao.q': e => ({ rate: 1 + (e.i ?? 0) * .045 }), 'zhao.r1': e => ({ rate: 1 + (e.i ?? 0) * .03 }), 'nobu.q': e => ({ volume: e.i >= 2 ? 1.2 : 1, rate: e.i >= 2 ? .88 : 1 }),
  'mira.r': e => ({ also: e.n >= 3 ? [['closingStamp', .9, .1], ['boom', .7, .02]] : null }), 'corgi.r1': e => ({ volume: Math.min(1.15, .6 + (e.r ?? 4) * .07) }),
  'xigua.paw': e => ({ also: e.big ? [['slam2', 1], ['pawSlam', 1, 0, .8], ['boom', .7]] : [['pawSlam', .8]] }),
};
FX['xigua.paw'] = []; FX['xigua.tell'] = []; FX['lieflat.tell'] = [];
FX['luna.w'] = []; FX['luna.e2'] = []; // 音符彈跳另外處理：越彈越高

// 留在場上一陣子的東西：start 出現時、loop 之後每隔幾秒再放一次、end 結束時
export const ZONES = {
  arrowrain: { start: [['castBow', .5], ['arrowrain', .9, .22], ['blaze', .6, .4]], loop: ['arrowrain', .5, .8], end: [['blaze', .5]] },
  banner: { start: [['banner', .9], ['wardrum', .8, .12]] }, bagua: { start: [['guqin', .8], ['rune', .7, .1]], loop: ['rune', .3, 1.4] },
  bell: { start: [['drop', .7, .1, .7]] }, chase: { start: [['scamper', .8]], loop: ['scamper', .7, .44] },
  cloudsea: { start: [['castWind', .7], ['gong', .55]], loop: ['windOut', .3, 2.6] }, concert: { start: [['concert', 1], ['cheers', .6, .3]], loop: ['cheers', .45, 1.7], end: [['say_claps', .8]] },
  embers: { start: [['blaze', .3]] }, firewall: { start: [['blaze', .9], ['banner', .5]], loop: ['blaze', .4, 1.2] }, paper: { start: [['paper', .25]] }, trapcard: { start: [] }, mud: { start: [] },
  storm: { start: [['shield', .6], ['arc', .6]], loop: ['arc', .3, .8] }, tornado: { start: [['castWind', .6], ['tornado', .75]], loop: ['tornado', .6, 2.4] }, wrath: { start: [['castHoly', .8], ['bolt', .5, .15, .8]] },
};
export const SHOTS = { // 名字後面加 Big：大一號的那種（連珠箭站住射的）
  bark: [['patCorgi', .85]], dragon: [['dragon', .95], ['gust', .5]], shuriken: [['spin', .7], ['knife', .5]], gust: [['fan', .7], ['castWind', .55]],
  arrow: [['bow', .5]], swift: [['bow', .5, 0, 1.08]], swiftBig: [['bow', .55, 0, .92], ['snipe', .22, 0, 1.2]], arrow2: [['bow', .22, 0, 1.12]], card: [['paper', .45]], bolt: [['shock', .42]], note: [], wind: [['fan', .6]], yap: [['patCorgi', .34, 0, 1.08]], light: [], suit: [['paper', .5]], firebird: [['gust', .4, 0, 1.3], ['blaze', .3]], jade: [], blade: [], riff: [],
};
// 近戰的普攻。流派有自己的就用流派的；空的表示聲音跟著它的特效走（上面 BASIC）
export const SWINGS = {
  blood: [['broad', .55, 0, .95], ['gust', .16, 0, 1.3]], backstab: [['knife', .6]], phoenix: [], muskets: [], lionclaw: [], catfist: [], chaser: [], thunder: [],
  lubu: [['broad', .5]], zhaoyun: [['spear', .5]], nobunaga: [['puff', .5]], hanzo: [['knife', .55]], renbaling: [['bite', .5], ['renbalingTrial', .22]], xigua: [['swat', .55]] };
// 五聲音階往上爬（配樂是 F 大調，樣本是 C）
export const LADDER = [0, 2, 5, 7, 9, 12, 14].map(n => 2 ** (n / 12));

// 誰在哪一招喊哪一句（casts 裡每人兩句）
export const LINES = {
  lubu: { w: 1, e: 0, r: 0 }, zhaoyun: { w: 0, e: 1, r: 1 }, nobunaga: { q: 1, e: 0, r: 0 }, hanzo: { w: 0, e: 0, r: 1 }, shangxiang: { q: 0, w: 1, e: 1, r: 0 }, zhuge: { q: 0, w: 1, r: 0 }, zeus: { q: 0, w: 1, r: 1 },
};
// 選角時的招呼：沒有台詞的用代表聲音
export const HELLO = { luna: [['aria', .8]], mira: [['castChips', .9], ['gold', .5, .2]] };
