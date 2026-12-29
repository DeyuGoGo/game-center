// 原型用資料表：陣營、角色、技能、加成、敵人、關卡。數值都在這裡調。
//
// 模式：開局從角色池選三人上場；上場角色的技能全帶；三選一抽的是「某技能的某種加成」，每招 3 種，可以一直疊。
// 加成一律是「對技能的某個參數加一個固定量」，有 max／min 的疊到極限後不再出現。
//
// 技能設計參考萬源聖魔錄：普攻是輸出主體、技能負責放大普攻；技能綁回合時段；
// 增益可疊層且有上限與持續回合；技能之間互相連動；有帶代價的技能。

const pct = (v) => `${Math.round(v * 100)}%`;

export const RULES = {
  maxRounds: 8,
  recoverRatio: 0.3,
  offerCount: 3,
  picksPerBattle: 2,
  variance: 0.1,
  teamSize: 3,
  minDamageTaken: 0.2, // 減傷再多，至少還是吃 20% 傷害
  minDamageDealt: 0.3, // 被削弱得再多，至少還是打出 30% 傷害
  legendNeed: 3, // 同一招拿滿幾張加成卡，它的質變卡才會進池子
  legendChance: 0.25, // 有質變卡可抽時，每一格出質變卡的機率
  // 各質變卡用到的數值
  thornMult: 0.6,
  splashMult: 0.5,
  reapPerTurn: 2,
  earlyStart: 2,
  rampPerRound: 0.15,
  encoreChance: 0.35,
  jackpotChance: 0.3,
  jackpotMult: 3,
  softenMult: 0.5,
  hexedMult: 2,
  chainDecay: 0.7,
};

// 加成卡的品質：白綠藍紫金。mult＝加成量是白卡的幾倍；weight＝基礎權重；perStage＝每過一關增加的權重。
// 加「%」的卡會擲品質；加「數量」的卡（目標數、次數、層數上限、回合數）品質固定，寫在該卡的 tier。
// 質變卡一律金色。
export const QUALITIES = [
  { id: 'white', name: '白', mult: 1, weight: 45, perStage: 0 },
  { id: 'green', name: '綠', mult: 1.5, weight: 28, perStage: 1 },
  { id: 'blue', name: '藍', mult: 2, weight: 16, perStage: 1.5 },
  { id: 'purple', name: '紫', mult: 3, weight: 8, perStage: 1 },
  { id: 'gold', name: '金', mult: 4, weight: 3, perStage: 0.5 },
];

// 〈連擊時刻〉實際從第幾回合開始（拿到質變卡〈先聲奪人〉會提前）。
export const flurryStart = (p) => (p.early > 0 ? RULES.earlyStart : p.start);

export const TYPE_LABEL = {
  opening: '開場技', active: '主動技', chase: '追擊技', window: '時段技', counter: '反擊技', cost: '代價技', faction: '陣營技',
};

// 陣營只是角色身上的標籤，本身沒有效果；由「陣營角色」的某一招去讀它。
export const FACTIONS = { kingdom: { name: '王國' }, nether: { name: '幽冥' } };

export const DEFAULT_TEAM = ['tank', 'blade', 'priest'];

// factionCore＝陣營角色（有一招會讀陣營）；其他是通用角色。basicMult＝普攻倍率（巫妖靠技能，普攻很弱）。
// 輔助速度最快：先下號令、詛咒，輸出再出手才吃得到。
export const HEROES = [
  { id: 'tank', faction: 'kingdom', name: '盾衛', role: '坦', color: '#4f8fd9', maxHp: 520, atk: 42, def: 60, spd: 8, skills: ['guard', 'bash', 'wrath'] },
  { id: 'blade', faction: 'kingdom', name: '劍士', role: '輸出', color: '#d9534f', maxHp: 330, atk: 62, def: 25, spd: 12, skills: ['edge', 'chase', 'flurry'] },
  { id: 'priest', faction: 'kingdom', factionCore: true, name: '祭司', role: '輔助', color: '#5cb85c', maxHp: 290, atk: 48, def: 20, spd: 13, skills: ['order', 'prayer', 'dice'] },
  { id: 'warden', faction: 'nether', name: '守墓人', role: '坦', color: '#5f8f8a', maxHp: 560, atk: 40, def: 50, spd: 7, skills: ['stand', 'spike', 'drain'] },
  { id: 'lich', faction: 'nether', name: '巫妖', role: '輸出', color: '#8e5bd6', maxHp: 300, atk: 60, def: 18, spd: 11, basicMult: 0.4, skills: ['soulfire', 'pact', 'chain'] },
  { id: 'hexer', faction: 'nether', factionCore: true, name: '咒術師', role: '輔助', color: '#c97a2b', maxHp: 280, atk: 52, def: 20, spd: 14, skills: ['weaken', 'mark', 'covenant'] },
];

// fmt 決定卡片上「目前 → 疊加後」怎麼顯示：pct 百分比、int 整數。legend＝質變卡（只能拿一次）。
export const SKILLS = {
  // ── 盾衛：前期扛、後期還 ──
  guard: {
    owner: 'tank', name: '鐵壁', type: 'opening',
    base: { turns: 3, layers: 8, per: 0.03, thorn: 0 },
    desc: (p) => `開場嘲諷 ${p.turns} 回合（敵方單體攻擊只能打盾衛），並獲得「堅守」${p.layers} 層：每層受到傷害 -${pct(p.per)}，每回合減 1 層`,
    mods: [
      { id: 'turns', name: '久守', tier: 'blue', param: 'turns', add: 2, max: 8, fmt: 'int', label: '嘲諷回合' },
      { id: 'layers', name: '壁壘', tier: 'blue', param: 'layers', add: 2, fmt: 'int', label: '堅守層數' },
      { id: 'per', name: '厚實', param: 'per', add: 0.005, max: 0.05, fmt: 'pct', label: '每層堅守減傷' },
      { id: 'legend', name: '荊棘壁壘', param: 'thorn', add: 1, max: 1, legend: true, text: '堅守還在時，攻擊盾衛的敵人受到（盾衛防禦 ×60%）的反傷' },
    ],
  },
  bash: {
    owner: 'tank', name: '盾擊', type: 'active',
    base: { chance: 0.5, mult: 0.9, per: 0.15, cap: 4, targets: 1, expose: 0 },
    desc: (p) => `每回合 ${pct(p.chance)} 機率盾擊 ${p.targets} 名敵人，造成 ${pct(p.mult)} 傷害並附加「破綻」：受到普攻傷害 +${pct(p.per)}，持續 3 回合，最多 ${p.cap} 層`,
    mods: [
      { id: 'chance', name: '熟練', param: 'chance', add: 0.08, max: 1, fmt: 'pct', label: '發動機率' },
      { id: 'per', name: '碎甲', param: 'per', add: 0.06, fmt: 'pct', label: '每層破綻的普攻易傷' },
      { id: 'targets', name: '橫掃', tier: 'purple', param: 'targets', add: 1, max: 3, fmt: 'int', label: '盾擊目標數' },
      { id: 'legend', name: '弱點曝露', param: 'expose', add: 1, max: 1, legend: true, text: '「破綻」改為對所有傷害生效，不再只限普攻' },
    ],
  },
  wrath: {
    owner: 'tank', name: '蓄勢', type: 'chase',
    base: { window: 4, cap: 12, per: 0.5, surge: 0 },
    desc: (p) => `前 ${p.window} 回合我方每次受到攻擊累積 1 層「怒意」（最多 ${p.cap} 層）；第 ${p.window + 1} 回合起普攻後追擊，造成（攻擊＋防禦）× 怒意層數 × ${pct(p.per)} 傷害`,
    mods: [
      { id: 'cap', name: '積怒', tier: 'blue', param: 'cap', add: 4, fmt: 'int', label: '怒意層數上限' },
      { id: 'per', name: '爆發', param: 'per', add: 0.12, fmt: 'pct', label: '每層怒意的追擊傷害' },
      { id: 'window', name: '早發', tier: 'purple', param: 'window', add: -1, min: 1, fmt: 'int', label: '蓄勢回合數（之後開始追擊）' },
      { id: 'legend', name: '怒濤', param: 'surge', add: 1, max: 1, legend: true, text: '怒意追擊改為攻擊全體敵人' },
    ],
  },
  // ── 劍士：普攻核心，層層放大 ──
  edge: {
    owner: 'blade', name: '劍勢', type: 'active',
    base: { chance: 0.55, per: 0.45, cap: 3, turns: 3, splash: 0 },
    desc: (p) => `每回合 ${pct(p.chance)} 機率獲得「劍勢」：自身普攻傷害 +${pct(p.per)}，持續 ${p.turns} 回合，最多 ${p.cap} 層`,
    mods: [
      { id: 'chance', name: '專注', param: 'chance', add: 0.08, max: 1, fmt: 'pct', label: '發動機率' },
      { id: 'per', name: '鋒利', param: 'per', add: 0.12, fmt: 'pct', label: '每層劍勢的普攻增傷' },
      { id: 'cap', name: '層疊', tier: 'blue', param: 'cap', add: 1, fmt: 'int', label: '劍勢層數上限' },
      { id: 'legend', name: '劍氣縱橫', param: 'splash', add: 1, max: 1, legend: true, text: '劍勢滿層時，普攻會濺射其他敵人（50% 傷害）' },
    ],
  },
  chase: {
    owner: 'blade', name: '追斬', type: 'chase',
    base: { chance: 0.5, mult: 1.2, line: 0.4, reap: 0 },
    desc: (p) => `普攻後 ${pct(p.chance)} 機率追加 ${pct(p.mult)} 傷害；目標血量低於 ${pct(p.line)} 時必定追加`,
    mods: [
      { id: 'chance', name: '迅捷', param: 'chance', add: 0.07, max: 1, fmt: 'pct', label: '追擊機率' },
      { id: 'mult', name: '重斬', param: 'mult', add: 0.3, fmt: 'pct', label: '追擊傷害' },
      { id: 'line', name: '獵殺', param: 'line', add: 0.08, max: 0.85, fmt: 'pct', label: '必定追擊的血量線' },
      { id: 'legend', name: '收割', param: 'reap', add: 1, max: 1, legend: true, text: '普攻或追斬擊殺目標後，立刻再普攻一次（每回合最多 2 次）' },
    ],
  },
  flurry: {
    owner: 'blade', name: '連擊時刻', type: 'window',
    base: { start: 4, len: 3, hits: 1, mult: 1, early: 0 },
    desc: (p) => `第 ${flurryStart(p)}～${Math.min(RULES.maxRounds, flurryStart(p) + p.len - 1)} 回合，普攻後必定再普攻 ${p.hits} 次（每下 ${pct(p.mult)} 傷害，可再觸發追擊）`,
    mods: [
      { id: 'len', name: '延長', tier: 'blue', param: 'len', add: 1, max: 5, fmt: 'int', label: '連擊持續回合數' },
      { id: 'mult', name: '餘勁', param: 'mult', add: 0.18, fmt: 'pct', label: '連擊每下傷害' },
      { id: 'hits', name: '連環', tier: 'purple', param: 'hits', add: 1, fmt: 'int', label: '每回合連擊次數' },
      { id: 'legend', name: '先聲奪人', param: 'early', add: 1, max: 1, legend: true, text: '連擊時刻提前到第 2 回合開始' },
    ],
  },
  // ── 祭司：下指令、補血、賭一把 ──
  order: {
    owner: 'priest', name: '聖戰號令', type: 'active',
    base: { window: 4, amp: 0.4, targets: 1, ramp: 0, kin: 0.5 },
    desc: (p) => `前 ${p.window} 回合，每回合使攻擊最高的 ${p.targets} 名隊友造成傷害 +${pct(p.amp)}（王國角色 +${pct(p.amp * (1 + p.kin))}），持續 1 回合`,
    mods: [
      { id: 'amp', name: '激昂', param: 'amp', add: 0.12, fmt: 'pct', label: '號令增傷' },
      { id: 'window', name: '持久', tier: 'blue', param: 'window', add: 1, max: 8, fmt: 'int', label: '號令持續到第幾回合' },
      { id: 'targets', name: '共鳴', tier: 'purple', param: 'targets', add: 1, max: 3, fmt: 'int', label: '號令人數' },
      { id: 'legend', name: '戰意延續', param: 'ramp', add: 1, max: 1, legend: true, text: '號令增傷每過一回合再 +15%' },
    ],
  },
  prayer: {
    owner: 'priest', name: '祝禱', type: 'active',
    base: { chance: 0.5, mult: 0.4, rally: 0, encore: 0 },
    desc: (p) => `每回合 ${pct(p.chance)} 機率治療我方全體（攻擊 ×${pct(p.mult)}），並對敵方全體造成 ${pct(p.mult)} 傷害${p.rally > 0 ? `；發動時先使全隊造成傷害 +${pct(p.rally)}，持續 2 回合` : ''}`,
    mods: [
      { id: 'chance', name: '虔誠', param: 'chance', add: 0.07, max: 1, fmt: 'pct', label: '發動機率' },
      { id: 'mult', name: '聖光', param: 'mult', add: 0.09, fmt: 'pct', label: '治療與傷害量' },
      { id: 'rally', name: '鼓舞', param: 'rally', add: 0.07, fmt: 'pct', label: '祝禱發動時的全隊增傷' },
      { id: 'legend', name: '二重唱', param: 'encore', add: 1, max: 1, legend: true, text: '祝禱發動後有 35% 機率再發動一次' },
    ],
  },
  dice: {
    owner: 'priest', name: '命運骰', type: 'active',
    base: { good: 0.5, mult: 2.5, backfire: 0.6, safe: 0, jackpot: 0 },
    desc: (p) => `每回合擲骰：${pct(p.good)} 機率對 1 名敵人造成 ${pct(p.mult)} 傷害；否則${p.safe > 0 ? `改為治療 1 名隊友（攻擊 ×${pct(p.backfire)}）` : `反噬，隨機 1 名隊友受到 ${pct(p.backfire)} 傷害`}`,
    mods: [
      { id: 'good', name: '好運', param: 'good', add: 0.06, max: 0.9, fmt: 'pct', label: '骰到好面的機率' },
      { id: 'mult', name: '豪賭', param: 'mult', add: 0.6, fmt: 'pct', label: '好面的傷害' },
      { id: 'safe', name: '轉禍為福', tier: 'purple', param: 'safe', add: 1, max: 1, fmt: 'int', label: '壞面改成治療隊友（0 否／1 是）' },
      { id: 'legend', name: '大滿貫', param: 'jackpot', add: 1, max: 1, legend: true, text: '骰到好面時有 30% 機率變成大滿貫：傷害 ×3' },
    ],
  },
  // ── 守墓人：保一個隊友，被打就還手。技能以（攻擊＋防禦）計算 ──
  stand: {
    owner: 'warden', name: '替身', type: 'opening',
    base: { turns: 3, share: 0.4, targets: 1, soften: 0 },
    desc: (p) => `開場替生命上限最低的 ${p.targets} 名隊友分擔 ${pct(p.share)} 傷害（分擔的部分以守墓人的防禦計算），持續 ${p.turns} 回合`,
    mods: [
      { id: 'share', name: '捨身', param: 'share', add: 0.06, max: 0.8, fmt: 'pct', label: '分擔比例' },
      { id: 'turns', name: '長守', tier: 'blue', param: 'turns', add: 2, max: 8, fmt: 'int', label: '替身持續回合' },
      { id: 'targets', name: '兼顧', tier: 'purple', param: 'targets', add: 1, max: 2, fmt: 'int', label: '保護人數' },
      { id: 'legend', name: '亡者之軀', param: 'soften', add: 1, max: 1, legend: true, text: '替隊友分擔來的傷害減半' },
    ],
  },
  spike: {
    owner: 'warden', name: '骨刺', type: 'counter',
    base: { chance: 0.5, mult: 1.2, sap: 0, proxy: 0 },
    desc: (p) => `被敵人攻擊時 ${pct(p.chance)} 機率反擊，造成（攻擊＋防禦）× ${pct(p.mult)} 傷害${p.sap > 0 ? `，並使對方造成傷害 -${pct(p.sap)}，持續 2 回合` : ''}`,
    mods: [
      { id: 'chance', name: '反射', param: 'chance', add: 0.07, max: 1, fmt: 'pct', label: '反擊機率' },
      { id: 'mult', name: '尖銳', param: 'mult', add: 0.2, fmt: 'pct', label: '反擊傷害' },
      { id: 'sap', name: '蝕骨', param: 'sap', add: 0.06, max: 0.5, fmt: 'pct', label: '反擊使對方造成傷害降低' },
      { id: 'legend', name: '代償', param: 'proxy', add: 1, max: 1, legend: true, text: '替隊友分擔傷害時，也會觸發反擊' },
    ],
  },
  drain: {
    owner: 'warden', name: '汲取', type: 'active',
    base: { chance: 0.6, mult: 1.4, leech: 0.8, overflow: 0 },
    desc: (p) => `每回合 ${pct(p.chance)} 機率攻擊 1 名敵人，造成（攻擊＋防禦）× ${pct(p.mult)} 傷害，並回復傷害量 ${pct(p.leech)} 的生命`,
    mods: [
      { id: 'chance', name: '渴求', param: 'chance', add: 0.08, max: 1, fmt: 'pct', label: '發動機率' },
      { id: 'mult', name: '深掘', param: 'mult', add: 0.2, fmt: 'pct', label: '汲取傷害' },
      { id: 'leech', name: '吸納', param: 'leech', add: 0.15, fmt: 'pct', label: '傷害轉成回復的比例' },
      { id: 'legend', name: '分食', param: 'overflow', add: 1, max: 1, legend: true, text: '回復超過生命上限的部分，轉給血量比例最低的隊友' },
    ],
  },
  // ── 巫妖：普攻很弱，傷害全靠技能 ──
  soulfire: {
    owner: 'lich', name: '魂火', type: 'active',
    base: { chance: 0.7, mult: 1.7, targets: 1, hexed: 0 },
    desc: (p) => `每回合 ${pct(p.chance)} 機率對 ${p.targets} 名敵人造成 ${pct(p.mult)} 技能傷害`,
    mods: [
      { id: 'chance', name: '默唸', param: 'chance', add: 0.06, max: 1, fmt: 'pct', label: '發動機率' },
      { id: 'mult', name: '熾魂', param: 'mult', add: 0.3, fmt: 'pct', label: '魂火傷害' },
      { id: 'targets', name: '分魂', tier: 'purple', param: 'targets', add: 1, max: 3, fmt: 'int', label: '魂火目標數' },
      { id: 'legend', name: '噬咒', param: 'hexed', add: 1, max: 1, legend: true, text: '對身上有減益的敵人，魂火傷害加倍' },
    ],
  },
  pact: {
    owner: 'lich', name: '魂契', type: 'cost',
    base: { amp: 0.4, cost: 0.06, frenzy: 0, siphon: 0 },
    desc: (p) => `每次施放魂火，${p.siphon > 0 ? '目標' : '自己'}失去巫妖生命上限的 ${pct(p.cost)}${p.siphon > 0 ? '' : '（不會致死）'}；自身技能傷害 +${pct(p.amp)}${p.frenzy > 0 ? `，每損失 10% 生命再 +${pct(p.frenzy)}` : ''}`,
    mods: [
      { id: 'amp', name: '深契', param: 'amp', add: 0.1, fmt: 'pct', label: '技能增傷' },
      { id: 'cost', name: '輕契', param: 'cost', add: -0.01, min: 0.01, fmt: 'pct', label: '每次施放的生命代價' },
      { id: 'frenzy', name: '瀕死狂熱', param: 'frenzy', add: 0.04, fmt: 'pct', label: '每損失 10% 生命的技能增傷' },
      { id: 'legend', name: '轉嫁', param: 'siphon', add: 1, max: 1, legend: true, text: '魂契的生命代價改由魂火的目標承受' },
    ],
  },
  chain: {
    owner: 'lich', name: '連鎖', type: 'chase',
    base: { chance: 0.5, mult: 0.6, bounces: 1, steady: 0 },
    desc: (p) => `魂火命中後 ${pct(p.chance)} 機率彈到其他敵人 ${p.bounces} 次，每次造成該次魂火 ${pct(p.mult)} 的傷害${p.steady > 0 ? '' : `（每彈一次再打 ${pct(RULES.chainDecay)}）`}`,
    mods: [
      { id: 'chance', name: '導引', param: 'chance', add: 0.07, max: 1, fmt: 'pct', label: '彈跳機率' },
      { id: 'mult', name: '增幅', param: 'mult', add: 0.12, fmt: 'pct', label: '彈跳傷害' },
      { id: 'bounces', name: '蔓延', tier: 'purple', param: 'bounces', add: 1, max: 4, fmt: 'int', label: '彈跳次數' },
      { id: 'legend', name: '不滅', param: 'steady', add: 1, max: 1, legend: true, text: '彈跳傷害不再遞減' },
    ],
  },
  // ── 咒術師：削弱敵人；陣營角色，〈冥契〉只對幽冥隊友生效 ──
  weaken: {
    owner: 'hexer', name: '衰弱詛咒', type: 'active',
    base: { chance: 0.6, per: 0.12, cap: 3, targets: 1, mute: 0 },
    desc: (p) => `每回合 ${pct(p.chance)} 機率詛咒攻擊最高的 ${p.targets} 名敵人：造成傷害 -${pct(p.per)}，持續 3 回合，最多 ${p.cap} 層`,
    mods: [
      { id: 'chance', name: '絮語', param: 'chance', add: 0.07, max: 1, fmt: 'pct', label: '發動機率' },
      { id: 'per', name: '深咒', param: 'per', add: 0.03, max: 0.25, fmt: 'pct', label: '每層衰弱的降幅' },
      { id: 'targets', name: '擴散', tier: 'purple', param: 'targets', add: 1, max: 3, fmt: 'int', label: '詛咒目標數' },
      { id: 'legend', name: '緘默', param: 'mute', add: 1, max: 1, legend: true, text: '衰弱疊滿的敵人，該回合無法發動技能' },
    ],
  },
  mark: {
    owner: 'hexer', name: '魂印', type: 'opening',
    base: { layers: 4, per: 0.15, shred: 0, eternal: 0 },
    desc: (p) => `開場使敵方全體獲得「魂印」${p.layers} 層：每層受到技能傷害（普攻以外）+${pct(p.per)}${p.shred > 0 ? `、防禦 -${pct(p.shred)}` : ''}，${p.eternal > 0 ? '不會減少' : '每回合減 1 層'}`,
    mods: [
      { id: 'layers', name: '刻印', tier: 'blue', param: 'layers', add: 2, fmt: 'int', label: '魂印層數' },
      { id: 'per', name: '深印', param: 'per', add: 0.04, fmt: 'pct', label: '每層魂印的技能易傷' },
      { id: 'shred', name: '蝕甲', param: 'shred', add: 0.03, max: 0.2, fmt: 'pct', label: '每層魂印降低的防禦' },
      { id: 'legend', name: '永劫', param: 'eternal', add: 1, max: 1, legend: true, text: '魂印不再隨回合減少' },
    ],
  },
  covenant: {
    owner: 'hexer', name: '冥契', type: 'faction',
    base: { amp: 0.3, each: 0, extend: 0, pass: 0 },
    desc: (p) => `幽冥角色攻擊身上有減益的敵人時，傷害 +${pct(p.amp)}${p.each > 0 ? `，敵人每有一種減益再 +${pct(p.each)}` : ''}${p.extend > 0 ? `；幽冥角色施加的減益多持續 ${p.extend} 回合` : ''}`,
    mods: [
      { id: 'amp', name: '立約', param: 'amp', add: 0.06, fmt: 'pct', label: '幽冥角色對減益敵人的增傷' },
      { id: 'each', name: '咒縛', param: 'each', add: 0.04, fmt: 'pct', label: '敵人每有一種減益的額外增傷' },
      { id: 'extend', name: '延咒', tier: 'blue', param: 'extend', add: 1, max: 3, fmt: 'int', label: '幽冥角色的減益多持續幾回合' },
      { id: 'legend', name: '冤魂不散', param: 'pass', add: 1, max: 1, legend: true, text: '敵人倒下時，身上的減益轉移給另一名敵人' },
    ],
  },
  // ── 敵方（沒有加成）──
  snipe: {
    name: '狙擊', type: 'active', base: { chance: 0.3, mult: 1.7 },
    desc: (p) => `${pct(p.chance)} 機率無視嘲諷，對血量比例最低者造成 ${pct(p.mult)} 傷害`,
  },
  smash: {
    name: '重擊', type: 'active', base: { chance: 0.25, mult: 1.5 },
    desc: (p) => `${pct(p.chance)} 機率造成 ${pct(p.mult)} 傷害`,
  },
  firerain: {
    name: '火雨', type: 'active', base: { chance: 0.35, mult: 0.55 },
    desc: (p) => `${pct(p.chance)} 機率對全體造成 ${pct(p.mult)} 傷害`,
  },
  mend: {
    name: '巫療', type: 'active', base: { chance: 0.4, mult: 2.0 },
    desc: (p) => `${pct(p.chance)} 機率治療血量比例最低的同伴，回復攻擊 ×${pct(p.mult)}`,
  },
  sweep: {
    name: '橫掃', type: 'active', base: { chance: 0.45, mult: 0.65 },
    desc: (p) => `${pct(p.chance)} 機率對全體造成 ${pct(p.mult)} 傷害`,
  },
  rage: {
    name: '狂怒', type: 'window', base: { gain: 0.1 },
    desc: (p) => `每回合結束攻擊 +${pct(p.gain)}`,
  },
};

export const ENEMIES = {
  grunt: { name: '雜兵', color: '#8a8f98', maxHp: 150, atk: 34, def: 15, spd: 9, skills: [] },
  archer: { name: '弓手', color: '#c9a227', maxHp: 110, atk: 46, def: 8, spd: 11, skills: ['snipe'] },
  brute: { name: '重甲', color: '#6b5b95', maxHp: 260, atk: 30, def: 40, spd: 5, skills: ['smash'] },
  mage: { name: '術士', color: '#c0569b', maxHp: 120, atk: 40, def: 8, spd: 10, skills: ['firerain'] },
  shaman: { name: '巫醫', color: '#3d9b8f', maxHp: 130, atk: 28, def: 10, spd: 10, skills: ['mend'] },
  boss: { name: '魔王', color: '#7a1f1f', maxHp: 4000, atk: 126, def: 30, spd: 9, skills: ['sweep', 'rage'] },
};

// scale 同時乘在敵人血量與攻擊上。
export const STAGES = [
  { enemies: ['grunt', 'grunt', 'grunt'], scale: 1.2 },
  { enemies: ['grunt', 'grunt', 'archer'], scale: 1.45 },
  { enemies: ['brute', 'grunt', 'archer'], scale: 1.7 },
  { enemies: ['grunt', 'mage', 'archer'], scale: 2.0 },
  { enemies: ['brute', 'shaman', 'archer'], scale: 2.3 },
  { enemies: ['brute', 'mage', 'mage'], scale: 2.6 },
  { enemies: ['brute', 'brute', 'shaman'], scale: 2.7 },
  { enemies: ['archer', 'archer', 'mage'], scale: 2.85 },
  { enemies: ['boss'], scale: 1.0, boss: true },
];
