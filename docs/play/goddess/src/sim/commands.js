// 玩家的指令。每一筆都當成不可信的外部資料檢查過才執行；伺服器和每個人的電腦跑同一份檢查。
import { clamp } from './math.js';
import { HALF, HOME, START } from './map.js';
import { buff, emit, heal, ticks } from './combat.js';
import { KEYS, cancelSwing, cast } from './act.js';
import { ITEMS, POTION, POTIONS, buy, sell } from './items.js';
import { BOOKS, read } from './books.js';
import { GIFTS, give } from './goddess.js';
import { len } from './math.js';
import { stats } from './stats.js';
import { rally } from './calls.js';
import { STYLE, choose } from './styles.js';

export const JOB_WAVE = 6, JOB_LEVEL = 8, RECALL = 2.4, POTION_CD = 14;
export const RANKS = { q: 4, w: 4, e: 4, r: 3 }, R_LEVELS = [6, 10, 14];
const number = v => typeof v === 'number' && Number.isFinite(v), PINGS = ['help', 'go', 'danger'];
export const atHome = u => u.gone || len(u.x, u.z) < HOME;
export const canRank = (u, key) => u.points > 0 && u.ranks[key] < RANKS[key] && (key !== 'r' ? u.level >= u.ranks[key] * 2 + 1 : u.level >= R_LEVELS[u.ranks.r]);
export const canJob = (world, u) => !u.job && !u.gone && world.wave >= JOB_WAVE && u.level >= JOB_LEVEL && atHome(u);

export const canStyle = (u, id) => Object.hasOwn(STYLE, id) && STYLE[id].hero === u.type && u.style !== id && (!u.style || atHome(u)); // 第一次在哪裡選都行，要換就得回女神身邊

const place = c => number(c.x) && number(c.z) ? [clamp(c.x, -HALF, HALF), clamp(c.z, -HALF, HALF)] : null;
const act = {
  move(world, u, c) { const p = place(c); if (!p) return; cancelSwing(u); u.next = null; u.order = { kind: 'move', x: p[0], z: p[1] }; },
  amove(world, u, c) { const p = place(c); if (!p) return; u.next = null; u.order = { kind: 'amove', x: p[0], z: p[1] }; },
  attack(world, u, c) { const f = world.byId[c.id]; if (f?.kind === 'foe' && !f.gone) u.order = { kind: 'attack', id: f.id }; },
  stop(world, u) { cancelSwing(u); u.order = { kind: 'stop' }; },
  cast(world, u, c) { const p = place(c); if (p && KEYS.includes(c.key)) cast(world, u, c.key, ...p); },
  rank(world, u, c) { if (!KEYS.includes(c.key) || !canRank(u, c.key)) return; u.points--; u.ranks[c.key]++; emit(world, { t: 'rank', u: u.id, key: c.key, n: u.ranks[c.key] }); },
  style(world, u, c) { if (typeof c.id === 'string' && canStyle(u, c.id)) choose(world, u, c.id); },
  buy(world, u, c) { if (atHome(u) && Object.hasOwn(ITEMS, c.id)) buy(world, u, c.id); },
  sell(world, u, c) { if (atHome(u) && Number.isInteger(c.i) && c.i >= 0 && c.i < u.items.length) sell(world, u, c.i); },
  book(world, u, c) { if (atHome(u) && Object.hasOwn(BOOKS, c.id)) read(world, u, c.id); },
  brew(world, u) { if (!atHome(u) || u.potions >= POTIONS || u.gold < POTION) return; u.gold -= POTION; u.tally.spent += POTION; u.potions++; emit(world, { t: 'brew', u: u.id }); },
  drink(world, u) { if (u.gone || !u.potions || (u.drinkAt ?? 0) > world.tick) return; u.potions--; u.drinkAt = world.tick + ticks(POTION_CD); const s = stats(u); heal(world, u, u, s.hp * .16); u.mp = Math.min(s.mp, u.mp + s.mp * .3); buff(world, u, { id: 'potion', hot: s.hp * .034 }, 5, u); emit(world, { t: 'drink', u: u.id }); },
  recall(world, u) { if (u.gone || u.recall || u.dash) return; u.order = null; u.act = null; u.recall = { since: world.tick, until: world.tick + ticks(RECALL), to: START[u.seat % START.length] }; emit(world, { t: 'recall', u: u.id, on: 1, s: RECALL }); },
  gift(world, u, c) { if (Object.hasOwn(GIFTS, c.id)) give(world, u, c.id); },
  job(world, u) { if (!canJob(world, u)) return; u.job = true; u.stale = true; const s = stats(u); u.hp = s.hp; u.mp = s.mp; for (const k of KEYS) u.cd[k] = 0; emit(world, { t: 'job', u: u.id }); },
  auto(world, u, c) { u.bot = !!c.on; u.order = null; u.next = null; u.fleeing = false; u.call = null; }, // 斷線的人先讓電腦接手。只有伺服器送得出來，玩家送的會在 net/room.js 被擋掉
  ping(world, u, c) { const p = place(c); if (!p || !PINGS.includes(c.type) || (u.pingAt ?? 0) > world.tick) return; u.pingAt = world.tick + 20; emit(world, { t: 'ping', u: u.id, type: c.type, x: p[0], z: p[1] }); rally(world, u, c.type, ...p); },
};
export const ORDERS = Object.keys(act).filter(k => k !== 'auto'); // 玩家送得出來的指令（net/room.js 照這份檢查）
const DEAD_OK = new Set(['style', 'buy', 'sell', 'book', 'brew', 'rank', 'gift', 'ping', 'auto']); // 倒下的時候還能做的事
export function command(world, seat, c) {
  const u = world.heroes[seat];
  if (!u || !c || typeof c !== 'object' || !Object.hasOwn(act, c.k)) return;
  if (u.gone && !DEAD_OK.has(c.k)) return;
  act[c.k](world, u, c);
}
