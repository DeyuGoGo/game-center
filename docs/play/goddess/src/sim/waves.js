// 一個晚上十五波。每波先公布哪幾個角落會來、來什麼，再一小隊一小隊放出來。
import { SEASONS } from './map.js';
import { random } from './math.js';
import { buff, emit, ticks } from './combat.js';
import { FOES, LINEUP } from './foe-types.js';
import { makeFoe } from './units.js';
import { wakeClock } from './clock.js';
import { dropChest } from './chest.js';
import { gainGold } from './rewards.js';

export const PREP = 16, GAP = 56, WAVES_TOTAL = 15; // 秒
const LAST = GAP + 8, NIGHT = PREP + GAP * (WAVES_TOTAL - 1) + LAST; // 最後一波多留幾秒鬧鐘才來；整晚照表走有幾秒
const BREATH = 14, BRISK = { upto: 3, wait: 8 }, HUSH = 8, THANKS = 3; // 場上清光了：下一波最多再等幾秒（夠回家買一趟再走出來）、前三波還沒什麼好買就短一點、鬧鐘最多再等幾秒；省下的每一秒給每個人幾塊錢
const ALL = SEASONS, side = (...names) => names;
const SQUADS = 3, LEAST = 9, BREAK = 16, ROW = 4; // 每一路最多分幾隊出門、一隊至少幾隻（一次來一大群才會痛）、隔幾秒一隊；幾隻排一排
// line：每一路的小兵數；more：每一路再加什麼；boss：頭目從哪個角落來；only：只有哪幾路
export const WAVES = [
  { name: '天剛黑，小怪先來', line: 12, only: side('spring', 'autumn') },
  { name: '四個角落都有怪', line: 12 },
  { name: '帶樂器的怪來了', line: 14, more: { ranged: 2 }, chest: true },
  { name: '有大隻的怪帶頭', line: 15, more: { special: 2 }, elites: side('spring', 'winter') },
  { name: '公雞王早到了', line: 15, more: { special: 2 }, boss: 'spring' },
  { name: '蚊子大隊', line: 22, more: { ranged: 2 }, chest: true },
  { name: '前後都有怪在吹奏', line: 21, more: { ranged: 3, special: 2 } },
  { name: '牛蛙王打鼓', line: 21, more: { special: 3 }, boss: 'summer' },
  { name: '跑得快的怪來了', line: 24, more: { special: 3 }, chest: true },
  { name: '四隻大怪一起來', line: 21, more: { ranged: 2, elite: 1, special: 2 } },
  { name: '秋老虎出門', line: 17, more: { ranged: 3, special: 2 }, boss: 'autumn' },
  { name: '一大群，吵成一團', line: 20, more: { ranged: 3 }, chest: true },
  { name: '夢遊熊聽不見你說話', line: 18, more: { ranged: 2, special: 2 }, boss: 'winter' },
  { name: '每一路都有兩隻大怪', line: 10, more: { elite: 2, special: 2 } },
  { name: '天快亮了，全部都來', line: 20, more: { elite: 1, ranged: 2, special: 2 } },
];
// 一波比一波厚、比一波痛。只用加和乘，不用次方：各家瀏覽器算出來的尾數可能不同
// loud：同一下打在女神身上算多少。吵鬧長得比攻擊慢，漏幾隻不會一口氣輸掉，但會一路累積
const BITE = 4.1, growth = n => ({ hp: 1 + .51 * n + .026 * n * n, ad: BITE * (1 + .19 * n + .0135 * n * n), noise: 1.7 + .17 * n });
// 前幾波還在學，怪先薄一點、打人輕一點；人多要多出多少怪、多厚，也是慢慢加上去
const LEARN = 6, EARLY = { hp: .25, ad: .2, noise: .2 }, SWELL = { from: .5, by: 7 };
const soft = (n, by) => 1 - by * Math.max(0, LEARN - n) / LEARN, swell = (v, n) => v <= 1 ? v : 1 + (v - 1) * Math.min(1, SWELL.from + (1 - SWELL.from) * n / SWELL.by);
const powerOf = (world, n) => { const g = growth(n); return { hp: g.hp * soft(n, EARLY.hp) * swell(world.scale.hp, n) * world.hard.hp, ad: g.ad * soft(n, EARLY.ad) * world.hard.ad, loud: g.noise / g.ad * soft(n, EARLY.noise) }; };

// 四人的時候照表出；人少就少一點、薄一點，人多就多一點、厚一點。錢跟著反過來調，每個人整局賺到的才差不多
const CROWD = { lanes: [0, 2, 3, 4, 4, 4, 4, 4, 4], count: [0, .5, .74, .86, 1, 1.25, 1.52, 1.82, 2.02], hp: [0, .18, .6, .79, 1, 1.26, 1.64, 2.1, 2.46], reward: [0, 2.2, 1.55, 1.18, 1, .85, .74, .66, .6] };
export const scaleFor = n => Object.fromEntries(Object.entries(CROWD).map(([k, row]) => [k, row[n]]));
// 人少的時候一次只開兩路或三路，挑相鄰的；有頭目就從牠那一路算起
function lanesOf(world, wave, n) {
  const named = wave.only ?? ALL, room = world.scale.lanes, from = wave.boss ? ALL.indexOf(wave.boss) : n * 3 % ALL.length;
  return named.length <= room ? named : ALL.filter((_, i) => (i - from + ALL.length) % ALL.length < room);
}

function squad(world, n, season) {
  const plan = WAVES[n], kinds = LINEUP[season], many = k => Math.max(1, Math.round(k * swell(world.scale.count, n))), more = plan.more ?? {};
  const list = [...Array(many(plan.line)).fill(kinds.basic), ...Array(more.special ? many(more.special) : 0).fill(kinds.special), ...Array(more.ranged ? many(more.ranged) : 0).fill(kinds.ranged)];
  const elites = (more.elite ? many(more.elite) : 0) + (plan.elites?.includes(season) ? 1 : 0);
  return [...Array(elites).fill(kinds.elite), ...list];
}
export function plan(world, n) {
  const wave = WAVES[n], lanes = lanesOf(world, wave, n);
  return Object.fromEntries(ALL.map(season => [season, lanes.includes(season) || wave.boss === season ? squad(world, n, season) : []]));
}

// 分成幾隊，一隊一隊出門，每隊都有前排和後排。回傳每一隻幾秒後出門、走路中間還是旁邊
function march(list) {
  const n = Math.max(1, Math.min(SQUADS, Math.floor(list.length / LEAST))), squads = Array.from({ length: n }, (_, s) => list.filter((_, i) => i % n === s));
  return squads.flatMap((squad, s) => squad.map((type, i) => ({ type, wait: 1 + s * BREAK + Math.floor(i / ROW) * 1.4 + (i % ROW) * .22, wide: (i % ROW - (ROW - 1) / 2) * 1.15 })));
}

function open(world, n) {
  const wave = WAVES[n], lists = plan(world, n), queue = [];
  world.wave = n + 1; world.nextAt = world.tick + ticks(world.wave < WAVES_TOTAL ? GAP : LAST); world.power = powerOf(world, n); world.lampPower = 1.5 + n * .26;
  for (const season of ALL) {
    for (const { type, wait, wide } of march(lists[season])) queue.push({ at: world.tick + ticks(wait), type, season, wide });
    if (wave.boss === season) queue.push({ at: world.tick + ticks(6), type: LINEUP[season].boss, season, wide: 0 });
  }
  world.queue.push(...queue);
  emit(world, { t: 'wave', n: n + 1, name: wave.name, lanes: ALL.filter(s => lists[s].length), boss: wave.boss ? LINEUP[wave.boss].boss : null });
  if (wave.chest) dropChest(world);
}

// 怪清光了就不用乾等：下一波提早來，省下的時間換成錢
function hurry(world) {
  const last = world.wave >= WAVES_TOTAL, soon = world.tick + ticks(last ? HUSH : world.wave < BRISK.upto ? BRISK.wait : BREATH);
  if (!world.wave || world.queue.length || world.nextAt <= soon || world.foes.some(f => !f.gone)) return;
  const s = Math.round((world.nextAt - soon) / 30), n = s * THANKS; world.nextAt = soon;
  if (!last) for (const h of world.heroes) gainGold(world, h, n, false);
  emit(world, { t: 'early', s, n: last ? 0 : n });
}
// 鬧鐘再響一次，角落裡的都被吵醒，一路跑過來：有人打鬧鐘，也要有人回去守
const STARTLED = 2, RUSH = .6;
export function startle(world, round) {
  const wave = WAVES[WAVES_TOTAL - 1], lanes = lanesOf(world, wave, WAVES_TOTAL - 1), many = Math.max(2, Math.round((STARTLED + round) * world.scale.count));
  for (const [i, season] of ALL.entries()) if (lanes.includes(season) && (round >= 3 || i % 2 === world.clock % 2)) for (const { type, wait, wide } of march(Array(many).fill(LINEUP[season].basic))) world.queue.push({ at: world.tick + ticks(wait), type, season, wide, rush: true });
}
export function stepWaves(world) {
  if (!world.quietWaves && !world.clock) {
    hurry(world);
    if (world.tick >= world.nextAt) { if (world.wave < WAVES_TOTAL) open(world, world.wave); else wakeClock(world); }
  }
  if (world.queue.length) {
    for (const q of world.queue) if (world.tick >= q.at) {
      const f = makeFoe(world, q.type, q.season, { power: world.power, wide: q.wide + (random(world) - .5) * .5 });
      if (q.rush) buff(world, f, { id: 'rush', mods: { ms: RUSH } }, 60);
      if (FOES[q.type].tier === 4) emit(world, { t: 'boss', u: f.id, type: q.type, season: q.season });
      q.done = true;
    }
    world.queue = world.queue.filter(q => !q.done);
  }
}
export const nextWaveIn = world => Math.max(0, (world.nextAt - world.tick) / 30);
// 這個晚上過了幾成：0 天剛黑，1 鬧鐘來了，之後再多一點點
export function nightOf(world) {
  const { wave } = world, left = (world.nextAt - world.tick) / 30, whole = wave ? wave < WAVES_TOTAL ? GAP : LAST : PREP, before = wave ? PREP + GAP * (wave - 1) : 0;
  return (before + whole - left) / NIGHT;
}
