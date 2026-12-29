// 最後一關：早上六點的鬧鐘，從天上跳到女神附近。牠設了三個鬧鐘：血打完會「賴床」十秒，大家要站到旁邊把鈕按下去。
// 按掉第三次天才會亮；沒按到，牠會補一點血再響一次。
import { DT, clamp, pick, toward } from './math.js';
import { buff, emit, fx, heroesIn, hurt, stun, ticks } from './combat.js';
import { HALF, LANES, SEASONS } from './map.js';
import { dash } from './motion.js';
import { stats } from './stats.js';
import { caught, tell } from './tells.js';
import { makeFoe } from './units.js';
import { startle } from './waves.js';

const SNOOZE = 10, NEXT = [1, .8, .9], LATE = .34; // 賴床幾秒、每一次醒來有幾成血、沒按到時剩幾成
const SPOT = .7, FAR = 24, FLIGHT = 1.5, LAND_R = 5.4; // 落在路的哪一段、從多遠跳過來、飛幾秒、落地震多大
export const PRESS = 5, PRESS_R = 3.6, ROUNDS = 3; // 要按幾秒（人越多越快）、站多近才按得到、總共幾個鬧鐘

function arrive(world, f, x, z) {
  const spec = { shape: 'disc', x, z, r: LAND_R };
  tell(world, null, spec, FLIGHT);
  dash(world, f, x, z, FLIGHT, { pass: true, clip: 'run', high: 13, end(w, me) {
    fx(w, 'boss.land', me.x, me.z, { u: me.id, r: LAND_R });
    for (const u of caught(w, spec)) { hurt(w, me, u, stats(me).ad * 2, { kind: 'skill', school: 'ad' }); stun(w, u, .7, me); }
  } });
}
export function wakeClock(world) {
  const season = pick(world, SEASONS), lane = LANES[season], at = Math.floor(lane.length * SPOT), [x, z] = lane[at], [dx, dz] = toward(0, 0, x, z), edge = v => clamp(v, -HALF, HALF);
  const power = { hp: world.scale.hp * world.hard.hp * (.55 + .15 * world.heroes.length), ad: world.hard.ad * 2.1, loud: 1.8 }, f = makeFoe(world, 'clock', season, { power, x: edge(x + dx * FAR), z: edge(z + dz * FAR), at });
  world.clock = f.id; f.round = 1; f.lastStand = nod;
  arrive(world, f, x, z);
  emit(world, { t: 'boss', u: f.id, type: 'clock', season });
}
// 血打完了：先不倒，賴床
function nod(world, f) {
  if (f.snooze?.pressed) return false;
  f.hp = 1; f.act = null; f.dash = null;
  if (f.snooze) return true;
  f.snooze = { until: world.tick + ticks(SNOOZE), press: 0 }; f.fixed = true;
  buff(world, f, { id: 'snooze', invuln: true }, SNOOZE + 1);
  world.tells = world.tells.filter(t => t.src !== f.id);
  emit(world, { t: 'snooze', u: f.id, on: 1, s: SNOOZE, round: f.round });
  return true;
}
function wake(world, f, k, late) {
  Object.assign(f, { snooze: null, fixed: false, buffs: [], stale: true, cds: {}, metAt: world.tick });
  f.hp = stats(f).hp * k;
  f.hurry = 1 - .14 * (f.round - 1); // 招式放得更密
  if (f.round > 1) { buff(world, f, { id: 'round', mods: { as: .22 * f.round, ms: .12 * f.round, dmg: .16 * (f.round - 1) } }, 999); if (!late) startle(world, f.round); }
  emit(world, { t: 'snooze', u: f.id, on: 0, round: f.round, late });
}
function dawn(world, f) {
  f.snooze.pressed = true; f.buffs = []; f.stale = true;
  world.over ??= { win: true, at: world.tick };
  emit(world, { t: 'dawn', u: f.id });
  hurt(world, null, f, 1e6, { school: 'true', quiet: true });
}

// 回傳 true：這一拍牠在賴床，不要動。
export function stepClock(world, f) {
  const z = f.snooze;
  if (!z) return false;
  const hands = heroesIn(world, f.x, f.z, PRESS_R).length;
  z.press = Math.max(0, z.press + DT * (hands ? .75 + hands * .35 : -.6));
  if (z.press >= PRESS) { if (f.round < ROUNDS) wake(world, f, NEXT[f.round++], false); else dawn(world, f); return true; }
  if (world.tick >= z.until) { wake(world, f, LATE, true); return false; }
  return true;
}
