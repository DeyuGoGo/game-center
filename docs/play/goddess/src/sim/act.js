// 英雄的行動：聽指令走路、追著打、出招。
import { DT, gap, len, near, toward } from './math.js';
import { after, alive, emit, fire, giveBack, heroesIn, ticks, unitOf } from './combat.js';
import { look, walk } from './motion.js';
import { has, stats } from './stats.js';
import { afterSwing, face, foeFor, reachOf, strike, swing } from './basic.js';
import { skillOf, styleOf } from './styles.js';

export const KEYS = ['q', 'w', 'e', 'r'];
const ACQUIRE = 1.8; // 站著不動時，射程外再多看這麼遠
export const cooldownOf = (u, key) => { const skill = skillOf(u, key), rank = u.ranks[key]; return rank ? skill.cd[rank - 1] * (1 - stats(u).cdr) * (skill.jobCd && u.job ? skill.jobCd : 1) : 0; };
export const costOf = (u, key) => { const rank = u.ranks[key]; return rank && u.again?.key !== key ? skillOf(u, key).mp[rank - 1] : 0; };

export function canCast(world, u, key) {
  if (u.gone || !u.ranks[key]) return 'none';
  if (has(u, 'stun') || has(u, 'silence')) return 'stun';
  if (u.cd[key] > world.tick) return 'cd';
  if (u.mp < costOf(u, key)) return 'mp';
  return 'ok';
}

// 冷卻從按下去開始算。可以連按的招（again）：幾秒內還能免費再放幾次，放完或時間到了才開始等
const AGAIN = 4, BREATH = .3; // 幾秒內要接著放；兩次之間至少隔多久
const closeAgain = u => { const { key, cd, full } = u.again; u.cd[key] = Math.max(u.cd[key], cd); u.cdFull[key] = full; u.again = null; };
function startWait(world, u, key, skill) {
  const now = world.tick, full = cooldownOf(u, key), more = u.again?.key === key;
  if (more) u.again.left--; else if (skill.again) u.again = { key, left: skill.again(u), until: now + ticks(AGAIN), cd: now + ticks(full), full };
  if (u.again?.key !== key) { u.cd[key] = now + ticks(full); u.cdFull[key] = full; return; }
  u.cd[key] = now + ticks(BREATH); u.cdFull[key] = BREATH; if (!u.again.left) closeAgain(u);
}

function aimAt(world, u, skill, x, z) {
  const [dx, dz, l] = toward(u.x, u.z, x, z, u.fx, u.fz), far = skill.range ?? 0;
  if (skill.aim === 'self') return { x: u.x, z: u.z, dx, dz };
  if (skill.aim === 'ally') {
    const mates = heroesIn(world, u.x, u.z, far).filter(h => h !== u || skill.self !== false).sort((a, b) => len(a.x - x, a.z - z) - len(b.x - x, b.z - z) || a.id - b.id);
    const mate = mates[0] ?? u;
    return { x: mate.x, z: mate.z, dx, dz, ally: mate.id };
  }
  const k = skill.aim === 'point' ? Math.min(l, far) : far;
  return { x: u.x + dx * k, z: u.z + dz * k, dx, dz };
}

export function cast(world, u, key, x, z) {
  if (canCast(world, u, key) !== 'ok') return false;
  if (u.dash || u.push) { u.next = { key, x, z, until: world.tick + 14 }; return false; }
  if (u.act?.kind === 'cast' && world.tick < u.act.endAt) { u.next = { key, x, z, until: world.tick + 20 }; return false; }
  const skill = skillOf(u, key), rank = u.ranks[key], at = aimAt(world, u, skill, x, z), cost = costOf(u, key);
  u.mp -= cost; if (skill.blood) u.hp = Math.max(1, u.hp - stats(u).hp * skill.blood); // 花血的招不會把自己弄死
  startWait(world, u, key, skill);
  if (skill.aim !== 'self') look(u, at.dx, at.dz);
  const hit = skill.hit ?? .2, end = skill.end ?? hit + .2;
  emit(world, { t: 'cast', u: u.id, key, x: at.x, z: at.z, dx: at.dx, dz: at.dz, ally: at.ally, hit, end, rank, job: u.job ? 1 : 0 });
  if (skill.free) { release(world, u, key, rank, at); return true; } // 不用停下來的招
  u.act = { kind: 'cast', key, rank, at, cost, since: world.tick, hitAt: world.tick + ticks(hit), endAt: world.tick + ticks(end), done: false };
  if (u.order?.kind === 'attack' && !skill.keep) u.order = { ...u.order };
  return true;
}

// 招真的放出來的那一刻。起手就被暈斷的不算放過，「每放一招」的好處也拿不到
function release(world, u, key, rank, at) { fire(world, u, 'onCast', key, at); skillOf(u, key).run(world, u, rank, at); rewind(world, u); }
// 普攻流派放完一招，下一下普攻馬上就能出手：打一下、放一招、再打一下。正要打下去的話，等這一下打完
function rewind(world, u) { if (!styleOf(u)?.basic) return; if (u.act?.kind === 'attack' && !u.act.done) u.act.again = true; else if (u.ready > world.tick) u.ready = world.tick; }

function stepAct(world, u) {
  const act = u.act;
  if (!act.done && world.tick >= act.hitAt) {
    act.done = true;
    if (act.kind === 'attack') {
      const target = unitOf(world, act.target);
      u.ready = act.again ? world.tick : afterSwing(act);
      if (alive(target) && gap(u, target) <= reachOf(u, target) + 1.6) strike(world, u, target);
    } else release(world, u, act.key, act.rank, act.at);
  }
  if (act !== u.act) return;
  if (world.tick >= act.endAt) u.act = null;
}

// 能邊走邊出的招，還沒放出來之前不揮武器，不然會被普攻蓋掉：藍花了、招沒出來
const winding = u => u.act?.kind === 'cast' && !u.act.done;
const canSwing = (world, u) => world.tick >= (u.ready ?? 0) && !winding(u) && u.act?.kind !== 'attack' && !has(u, 'disarm');
// 邊走邊打的流派：走路時射程內有人就射，臉一直朝著他
const strolls = u => !!styleOf(u)?.strolls;
function shootOnTheGo(world, u) { const f = foeFor(world, u, stats(u).range); if (!f) return; if (canSwing(world, u)) swing(world, u, f); face(u, f); }
function chase(world, u, target) {
  const reach = reachOf(u, target);
  if (gap(u, target) <= reach) { if (canSwing(world, u)) swing(world, u, target); else face(u, target); return; }
  walk(u, target.x, target.z, reach * .92);
}

function followOrder(world, u) {
  const order = u.order;
  if (!order || order.kind === 'stop') {
    const f = foeFor(world, u, stats(u).range + (order ? .3 : ACQUIRE));
    if (f && !u.quiet) chase(world, u, f);
    return;
  }
  if (order.kind === 'move') { if (walk(u, order.x, order.z)) u.order = null; if (strolls(u)) shootOnTheGo(world, u); return; }
  if (order.kind === 'attack') {
    const f = unitOf(world, order.id);
    if (!alive(f)) { u.order = null; return; }
    chase(world, u, f); return;
  }
  if (order.kind === 'amove') {
    const f = foeFor(world, u, stats(u).range + 2.6);
    if (f) { chase(world, u, f); return; }
    if (walk(u, order.x, order.z, .3)) u.order = null;
  }
}

// 出手還沒打到就改去走路，等於收回這一下；打到之後可以馬上走。
export function cancelSwing(u) { if (u.act?.kind === 'attack' && !strolls(u)) u.act = null; }
const free = u => u.act.kind === 'cast' ? skillOf(u, u.act.key).mobile : strolls(u); // 出手的時候腳還能不能動

export function stepHero(world, u) {
  if (u.again && world.tick >= u.again.until) closeAgain(u);
  if (has(u, 'stun')) { giveBack(world, u); u.act = null; return; }
  if (u.next) { const { key, x, z, until } = u.next; if (world.tick > until) u.next = null; else if (!u.dash && !u.push && !(u.act?.kind === 'cast')) { u.next = null; cast(world, u, key, x, z); } }
  if (u.act) { stepAct(world, u); if (u.act && !free(u)) return; }
  if (u.recall) return;
  if (has(u, 'root')) { const f = foeFor(world, u, stats(u).range + .2); if (f && gap(u, f) <= reachOf(u, f)) chase(world, u, f); return; }
  followOrder(world, u);
}

// 回女神旁邊：站著等 2.4 秒，被打到或移動就中斷。
export function stepRecall(world, u) {
  const r = u.recall;
  if (!r) return;
  if (u.hitAt > r.since || u.order || u.act || has(u, 'stun')) { u.recall = null; emit(world, { t: 'recall', u: u.id, on: 0 }); return; }
  if (world.tick >= r.until) { u.recall = null; const [x, z] = r.to; emit(world, { t: 'recall', u: u.id, on: 2, x: u.x, z: u.z }); u.x = u.px = x; u.z = u.pz = z; }
}
export { after, near, DT };
