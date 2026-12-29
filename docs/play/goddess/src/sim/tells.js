// 大招落下前，地上的紅色警告。形狀：disc 圓、cone 扇形、lane 直條、donut 中間安全的圓環。
import { cos, toward } from './math.js';
import { alive, ticks } from './combat.js';

export function tell(world, src, spec, seconds) {
  const t = { id: world.nextId++, src: src?.id ?? -1, dx: 1, dz: 0, ...spec, born: world.tick, until: world.tick + ticks(seconds) };
  world.tells.push(t);
  return t;
}
export const untell = (world, src) => { world.tells = world.tells.filter(t => t.src !== src.id); };

// 某個單位有沒有踩在範圍裡。pad：多算一點（電腦隊友閃招用）。
export function inside(t, u, pad = 0) {
  const rx = u.x - t.x, rz = u.z - t.z, reach = t.r + pad;
  if (t.shape === 'lane') { const along = rx * t.dx + rz * t.dz, side = Math.abs(rx * t.dz - rz * t.dx); return along > -.4 - pad && along < reach && side < t.half + pad + u.r * .6; }
  const d2 = rx * rx + rz * rz;
  if (d2 > (reach + u.r * .5) * (reach + u.r * .5)) return false;
  if (t.shape === 'donut') return d2 > (t.inner - pad) * (t.inner - pad);
  if (t.shape !== 'cone') return true;
  const [ux, uz, l] = toward(t.x, t.z, u.x, u.z, t.dx, t.dz);
  return l < 1.1 || ux * t.dx + uz * t.dz >= cos(Math.min(3.1, t.wide + pad * .12));
}
export const friends = world => [...world.heroes, ...world.pets].filter(alive);
export const caught = (world, t) => friends(world).filter(u => inside(t, u));
