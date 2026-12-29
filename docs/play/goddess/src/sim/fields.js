// 飛在空中的東西、留在地上的範圍、路邊的夜燈。
import { DT, gap, near, toward } from './math.js';
import { alive, emit, foesIn, heal, heroesIn, hurt, shoot, ticks } from './combat.js';
import { stats } from './stats.js';
import { friends } from './tells.js';

const targets = (world, s) => s.team === 0 ? world.foes : friends(world);

function home(world, s) {
  const t = world.byId[s.homing];
  if (!alive(t)) { s.homing = undefined; s.until = Math.min(s.until, world.tick + 5); return false; }
  const [dx, dz, l] = toward(s.x, s.z, t.x, t.z, s.dx, s.dz), go = s.speed * DT;
  s.dx = dx; s.dz = dz; s.vx = dx * s.speed; s.vz = dz * s.speed;
  if (l > go + t.r * .5) return false;
  s.x = t.x; s.z = t.z;
  if (s.onHit(world, s, t)) end(world, s, t);
  else s.homing = undefined;
  return true;
}
function end(world, s, u) { s.dead = true; emit(world, { t: 'shotend', id: s.id, k: s.k, x: s.x, z: s.z, b: u?.id ?? -1 }); }

function stepShot(world, s) {
  if (world.tick >= s.until) { end(world, s); return; }
  if (s.homing !== undefined && home(world, s)) return;
  if (s.back) { // 迴旋鏢：飛到底再回到主人手上
    s.flown = (s.flown ?? 0) + Math.sqrt(s.vx * s.vx + s.vz * s.vz) * DT;
    const u = world.byId[s.src];
    if (!s.home && s.flown > s.back) s.home = true;
    if (s.home) { if (!alive(u)) { end(world, s); return; } const speed = 19, [dx, dz, l] = toward(s.x, s.z, u.x, u.z, s.dx, s.dz); s.vx = dx * speed; s.vz = dz * speed; if (l < .8) { end(world, s, u); return; } }
  }
  s.x += s.vx * DT; s.z += s.vz * DT;
  if (s.homing !== undefined) return;
  for (const f of targets(world, s)) {
    if (!alive(f) || !near(f, s.x, s.z, s.r + f.r)) continue;
    if (s.onHit?.(world, s, f)) { end(world, s, f); return; }
  }
}
export function stepShots(world) {
  for (const s of world.shots) if (!s.dead) stepShot(world, s);
  if (world.shots.some(s => s.dead)) world.shots = world.shots.filter(s => !s.dead);
}

export function stepZones(world) {
  for (const z of world.zones) {
    if (z.follow !== undefined && z.follow !== null) { const u = world.byId[z.follow]; if (alive(u)) { z.x = u.x; z.z = u.z; } else z.until = world.tick; }
    z.onStep?.(world, z);
    if (world.tick >= z.next && world.tick <= z.until) { z.next = world.tick + ticks(z.every); z.onTick?.(world, z); }
    if (world.tick >= z.until) { z.dead = true; z.onEnd?.(world, z); emit(world, { t: 'zoneend', id: z.id, k: z.k }); }
  }
  if (world.zones.some(z => z.dead)) world.zones = world.zones.filter(z => !z.dead);
}

// ── 夜燈：照到敵人會射光，附近的隊友慢慢補血。被打破後，站在旁邊四秒可以重新點亮 ──
export const RELIGHT = 4, RELIGHT_R = 2.4, CLEAR_R = 6.5;
const GLOW_R = 6;
function relight(world, lamp) {
  const near = heroesIn(world, lamp.x, lamp.z, RELIGHT_R), blocked = foesIn(world, lamp.x, lamp.z, CLEAR_R).length > 0;
  if (!near.length || blocked) { lamp.relight = Math.max(0, lamp.relight - DT * .5); return; }
  lamp.relight += DT * Math.min(2, .7 + near.length * .3);
  if (lamp.relight < RELIGHT) return;
  lamp.relight = 0; lamp.gone = false; lamp.stale = true; lamp.hp = stats(lamp).hp * .6; lamp.buffs = [];
  for (const h of near) h.tally.relit++;
  emit(world, { t: 'relit', u: lamp.id });
}
export function stepLamps(world) {
  for (const lamp of world.lamps) {
    if (lamp.gone) { relight(world, lamp); continue; }
    const s = stats(lamp);
    if (world.tick - lamp.hitAt > 240) lamp.hp = Math.min(s.hp, lamp.hp + s.hp * .01 * DT * 2);
    if (world.tick % 30 === lamp.id % 30) for (const h of heroesIn(world, lamp.x, lamp.z, GLOW_R)) { heal(world, null, h, stats(h).hp * .012, { quiet: true }); h.mp = Math.min(stats(h).mp, h.mp + stats(h).mp * .012); }
    if (world.tick < lamp.ready) continue;
    const f = foesIn(world, lamp.x, lamp.z, s.range).sort((a, b) => gap(a, lamp) - gap(b, lamp) || a.id - b.id)[0];
    if (!f) continue;
    lamp.ready = world.tick + ticks(1 / s.as);
    const [dx, dz] = toward(lamp.x, lamp.z, f.x, f.z), power = s.ad * world.lampPower;
    shoot(world, lamp, { k: 'light', x: lamp.x, z: lamp.z, vx: dx * 15, vz: dz * 15, homing: f.id, speed: 15, life: 2, onHit: (w, shot, o) => { hurt(w, lamp, o, power, { kind: 'item', school: 'ap', quiet: true }); return true; } });
  }
}
