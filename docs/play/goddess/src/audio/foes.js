// 怪物的聲音：叫聲、挨打、遠程、招式、頭目
export const CALLS = {
  sparrow: 'sparrow', woodpecker: 'woodpecker', crane: 'suona', goose: 'goose', rooster: 'rooster', mosquito: 'mosquito', drumfrog: 'frog', cicada: 'cicada', beetle: 'beetle', frogking: 'bullfrog',
  cricket: 'cricket', crow: 'crow', scarecrow: 'moan', boar: 'boar', tiger: 'tiger', penguin: 'tootle', reindeer: 'jingle', snowman: 'snowball', yeti: 'yeti', bear: 'bear', clock: 'alarmShort',
};
// 平常會自己吵的程度（0 不吵）。鳥蟲多話，菁英偶爾一聲。
export const NOISY = { sparrow: 1, woodpecker: 1.2, crane: 1.2, goose: 1.4, mosquito: .8, drumfrog: 1.2, cicada: 1.1, beetle: .6, cricket: 1, crow: 1.1, scarecrow: .5, boar: 1, penguin: 1, reindeer: 1.2, yeti: .6, rooster: .6, frogking: 1, tiger: 1, bear: 1.2 };
export const SKIN = { beetle: 'stone', clock: 'plate', scarecrow: 'cloth', snowman: 'cloth', mosquito: 'cloth', cicada: 'cloth', cricket: 'cloth', drumfrog: 'swat', frogking: 'swat' };
export const HERO_SKIN = { lubu: 'plate', zhaoyun: 'plate', nobunaga: 'plate', renbaling: 'fur', xigua: 'fur', corgi: 'fur' };

export const FOE_FX = {
  'foe.march': [['suona', .8]], 'foe.drum': [['frogdrum', .85]], 'foe.bells': [['jingle', .8], ['heal', .2, .1]], 'foe.honk': [['goose', 1], ['gust', .5]], 'foe.ram': [['beetle', .8], ['shove', .6, .1]],
  'foe.slide': [['skid', .45, 0, 1.2]], 'foe.toss': [['boar', .6]], 'foe.cracker': [['cracker', .9]], 'foe.slam': [['yeti', .7], ['slam', .85]],
  'boss.crow': [['rooster', 1], ['gust', .6]], 'boss.reveille': [['rooster', .9, 0, 1.12], ['suona', .7, .5]], 'boss.land': [['slam2', 1], ['bullfrog', .7, .08], ['splash', .5]],
  'boss.belly': [['frogdrum', 1, 0, .7], ['bullfrog', .8], ['gust', .5]], 'boss.pounce': [['roar', .9, 0, 1.05], ['leap', .7]], 'boss.crash': [['gong', .9, 0, 1.25], ['slam', .7]], 'boss.flop': [['slam2', 1, 0, .9], ['bear', .6, .3], ['crack', .6, .04]],
  'boss.ring': [['alarmShort', 1], ['boom', .4]], 'boss.hand': [['broad', .9, 0, .8], ['tock1', .8]], 'boss.wind': [['alarmShort', .7, 0, .85], ...Array.from({ length: 9 }, (_, i) => ['tick1', .5, i * (.13 - i * .008), 1 + i * .04])],
};
// 普攻：嘴、爪子、角、舌頭
export const BITES = {
  sparrow: [['chipHit', .4, 0, 1.25]], woodpecker: [['chipHit', .6, 0, .9]], goose: [['bite', .75, 0, .8]], rooster: [['claw', .9, 0, .7], ['axe', .5, 0, .8]], mosquito: [['chipHit', .3, 0, 1.6]], drumfrog: [['swat', .5, 0, .85]],
  beetle: [['knock', .7]], frogking: [['swat', .9, 0, .6], ['splash', .35]], cricket: [['claw', .5, 0, 1.15]], crow: [['claw', .6]], boar: [['knock', .7, 0, .9]], tiger: [['claw', 1, 0, .75], ['axe', .55, 0, .75]], penguin: [['chipHit', .42, 0, 1.05]],
  reindeer: [['knock', .5, 0, 1.15]], yeti: [['hammer', .7, 0, .85]], bear: [['claw', 1, 0, .6], ['hammer', .7, 0, .7]], clock: [['hammer', .9, 0, .7], ['plate', .6, 0, .7]],
};
export const FOE_SHOTS = { toot: [['suona', .42, 0, 1.1]], scream: [['cicada', .45]], pumpkin: [['dodge', .4, 0, .7]], snowball: [['dodge', .35]], snore: [['bear', .5]] };
export const SPLATS = { pumpkin: [['fruit', .5]], snowball: [['snowball', .5]] };
// 出大招之前的蓄力聲，聽到就該躲
export const WINDUP = { crow: 'rooster', leap: 'bullfrog', belly: 'bullfrog', pounce: 'tiger', crash: 'tiger', flop: 'bear', snore: 'bear' };
// 頭目登場的第一聲
export const ENTRY = { rooster: [['rooster', 1, 1.4]], frogking: [['bullfrog', 1, 1.3], ['bullfrog', 1, 2.1, .92]], tiger: [['roar', 1, 1.4]], bear: [['bear', 1, 1.3]], clock: [['alarm', 1, 1.2]] };
