// 能力值：基本值加等級、裝備、狀態。改了任何一項就把 unit.stale 設成 true，下次讀取時重算。
import { HEROES } from './heroes.js';
import { ITEMS } from './items.js';
import { BOOKS, BOOK_IDS } from './books.js';
import { bodyOf, styleOf } from './styles.js';

const ADD = ['hp', 'mp', 'ad', 'ap', 'armor', 'mr', 'pen', 'hpr', 'mpr', 'crit', 'critDmg', 'steal', 'cdr', 'thorns', 'heal', 'range', 'as', 'ms', 'dmg', 'dr', 'adMul', 'apMul', 'hpMul', 'skillSteal', 'gold'];
const blank = () => Object.fromEntries(ADD.map(k => [k, 0]));
const grow = ([base, per], level) => base + per * (level - 1);
const JOB_BONUS = { hpMul: .14, adMul: .12, apMul: .14, armor: 12, mr: 12, as: .1, ms: .05 }; // 轉職後全身能力一起提升
const MAX_PEN = .5;
export const CAP = { cdr: .45, crit: 1 }; // 冷卻、爆擊最多到這裡，再加也沒用

function gather(u) {
  const sum = blank(), take = mods => { for (const k in mods) if (k in sum) sum[k] += mods[k]; };
  for (const slot of u.items ?? []) if (slot) take(ITEMS[slot.id].stats);
  for (const id of BOOK_IDS) { const n = u.books?.[id]; if (n) for (const k in BOOKS[id].stats) sum[k] += BOOKS[id].stats[k] * n; }
  if (u.job) take(JOB_BONUS);
  const more = styleOf(u)?.mods?.(u.job ? 1 : 0); if (more) take(more);
  let drag = 0; // 好幾種緩速一起中，只算最重的那一種
  for (const b of u.buffs) if (b.mods) { if (b.slow) { drag = Math.min(drag, b.mods.ms); continue; } const n = b.stacks ?? 1; for (const k in b.mods) if (k in sum) sum[k] += b.mods[k] * n; }
  sum.ms += drag; return sum;
}

function heroStats(u) {
  const base = HEROES[u.type].base, { range, pace } = bodyOf(u), m = gather(u), L = u.level;
  return {
    hp: (grow(base.hp, L) + m.hp) * (1 + m.hpMul), mp: grow(base.mp, L) + m.mp,
    ad: (grow(base.ad, L) + m.ad) * (1 + m.adMul), ap: (grow(base.ap, L) + m.ap) * (1 + m.apMul),
    armor: grow(base.armor, L) + m.armor, mr: grow(base.mr, L) + m.mr, pen: Math.min(MAX_PEN, m.pen), as: grow(base.as, L) * (1 + m.as) * pace, range: range + (range > 3 ? m.range : m.range * .4),
    ms: base.ms * Math.max(.25, 1 + m.ms), hpr: grow(base.hpr, L) + m.hpr, mpr: grow(base.mpr, L) + m.mpr,
    crit: Math.min(CAP.crit, m.crit), critDmg: 1.75 + m.critDmg, steal: m.steal, skillSteal: m.skillSteal, cdr: Math.min(CAP.cdr, m.cdr),
    thorns: m.thorns, heal: 1 + m.heal, dmg: 1 + m.dmg, dr: Math.min(.8, m.dr), gold: 1 + m.gold,
  };
}

function plainStats(u) {
  const base = u.base, m = gather(u);
  return {
    hp: (base.hp + m.hp) * (1 + m.hpMul), mp: 0, ad: (base.ad + m.ad) * (1 + m.adMul), ap: base.ap ?? 0, armor: (base.armor ?? 0) + m.armor, mr: (base.mr ?? 0) + m.mr, pen: 0,
    as: (base.as ?? 1) * Math.max(.3, 1 + m.as), range: base.range ?? 1.4, ms: (base.ms ?? 0) * Math.max(.2, 1 + m.ms), hpr: (base.hpr ?? 0) + m.hpr, mpr: 0,
    crit: 0, critDmg: 1.5, steal: m.steal, skillSteal: 0, cdr: 0, thorns: m.thorns, heal: 1, dmg: 1 + m.dmg, dr: Math.min(.85, m.dr), gold: 1,
  };
}

export function stats(u) {
  if (!u.stale && u.s) return u.s;
  const before = u.s, s = u.kind === 'hero' ? heroStats(u) : plainStats(u);
  u.s = s; u.stale = false;
  // 上限變高時目前值跟著加，變低時只裁掉超出的。
  if (before) { u.hp = Math.min(s.hp, u.hp > 0 ? u.hp + Math.max(0, s.hp - before.hp) : u.hp); u.mp = Math.min(s.mp, (u.mp ?? 0) + Math.max(0, s.mp - before.mp)); }
  return s;
}

// 如果換成這些裝備、書、等級，能力會是多少。只算給人看，不動到本人
export const statsIf = (u, change) => heroStats({ ...u, ...change });

export const has = (u, flag) => u.buffs.some(b => b[flag]);
export const buffOf = (u, id) => u.buffs.find(b => b.id === id);
