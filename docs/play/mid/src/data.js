// Game11 v2 數值與設定。地圖、武將技能、物品全部是原創設計。

export const DT = 0.05;
export const MAP_HALF = 3200;
export const CELL = 64;
export const GRID = (MAP_HALF * 2) / CELL;

export const NEUTRAL = 2;
export const TEAMS = [
  { name: '東軍', color: '#4ea8ff', dark: '#1d4f86' },
  { name: '西軍', color: '#ff5b4d', dark: '#86241d' },
  { name: '山林', color: '#f0c75e', dark: '#7a5a12' },
];

export const WAVE = { first: 3, interval: 25, melee: 3, ranged: 1, siegeEvery: 4, growth: 0.02, growthCap: 0.6 };
export const DAY_LENGTH = 240;
export const START_GOLD = 300;
export const PASSIVE_GOLD = 1.5;
export const XP_RANGE = 1000;
export const LEVEL_XP = [0, 150, 380, 700, 1100, 1600, 2200, 2900, 3700, 4600, 5600, 6700, 7900, 9200, 10600];
export const MAX_LEVEL = LEVEL_XP.length;
export const heroKillXp = level => 100 + level * 40;
export const heroKillGold = level => 200 + level * 10;
export const respawnTime = level => 5 + level * 1.5;
export const STRUCTURE_GOLD = 250;
export const SHOP_RANGE = 900;
export const FOUNTAIN_RANGE = 650;
export const CAMP_RESPAWN = 60;

export const VISION = {
  hero: [1600, 900],
  creep: [1200, 800],
  structure: [1400, 1000],
};

export const CREEPS = {
  melee: { name: '足輕', hp: 550, armor: 2, dmg: [19, 23], range: 100, bat: 1.0, attackPoint: 0.4, speed: 320, acquire: 500, radius: 40, gold: [38, 46], xp: 50 },
  ranged: { name: '弓足輕', hp: 300, armor: 0, dmg: [21, 26], range: 500, bat: 1.0, attackPoint: 0.45, speed: 320, acquire: 550, radius: 36, gold: [44, 52], xp: 60, projectile: { kind: 'arrow', speed: 1000 } },
  siege: { name: '投石車', hp: 800, armor: 0, dmg: [40, 50], range: 690, bat: 2.7, attackPoint: 0.7, speed: 300, acquire: 700, radius: 60, gold: [66, 80], xp: 90, projectile: { kind: 'rock', speed: 700 }, vsStructure: 2.5, vsHero: 0.5 },
  wolf: { name: '山狼', hp: 420, armor: 1, dmg: [18, 22], range: 100, bat: 1.1, attackPoint: 0.35, speed: 340, acquire: 300, radius: 38, gold: [30, 38], xp: 55 },
  alpha: { name: '狼王', hp: 750, armor: 3, dmg: [30, 36], range: 100, bat: 1.2, attackPoint: 0.35, speed: 340, acquire: 300, radius: 50, gold: [60, 72], xp: 100 },
};

export const STRUCTURES = {
  tower: { name: '箭櫓', hp: 2400, armor: 13, dmg: [95, 115], range: 700, bat: 1.0, attackPoint: 0, radius: 110, projectile: { kind: 'bolt', speed: 1200 } },
  base: { name: '本陣', hp: 4000, armor: 12, dmg: [120, 140], range: 700, bat: 1.0, attackPoint: 0, radius: 230, projectile: { kind: 'bolt', speed: 1200 } },
  fountain: { name: '泉', hp: 1, armor: 0, dmg: [260, 260], range: 900, bat: 0.6, attackPoint: 0, radius: 120, projectile: { kind: 'bolt', speed: 1600 }, invulnerable: true },
  shop: { name: '商人', hp: 1, armor: 0, dmg: [0, 0], range: 0, bat: 1, attackPoint: 0, radius: 120, invulnerable: true },
};

// 武將：屬性 [初始, 每級成長]。主屬性每點 +1 攻擊。
export const HEROES = {
  hanzo: {
    name: '服部半藏', title: '伊賀忍者', primary: 'agi', melee: true,
    str: [19, 1.8], agi: [24, 2.8], int: [15, 1.5],
    dmg: [22, 28], range: 110, bat: 1.6, attackPoint: 0.3, speed: 315, armor: 1, radius: 42,
    skills: ['hook', 'kunai', 'execute', 'stitch'],
    blurb: '鎖鐮拉人、苦無減速，殘血目標一擊斃命。',
  },
  huang: {
    name: '黃忠', title: '定軍老將', primary: 'agi', melee: false,
    str: [18, 1.9], agi: [22, 2.5], int: [17, 1.6],
    dmg: [18, 26], range: 600, bat: 1.7, attackPoint: 0.35, speed: 295, armor: 0, radius: 42,
    projectile: { kind: 'arrow', speed: 1250 },
    skills: ['fireArrow', 'volley', 'veteran', 'dingjun'],
    blurb: '火矢消耗、連珠爆發，越殘血越兇，大招跨畫面狙擊。',
  },
  guan: {
    name: '關羽', title: '青龍武聖', primary: 'str', melee: true,
    str: [24, 3.0], agi: [14, 1.4], int: [16, 1.5],
    dmg: [26, 34], range: 120, bat: 1.7, attackPoint: 0.4, speed: 300, armor: 2, radius: 46,
    skills: ['dragSlash', 'leap', 'wusheng', 'charge'],
    blurb: '跳斬開團、拖刀暈人，大招衝鋒把整排敵人挑飛。',
  },
  dosetsu: {
    name: '立花道雪', title: '雷切武將', primary: 'int', melee: false,
    str: [17, 1.7], agi: [14, 1.2], int: [25, 3.0],
    dmg: [16, 24], range: 550, bat: 1.7, attackPoint: 0.4, speed: 295, armor: 1, radius: 44,
    projectile: { kind: 'orb', speed: 1000 },
    skills: ['strike', 'bind', 'raikiri', 'storm'],
    blurb: '預判落雷、雷縛定身，雷切連鎖清兵，大招雷暴壓場。',
  },
};

// 技能數值依等級取用：lv(arr, rank)。
export const lv = (arr, rank) => (Array.isArray(arr) ? arr[Math.max(0, Math.min(rank, arr.length) - 1)] : arr);

export const SKILLS = {
  hook: {
    name: '鎖鐮', target: 'point', castPoint: 0.25,
    range: [900, 1000, 1100, 1200], mana: [90, 100, 110, 120], cd: [14, 13, 12, 11],
    damage: [90, 150, 210, 270], stun: 0.6, width: 70, speed: 1700,
    desc: '朝指定方向擲出鎖鐮，拉回第一個碰到的單位。小兵也會擋住鎖鐮。勾中敵人造成傷害並暈眩 0.6 秒。',
    stats: [['傷害', 'damage'], ['距離', 'range']],
  },
  kunai: {
    name: '苦無散射', target: 'point', castPoint: 0.2,
    range: [700, 700, 700, 700], mana: [70, 80, 90, 100], cd: [9, 8, 7, 6],
    damage: [60, 100, 140, 180], slow: [0.3, 0.35, 0.4, 0.45], slowTime: 2, count: 5, spread: 0.7, speed: 1500, width: 60,
    desc: '朝前方扇形擲出五枚苦無，每枚對第一個命中的敵人造成傷害並減速 2 秒。',
    stats: [['傷害', 'damage'], ['減速', 'slow', 'pct']],
  },
  execute: {
    name: '忍殺', target: 'passive',
    threshold: [0.25, 0.3, 0.35, 0.4], bonus: [0.5, 0.75, 1.0, 1.25],
    desc: '普攻對生命低於門檻的目標造成額外傷害。',
    stats: [['生命門檻', 'threshold', 'pct'], ['額外傷害', 'bonus', 'pct']],
  },
  stitch: {
    name: '影縫', target: 'enemyHero', castPoint: 0.15, ult: true,
    range: [500, 600, 700], mana: [150, 200, 250], cd: [90, 75, 60],
    hits: [5, 6, 7], damage: [60, 85, 110], interval: 0.18,
    desc: '化為黑影纏住敵將連斬，期間無法被選取。最後一斬落在敵將身後。',
    stats: [['斬擊次數', 'hits'], ['每斬傷害', 'damage']],
  },
  fireArrow: {
    name: '火矢', target: 'unit', castPoint: 0.25,
    range: [700, 700, 700, 700], mana: [60, 65, 70, 75], cd: [8, 7, 6, 5],
    damage: [80, 120, 160, 200], burn: [12, 20, 28, 36], burnTime: 3, speed: 1400,
    desc: '射出火矢，命中後持續燃燒 3 秒。對敵將點射不會引來敵方小兵。',
    stats: [['傷害', 'damage'], ['燃燒每秒', 'burn']],
  },
  volley: {
    name: '連珠箭', target: 'self', castPoint: 0,
    mana: [75, 75, 75, 75], cd: [16, 15, 14, 13], ias: [40, 60, 80, 100], duration: 5,
    desc: '5 秒內大幅提高攻擊速度。',
    stats: [['攻速', 'ias', 'pct100']],
  },
  veteran: {
    name: '老當益壯', target: 'passive',
    ias: [15, 25, 35, 45], damage: [5, 10, 15, 20], lifesteal: [0.05, 0.08, 0.11, 0.14],
    desc: '生命低於一半時，攻速、攻擊力與吸血提高。',
    stats: [['攻速', 'ias', 'pct100'], ['攻擊', 'damage'], ['吸血', 'lifesteal', 'pct']],
  },
  dingjun: {
    name: '定軍一箭', target: 'enemyHero', castPoint: 0, ult: true,
    range: [1800, 2200, 2600], mana: [150, 200, 250], cd: [80, 70, 60], channel: 1.2,
    damage: [350, 500, 650], speed: 3200,
    desc: '瞄準敵將 1.2 秒後射出重箭。被暈眩或下其他指令會中斷。',
    stats: [['傷害', 'damage'], ['距離', 'range']],
  },
  dragSlash: {
    name: '拖刀斬', target: 'unit', castPoint: 0.3,
    range: [300, 300, 300, 300], mana: [100, 100, 100, 100], cd: [12, 11, 10, 9],
    damage: [80, 130, 180, 230], stun: [0.8, 1.0, 1.2, 1.4],
    desc: '回身一記拖刀，傷害並暈眩目標。',
    stats: [['傷害', 'damage'], ['暈眩', 'stun', 'sec']],
  },
  leap: {
    name: '青龍躍', target: 'point', castPoint: 0.15,
    range: [600, 600, 600, 600], mana: [90, 95, 100, 105], cd: [13, 12, 11, 10],
    damage: [70, 110, 150, 190], radius: 240, slow: 0.4, slowTime: 1.5, flight: 0.45,
    desc: '躍向指定地點，落地震地造成範圍傷害並減速。',
    stats: [['傷害', 'damage']],
  },
  wusheng: {
    name: '武聖', target: 'passive',
    crit: [0.1, 0.15, 0.2, 0.25], critMult: 1.8, cleave: [0.2, 0.3, 0.4, 0.5], cleaveRadius: 220,
    desc: '普攻有機率暴擊 1.8 倍，並橫掃周圍敵人。',
    stats: [['暴擊率', 'crit', 'pct'], ['橫掃', 'cleave', 'pct']],
  },
  charge: {
    name: '偃月破陣', target: 'point', castPoint: 0.2, ult: true,
    range: [900, 1000, 1100], mana: [150, 200, 250], cd: [80, 70, 60],
    damage: [200, 300, 400], knockup: 1.0, width: 180, speed: 1500, dr: 0.3, drTime: 4,
    desc: '朝指定方向衝鋒，挑飛路徑上的敵人。衝鋒後 4 秒受到的傷害降低 30%。',
    stats: [['傷害', 'damage'], ['距離', 'range']],
  },
  strike: {
    name: '落雷', target: 'point', castPoint: 0.3,
    range: [800, 800, 800, 800], mana: [85, 100, 115, 130], cd: [7, 7, 7, 7],
    damage: [100, 160, 220, 280], radius: 220, delay: 0.7,
    desc: '0.7 秒後在指定地點落雷，造成範圍傷害。敵人看得到預兆，可以躲開。',
    stats: [['傷害', 'damage']],
  },
  bind: {
    name: '雷縛', target: 'unit', castPoint: 0.3,
    range: [650, 650, 650, 650], mana: [110, 110, 110, 110], cd: [14, 13, 12, 11],
    damage: [70, 110, 150, 190], root: [1.0, 1.25, 1.5, 1.75], chain: 500,
    desc: '以雷鎖定身敵人並造成傷害，再彈向附近另一個敵人（效果 60%）。',
    stats: [['傷害', 'damage'], ['定身', 'root', 'sec']],
  },
  raikiri: {
    name: '雷切', target: 'passive',
    every: 3, targets: [2, 3, 4, 5], damage: [30, 45, 60, 75], bounce: 450,
    desc: '每第三次普攻放出連鎖閃電，彈向附近敵人。',
    stats: [['彈跳', 'targets'], ['傷害', 'damage']],
  },
  storm: {
    name: '雷神降臨', target: 'point', castPoint: 0.4, ult: true,
    range: [900, 900, 900], mana: [200, 250, 300], cd: [90, 80, 70],
    radius: 450, duration: 6, every: 0.45, damage: [70, 100, 130], slow: 0.25,
    desc: '召喚雷雲 6 秒，不斷落雷劈中範圍內的敵人並減速。',
    stats: [['每道傷害', 'damage']],
  },
};

export const ULT_LEVELS = [6, 11, 15];
export const basicSkillLevelReq = rank => rank * 2 + 1;

export const ITEMS = {
  potion: { name: '治療藥水', cost: 50, consumable: true, heal: 300, desc: '立刻回復 300 生命。' },
  ether: { name: '法力藥水', cost: 50, consumable: true, restore: 150, desc: '立刻回復 150 法力。' },
  scroll: { name: '回城卷軸', cost: 100, consumable: true, channel: 3, desc: '詠唱 3 秒後傳送回泉水。' },
  claws: { name: '虎爪', cost: 300, damage: 12, desc: '+12 攻擊力。' },
  amulet: { name: '鐵甲護符', cost: 300, armor: 4, desc: '+4 護甲。' },
  sandals: { name: '疾風草鞋', cost: 350, speed: 60, unique: true, desc: '+60 移動速度。不可疊加。' },
  ring: { name: '回春指輪', cost: 250, regen: 3, desc: '每秒 +3 生命回復。' },
  sash: { name: '武士腰帶', cost: 450, str: 6, agi: 6, int: 6, desc: '+6 全屬性。' },
  gem: { name: '靈玉', cost: 400, mana: 250, manaRegen: 1.5, desc: '+250 法力，每秒 +1.5 法力回復。' },
  blade: { name: '吸血刀', cost: 650, damage: 10, lifesteal: 0.15, desc: '+10 攻擊力，普攻吸血 15%。' },
  odachi: { name: '大太刀', cost: 1100, damage: 38, desc: '+38 攻擊力。' },
  plate: { name: '南蠻胴', cost: 1000, armor: 6, hp: 400, desc: '+6 護甲，+400 生命。' },
};
export const SHOP_LAYOUT = ['potion', 'ether', 'scroll', 'claws', 'amulet', 'sandals', 'ring', 'sash', 'gem', 'blade', 'odachi', 'plate'];
export const GRID_KEYS = ['Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Z', 'X', 'C', 'V'];
export const INVENTORY_SIZE = 6;

export const DIFFICULTY = {
  easy: { name: '簡單', think: 0.6, lastHit: -12, harass: 0.2, skill: 0.4, dodge: 0.2, retreat: 0.38, deny: 0.1 },
  normal: { name: '普通', think: 0.35, lastHit: 4, harass: 0.45, skill: 0.7, dodge: 0.55, retreat: 0.3, deny: 0.35 },
  hard: { name: '困難', think: 0.2, lastHit: 14, harass: 0.7, skill: 0.92, dodge: 0.85, retreat: 0.26, deny: 0.6 },
};

// 電腦的技能加點順序（技能欄位 0–3）與出裝。
export const BOT_BUILD = {
  hanzo: { skills: [0, 1, 0, 2, 0, 3, 0, 1, 1, 1, 3, 2, 2, 2, 3], items: ['sandals', 'claws', 'blade', 'odachi', 'plate'] },
  huang: { skills: [0, 2, 0, 1, 0, 3, 0, 1, 1, 1, 3, 2, 2, 2, 3], items: ['sandals', 'claws', 'blade', 'odachi', 'plate'] },
  guan: { skills: [1, 0, 1, 2, 1, 3, 1, 0, 0, 0, 3, 2, 2, 2, 3], items: ['sandals', 'amulet', 'sash', 'plate', 'odachi'] },
  dosetsu: { skills: [0, 1, 0, 2, 0, 3, 0, 1, 1, 1, 3, 2, 2, 2, 3], items: ['sandals', 'gem', 'sash', 'plate', 'odachi'] },
};
