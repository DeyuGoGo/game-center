// 怪物資料。tier：1 小兵、2 特殊兵、3 菁英、4 頭目。tall 是畫面上的身高。
// 每一種都是先找人打，附近沒人才往女神走。sight：看得多遠（沒寫就照等級）。loves：沒人的時候先找誰。
// armor 擋物攻、mr 擋魔攻：殼硬的用魔法打，滑溜的用刀砍。shot：遠程丟什麼。sweep：普攻會掃到旁邊多遠的人。moves：特殊招式（在 foe-moves.js）。
export const FOES = {
  // 春
  sparrow: { name: '起床麻雀', tier: 1, hp: 210, ad: 11, armor: 4, mr: 0, as: .9, range: 1.0, ms: 3.5, r: .42, xp: 6.5, gold: 8, tall: 1.62 },
  woodpecker: { name: '施工啄木鳥', tier: 2, hp: 360, ad: 21, armor: 16, mr: 4, as: .85, range: 1.0, ms: 3.4, r: .46, xp: 11, gold: 13, tall: 1.95, loves: 'lamp' },
  crane: { name: '嗩吶鶴', tier: 2, hp: 300, ad: 17, armor: 4, mr: 18, as: .6, range: 6.2, ms: 3.1, r: .46, xp: 11, gold: 13, tall: 2.35, shot: 'toot', moves: ['march'] },
  goose: { name: '大聲鵝', tier: 3, hp: 1080, ad: 30, armor: 24, mr: 14, as: 0.75, range: 1.3, ms: 2.9, r: .8, xp: 36, gold: 42, tall: 2.95, moves: ['honk'] },
  rooster: { name: '公雞王', tier: 4, hp: 5600, ad: 46, armor: 26, mr: 26, as: 0.8, range: 1.8, ms: 2.4, r: 1.25, xp: 260, gold: 260, tall: 5.6, sweep: 2, moves: ['crow', 'reveille'] },
  // 夏
  mosquito: { name: '夜間蚊子', tier: 1, hp: 150, ad: 9, armor: 0, mr: 8, as: 1.1, range: 1.0, ms: 4.5, r: .36, xp: 6, gold: 7, tall: 1.55, flies: 1.1 },
  drumfrog: { name: '鼓蛙', tier: 2, hp: 470, ad: 17, armor: 14, mr: 10, as: .7, range: 1.1, ms: 3.1, r: .5, xp: 12, gold: 14, tall: 1.95, moves: ['drum'] },
  cicada: { name: '擴音蟬', tier: 2, hp: 300, ad: 19, armor: 4, mr: 18, as: .6, range: 7.4, ms: 3.0, r: .46, xp: 12, gold: 14, tall: 2.05, shot: 'scream' },
  beetle: { name: '獨角仙', tier: 3, hp: 1250, ad: 32, armor: 62, mr: 6, as: 0.7, range: 1.4, ms: 2.8, r: .84, xp: 38, gold: 44, tall: 2.85, moves: ['ram'] },
  frogking: { name: '牛蛙王', tier: 4, hp: 7600, ad: 52, armor: 16, mr: 58, as: 0.7, range: 2.0, ms: 2.3, r: 1.5, xp: 320, gold: 320, tall: 5.1, sweep: 2.4, moves: ['leap', 'belly'] },
  // 秋
  cricket: { name: '不睡蟋蟀', tier: 1, hp: 190, ad: 13, armor: 4, mr: 4, as: 1, range: 1.1, ms: 3.7, r: .4, xp: 6.5, gold: 8, tall: 1.85, moves: ['hop'] },
  crow: { name: '搖鈴烏鴉', tier: 2, hp: 340, ad: 18, armor: 4, mr: 22, as: .95, range: 1.1, ms: 4.0, r: .44, xp: 12, gold: 15, tall: 1.95, flies: .9, steals: 7 },
  scarecrow: { name: '丟南瓜稻草人', tier: 2, hp: 370, ad: 24, armor: 8, mr: 2, as: .5, range: 7.0, ms: 2.9, r: .48, xp: 12.5, gold: 15, tall: 2.45, shot: 'pumpkin' },
  boar: { name: '鞭炮山豬', tier: 3, hp: 1400, ad: 34, armor: 40, mr: 12, as: 0.75, range: 1.4, ms: 3.0, r: .9, xp: 40, gold: 46, tall: 2.55, moves: ['crackers'] },
  tiger: { name: '秋老虎', tier: 4, hp: 10200, ad: 62, armor: 34, mr: 26, as: 0.9, range: 1.9, ms: 2.8, r: 1.35, xp: 380, gold: 380, tall: 5.6, sweep: 2.2, moves: ['pounce', 'crash'] },
  // 冬
  penguin: { name: '樂隊企鵝', tier: 1, hp: 240, ad: 11, armor: 10, mr: 4, as: .85, range: 1.0, ms: 3.3, r: .42, xp: 6.5, gold: 8, tall: 1.76, moves: ['slide'] },
  reindeer: { name: '鈴鐺麋鹿', tier: 2, hp: 500, ad: 17, armor: 14, mr: 14, as: .7, range: 1.3, ms: 3.3, r: .56, xp: 12.5, gold: 15, tall: 2.4, moves: ['bells'] },
  snowman: { name: '丟雪球雪人', tier: 2, hp: 400, ad: 20, armor: 18, mr: 0, as: .6, range: 6.8, ms: 2.9, r: .5, xp: 12.5, gold: 15, tall: 2.25, shot: 'snowball' },
  yeti: { name: '耳機雪怪', tier: 3, hp: 1550, ad: 36, armor: 24, mr: 34, as: 0.65, range: 1.6, ms: 2.7, r: .95, xp: 42, gold: 48, tall: 3.5, moves: ['slam'] },
  bear: { name: '夢遊熊', tier: 4, hp: 13200, ad: 74, armor: 42, mr: 30, as: .65, range: 2.2, ms: 2.1, r: 1.6, xp: 420, gold: 420, tall: 6.2, sight: 6.5, sweep: 2.6, moves: ['flop', 'snore'] },
  // 最後
  clock: { name: '早上六點的鬧鐘', tier: 4, hp: 63000, ad: 90, armor: 42, mr: 28, as: 0.75, range: 2.3, ms: 2.4, r: 1.7, xp: 0, gold: 0, tall: 6.8, sweep: 2.8, moves: ['ring', 'hands', 'wind'] },
};
export const LINEUP = {
  spring: { basic: 'sparrow', special: 'woodpecker', ranged: 'crane', elite: 'goose', boss: 'rooster' },
  summer: { basic: 'mosquito', special: 'drumfrog', ranged: 'cicada', elite: 'beetle', boss: 'frogking' },
  autumn: { basic: 'cricket', special: 'crow', ranged: 'scarecrow', elite: 'boar', boss: 'tiger' },
  winter: { basic: 'penguin', special: 'reindeer', ranged: 'snowman', elite: 'yeti', boss: 'bear' },
};
