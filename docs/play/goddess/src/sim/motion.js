// 走路、繞過石頭、衝刺、被推開，以及怪物之間不要疊在一起。
import { DT, clamp, len, toward } from './math.js';
import { HALF, settle } from './map.js';
import { aim } from './paths.js';
import { stats } from './stats.js';

const TIGHT = 3.2; // 離目標多近還擠不過去，就當作到了

export function look(u, dx, dz) { if (dx || dz) { u.fx = dx; u.fz = dz; if (Math.abs(dx) > .12) u.side = dx > 0 ? 1 : -1; } }

// 往目標走一拍。回傳是不是到了；目標就在石縫裡擠不進去時，走到最近的地方也算到。
export function walk(u, tx, tz, stop = .08, speed = stats(u).ms) {
  const [dx, dz, l] = toward(u.x, u.z, tx, tz), step = speed * DT;
  if (l <= stop) return true;
  const next = aim(u, tx, tz), [ux, uz] = next ? toward(u.x, u.z, ...next, dx, dz) : [dx, dz], go = Math.min(step, l);
  const x = u.x, z = u.z;
  [u.x, u.z] = settle(x + ux * go, z + uz * go, u.r);
  look(u, ux, uz);
  u.moving = true;
  return l - go <= stop || l < TIGHT && len(u.x - x, u.z - z) < step * .12;
}

// 衝刺：在 seconds 內滑到終點，途中可以撞人。
export function dash(world, u, x, z, seconds, more = {}) {
  const [tx, tz] = more.pass ? [clamp(x, -HALF, HALF), clamp(z, -HALF, HALF)] : settle(x, z, u.r);
  const n = Math.max(1, Math.round(seconds / DT));
  u.dash = { x0: u.x, z0: u.z, x1: tx, z1: tz, n, i: 0, ...more };
  const [dx, dz, l] = toward(u.x, u.z, tx, tz, u.fx, u.fz);
  u.dash.dx = dx; u.dash.dz = dz; u.dash.length = l;
  look(u, dx, dz);
  return u.dash;
}

export function stepForced(world, u) {
  if (u.dash) {
    const d = u.dash; d.i++;
    const k = d.i / d.n, e = d.ease === 'out' ? 1 - (1 - k) * (1 - k) : k;
    u.x = d.x0 + (d.x1 - d.x0) * e; u.z = d.z0 + (d.z1 - d.z0) * e;
    if (!d.pass) [u.x, u.z] = settle(u.x, u.z, u.r);
    d.step?.(world, u, d);
    if (d.i >= d.n && u.dash === d) { u.dash = null; [u.x, u.z] = settle(u.x, u.z, u.r); d.end?.(world, u, d); }
    return true;
  }
  if (u.push) {
    const p = u.push, k = p.left > 4 ? 1.25 : .5;
    [u.x, u.z] = settle(u.x + p.vx * k, u.z + p.vz * k, u.r);
    if (--p.left <= 0) u.push = null;
    return true;
  }
  return false;
}

// 怪物彼此推開一點，也讓一點位子給英雄。用格子找鄰居，順序固定。
// 圍著人打的那幾隻站得開一點，才會繞成一圈、看得出有幾隻；躲在人正後方的往兩邊讓，不然會被擋住。
const CELL = 2.4, WIDE = 64, SNUG = .92, RING = 1.55, RING_BIG = 1.25, BEHIND = .024;
export function spread(world) {
  const grid = new Map(), list = world.foes, key = (x, z) => (Math.floor(x / CELL) + 32) * WIDE + Math.floor(z / CELL) + 32;
  for (const f of list) { const k = key(f.x, f.z), cell = grid.get(k); if (cell) cell.push(f); else grid.set(k, [f]); }
  for (const f of list) {
    if (f.dash || f.fixed) continue;
    let mx = 0, mz = 0;
    const cx = Math.floor(f.x / CELL), cz = Math.floor(f.z / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of grid.get((cx + i + 32) * WIDE + cz + j + 32) ?? []) {
      if (o === f) continue;
      const dx = f.x - o.x, dz = f.z - o.z, d = len(dx, dz), least = (f.r + o.r) * (f.close && o.close ? f.elite || o.elite || f.boss || o.boss ? RING_BIG : RING : SNUG);
      if (d >= least) continue;
      const k = (least - d) * .32 * (o.r / (f.r + o.r)) * 2, a = d > 1e-3 ? 1 / d : 0;
      mx += (a ? dx * a : f.id % 2 ? 1 : -1) * k; mz += (a ? dz * a : f.id % 3 - 1) * k;
    }
    for (const h of world.heroes) {
      if (h.gone) continue;
      const dx = f.x - h.x, dz = f.z - h.z, d = len(dx, dz), least = f.r + h.r;
      if (d < least && d > 1e-3) { const k = (least - d) * .35; mx += dx / d * k; mz += dz / d * k; }
      if (f.close === h.id && !f.boss && dz < 0 && Math.abs(dx) < least) { const side = dx > 0 || dx === 0 && f.id % 2 ? 1 : -1; mx += side * BEHIND; mz += BEHIND * .5; }
    }
    if (mx || mz) { const l = len(mx, mz), most = .09, k = l > most ? most / l : 1; [f.x, f.z] = settle(f.x + mx * k, f.z + mz * k, f.r); }
  }
}

// 頭目的身體裡不能站人，會慢慢被擠到外圍。電腦隊友另外會跟別人隔開一點，也會繞到頭目前面來打，才看得清楚誰在哪裡。
const BODY = 1.2, ELBOW = 1.05, AROUND = 2.2, NUDGE = .06;
export function makeRoom(world) {
  const bosses = world.foes.filter(f => f.boss && !f.gone && !f.dash);
  for (const h of world.heroes) {
    if (h.gone || h.dash || h.push) continue;
    let mx = 0, mz = 0;
    for (const f of bosses) {
      const dx = h.x - f.x, dz = h.z - f.z, d = Math.max(1e-3, len(dx, dz)), body = f.r * BODY + h.r;
      if (d < body) { mx += dx / d * (body - d); mz += (d > .01 ? dz / d : 1) * (body - d); }
      if (h.bot && dz < .4 && d < body + AROUND) { const side = dx >= 0 ? .05 : -.05; mx -= dz / d * side; mz += dx / d * side; }
    }
    if (h.bot) for (const o of world.heroes) {
      if (o === h || o.gone) continue;
      const dx = h.x - o.x, dz = h.z - o.z, d = len(dx, dz); if (d >= ELBOW) continue;
      const k = (ELBOW - d) * .2; mx += (d > .01 ? dx / d : h.id % 2 ? 1 : -1) * k; mz += (d > .01 ? dz / d : .5) * k;
    }
    if (mx || mz) { const l = len(mx, mz), k = l > NUDGE ? NUDGE / l : 1; [h.x, h.z] = settle(h.x + mx * k, h.z + mz * k, h.r); }
  }
}
