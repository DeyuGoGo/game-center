// 寶箱在場上的樣子：從天上掉下來、發光等人、快打開時晃、打開後金幣噴出來。
import { OPEN, REACH } from '../sim/chest.js';
import { FX2, look, spread, TAU } from './fx/kit.js';
import { motes, stay } from './fx/parts.js';
import { MARK } from './marks.js';
import { footing } from './land.js';
import { flash } from './light.js';

const FALL = .55, SIZE = 3.1, GOLD = [1, .72, .26], { exp, max, min, random, sin } = Math;
const C = i => look('common', i);

export function chestLands(k, x, z) {
  k.play(FALL + .3, (_, t, dt) => { if (t >= FALL && t - dt < FALL) { k.dust(x, z, 12, { r: 1, size: [.8, 2], speed: 3.4, alpha: .6 }); k.shake(.22, x, z); k.light(x, z, 7, [2.4, 1.7, .7], .5); } });
}
export function chestOpens(k, x, z) {
  k.stand(C(4), x, z, { size: [4.5, 8], life: 1.2, fadeOut: .5 }); k.light(x, z, 11, [3, 2.1, .8], 1.1); k.shake(.3, x, z);
  for (let i = 0; i < 26; i++) k.vfx.add({ look: C(6), x: x + spread(-.4, .4), y: 1.1, z: z + .2, vx: spread(-3.6, 3.6), vy: spread(4.5, 9), vz: spread(-2, 2.6), g: 15, size: [.85, .85], rot: random() * TAU, spin: spread(-7, 7), life: spread(.8, 1.4), fadeOut: .25, floor: true, delay: random() * .16 });
  k.sparks(x, z, 26, { h: 1.2, speed: [3, 9], up: [3, 9], color: GOLD, life: [.3, .7] });
}
// left：一局結束時還剩多濃
export function drawChest(show, sim, alpha, left = 1) {
  const c = sim.chest;
  if (!c) return;
  const { kit: k, marks } = show, t = (sim.tick + alpha - c.born) / 30, opened = c.opened ? (sim.tick + alpha - c.opened) / 30 : -1, fall = min(1, t / FALL), hit = max(0, t - FALL), hold = c.hold / OPEN;
  const squash = opened >= 0 ? .3 * exp(-opened * 9) * sin(opened * 30 + 1.4) : fall < 1 ? -.08 : .26 * exp(-hit * 8) * sin(hit * 24 + 1.4), shake = hold > 0 && opened < 0 ? sin(t * 44) * .045 * (.4 + hold) : 0;
  const seen = (opened >= 0 ? min(1, (2.2 - opened) * 2.5) : 1) * left;
  k.prop('chest', opened >= 0 ? 1 : 0, c.x + shake, c.z, { size: SIZE, lift: (1 - fall * fall) * 11, squash, turn: shake * .8, seen, shade: 1.15, glow: opened >= 0 ? .55 : .16 + .1 * sin(t * 3) + hold * .3 });
  if (fall < 1 || seen <= 0) return;
  flash(c.x, footing(c.x, c.z) + 1.4, c.z + .6, opened >= 0 ? 8 : 5, GOLD.map(v => v * (1.1 + .25 * sin(t * 3)) * seen), .05);
  if (opened >= 0 || left < 1) return;
  marks.put(MARK.ring, c.x, footing(c.x, c.z), c.z, REACH, REACH, 0, GOLD, .75);
  if (hold > 0) marks.put(MARK.disc, c.x, footing(c.x, c.z) + .01, c.z, REACH, REACH, 0, [1, .55, .12], .8, hold);
  stay.stand(k, C(4), c.x, c.z, { size: 5.4 + sin(t * 2.1) * .2, forward: -.4, alpha: .4 + hold * .35 }); // 遠遠就看得到的一道光
  if (sim.tick % 4 === 0 && show.chestAt !== sim.tick) { show.chestAt = sim.tick; motes(k, c.x, c.z, 1, { r: 1.5, color: GOLD, look: FX2.dot, size: [.12, .26], up: [.8, 2.2] }); }
}
