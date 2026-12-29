// 普攻：打得到誰、多久一下、打多痛、怎麼打中。流派（styles.js）可以把其中幾樣換掉。
import { RATE, gap, random, toward } from './math.js';
import { PASSIVES } from './skills/index.js';
import { alive, emit, fire, hurt, shoot, ticks } from './combat.js';
import { look } from './motion.js';
import { has, stats } from './stats.js';
import { bodyOf, styleOf } from './styles.js';

const PLAIN = { ad: 1 }, REST = .16; // 沒選流派時，普攻就是一倍物攻；打到之後站多久才能動
export const reachOf = (u, target) => stats(u).range + target.r + u.r * .5 + (styleOf(u)?.stretch?.(u) ?? 0); // stretch：這一下會撲上去，可以從更遠的地方出手

// 最靠近的敵人
function nearestFoe(world, u, reach) {
  let best = null, low = 1e9;
  for (const f of world.foes) {
    if (!alive(f) || has(f, 'stealth')) continue;
    const d = gap(u, f) - f.r;
    if (d < reach && d < low) { low = d; best = f; }
  }
  return best;
}
// 沒指定打誰的時候：剛才在打的那隻還打得到就繼續打，不然挑最近的
export function foeFor(world, u, reach) {
  const held = world.byId[u.held]; if (held?.kind === 'foe' && alive(held) && !has(held, 'stealth') && gap(u, held) <= reachOf(u, held)) return held;
  const f = nearestFoe(world, u, reach); u.held = f?.id; return f;
}
export const face = (u, target) => look(u, ...toward(u.x, u.z, target.x, target.z, u.fx, u.fz));

// 沒爆擊時一下打多痛。說明和商店也用這一份
export const scaleOf = style => style?.scale ?? PLAIN, basicWith = (style, s) => Object.entries(scaleOf(style)).reduce((n, [stat, share]) => n + s[stat] * share, 0);

// 一下普攻。base 是沒爆擊時多痛；land 是打中主要的那個：裝備、被動的效果跟著發動；graze 是順便掃到的：一樣算普攻、會吸血，但不發動效果；
// spread 是打中一片：主要的那個躲掉了就換旁邊的頂上，其他人吃 side 成
function blowOf(world, u, target, k) {
  const s = stats(u), style = styleOf(u), luck = random(world) < s.crit, crit = luck || !!PASSIVES[u.type].sure?.(target) || !!style?.sure?.(world, u, target);
  const base = basicWith(style, s) * k, n = base * (crit ? s.critDmg : 1), hit = { kind: 'basic', school: style?.school ?? 'ad', crit };
  const land = (f, k = 1, more) => { const dealt = hurt(world, u, f, n * k, { ...hit, ...more }); fire(world, u, 'onBasic', f, dealt, crit); }, graze = (f, k = 1, more) => { hurt(world, u, f, n * k, { ...hit, ...more }); };
  return { base, crit, land, graze, spread(hits, main, side, k = 1, more) { const first = hits.includes(main) ? main : hits[0]; for (const f of hits) if (f === first) land(f, k, more); else graze(f, k * side, more); } };
}
// 射一發會追人的出去，打到才算
export function send(world, u, target, blow, { k, speed }, onHit = f => blow.land(f), more = {}) {
  const [dx, dz] = toward(u.x, u.z, target.x, target.z, u.fx, u.fz);
  return shoot(world, u, { k, x: u.x + dx * .7, z: u.z + dz * .7, vx: dx * speed, vz: dz * speed, homing: target.id, speed, life: 2, crit: blow.crit, basic: true, onHit: (w, shot, f) => { onHit(f); return true; }, ...more });
}
export function strike(world, u, target, k = 1) {
  const blow = blowOf(world, u, target, k), style = styleOf(u), { shot } = bodyOf(u); u.swings = (u.swings ?? 0) + 1;
  if (style?.strike) { style.strike(world, u, target, blow); return; }
  if (!shot) { blow.land(target); emit(world, { t: 'swing', u: u.id, b: target.id, crit: blow.crit }); return; }
  send(world, u, target, blow, shot); fire(world, u, 'onShoot', target, blow.crit);
}

export function swing(world, u, target) {
  const s = stats(u), period = 1 / s.as, wind = Math.min(bodyOf(u).wind, period * .4);
  face(u, target);
  const due = world.tick - (u.ready ?? 0) < 1 ? u.ready : world.tick; // 本來該在哪一刻出手。不到一拍的零頭留給下一下，攻速加一點點也算數
  u.act = { kind: 'attack', target: target.id, due, since: world.tick, hitAt: world.tick + ticks(wind), endAt: world.tick + ticks(Math.min(period, wind + REST)), done: false, period };
  emit(world, { t: 'attack', u: u.id, b: target.id, wind, period });
}
export const afterSwing = act => act.due + act.period * RATE; // 下一下最早什麼時候

// 馬上再打一下：不管剛才打過沒有，打得到人就立刻出手（普攻流派的招都靠這個）
export function strikeNow(world, u, more = .6) {
  if (u.act && !u.act.done || u.dash) return u.act?.kind === 'attack'; // 正要打下去，就讓這一下打完；正在放別招，別蓋掉它
  u.ready = world.tick; const f = foeFor(world, u, stats(u).range + more); if (!f || has(u, 'disarm')) return false;
  swing(world, u, f); return true;
}
