// 諸葛亮：青綠色的風、八卦陣、龍捲風。
import { FX, FX2, look, spread, TAU, TILT } from './kit.js';
import { every, fade, motes, stay } from './parts.js';
const G = i => look('zhuge', i), WIND = [.42, 1, .72], { atan2, cos, min, random, sin } = Math;
const aim = s => atan2(-s.dz * TILT, s.dx);
export const leaves = (k, x, z, n, r = 1) => { for (let i = 0; i < n; i++) k.vfx.add({ look: 'leaf', x: x + spread(-r, r), y: spread(.4, 2), z: z + spread(-r, r) * .7, vx: spread(-3, 3), vy: spread(.5, 2.5), vz: spread(-2, 2), g: 2, drag: 1, rot: random() * TAU, spin: spread(-8, 8), size: [.5, .36], color: k.view.tint.map(c => c * 1.3), glow: 0, alpha: .95, life: spread(.5, 1), fadeOut: .4 }); };

export const ZHUGE = {
  tint: WIND,
  attack(k, a) { k.face(G(3), a.x + a.u.fx * .8, a.z + a.u.fz * .8, { h: 1.1, size: [.5, 1.4], rot: random() * TAU, spin: 8, life: .18, alpha: .85 }); },
  hit(k, x, z, h, crit) { k.face(G(4), x, z, { h, near: 1.4, size: crit ? [1.2, 2.5] : [.8, 1.6], rot: random() * TAU, life: .18, alpha: .92 }); },
  shots: {
    wind: { draw(k, s) { stay.face(k, G(6), s.x, s.z, { h: 1.1, near: 1.5, size: 2.4, rot: aim(s), color: [1.35, 1.35, 1.25] }); s.trail(FX2.dot, WIND, .6, .24, .75); } },
    gust: { draw(k, s, dt) {
      const size = min(1, .4 + s.t * 5) * 4.3; stay.face(k, G(0), s.x, s.z, { h: 1.1, near: 1.7, size, rot: aim(s), color: [.5, .96, .74], glow: .24, alpha: min(1, (s.life - s.t) * 8) }); stay.face(k, G(6), s.x - s.dx, s.z - s.dz, { h: 1.1, near: 1, size: size * .9, rot: aim(s), color: [.5, .95, .74], alpha: .42 * min(1, (s.life - s.t) * 8) });
      every(s, 'next', .04, dt, () => { k.dust(s.x, s.z, 1, { r: 1, size: [.5, 1.4], alpha: .34 }); leaves(k, s.x, s.z, 1, 1.2); });
    } },
  },
  fx: {
    'zhuge.e'(k, e) {
      const { x, z, r } = e; k.flat(G(5), x, z, { size: [r * 1.2, r * .5], spin: -6, life: .8, fadeIn: .1, fadeOut: .4, color: [.6, .95, .78], alpha: .8 }); k.stand(G(7), x, z, { size: [2.6, 5.6], life: .85, fadeOut: .5, fadeIn: .08 });
      for (let i = 0; i < 3; i++) k.flat(FX.ring, x, z, { round: false, size: [r * 2.1, .8], delay: i * .12, color: WIND, alpha: .55, life: .5 }); leaves(k, x, z, 14, r * .7); motes(k, x, z, 12, { r, color: WIND }); k.light(x, z, 8, [.7, 2, 1.3], .6); k.shake(.12, x, z);
    },
  },
  zones: {
    bagua(k, q, dt) {
      const a = fade(q, .25, .45), pop = min(1, .5 + q.t * 2.4);
      stay.flat(k, G(2), q.x, q.z, { r: q.r * 1.05 * pop, rot: q.t * .5, alpha: a * .92, color: [.74, .86, .76], glow: .12 }); stay.flat(k, G(5), q.x, q.z, { y: .1, r: q.r * .8 * pop, rot: -q.t * 2.2, alpha: a * .22, color: [.6, .95, .75] });
      every(q, 'edge', .05, dt, () => { const t = random() * TAU, x = q.x + cos(t) * q.r, z = q.z + sin(t) * q.r; k.vfx.add({ look: FX2.jet, x, y: .1, z, vy: spread(1.5, 3), rot: Math.PI / 2, size: [.5, .3], wide: 2.4, color: WIND, alpha: .55 * a, life: spread(.3, .55), fadeIn: .2 }); });
      if (!q.shown) { q.shown = 1; k.light(q.x, q.z, q.r * 2, [.6, 1.8, 1.1], .6); k.shake(.1, q.x, q.z); motes(k, q.x, q.z, 14, { r: q.r, color: WIND }); }
    },
    // 龍捲風：圖左右翻面加上快轉的底盤，看起來一直在轉
    tornado(k, q, dt) {
      const a = fade(q, .35, .5), wob = sin(q.t * 9) * .16, turn = Math.floor(q.t * 15) % 2 ? -1 : 1, size = 8.4 * min(1, .4 + q.t * 1.8);
      stay.flat(k, G(5), q.x, q.z, { r: q.r * 1.5, rot: q.t * 11, alpha: a * .62, color: [.55, .9, .72] }); stay.stand(k, G(1), q.x + wob, q.z, { size, wide: turn * (1 + sin(q.t * 21) * .06), alpha: a * .85, color: [.72, 1, .86], glow: .18 }); stay.stand(k, G(1), q.x - wob, q.z - .3, { size: size * .92, wide: -turn, alpha: a * .35, color: [.5, .9, .72] });
      if (q.job) stay.stand(k, look('lubu', 5), q.x + wob, q.z + .2, { size: size * .82, wide: turn, alpha: a * .78, color: [1.1, .62, .34], glow: .16 });
      every(q, 'swirl', .04, dt, () => { const t = q.t * 9 + random(), r = q.r * spread(.5, 1.5), x = q.x + cos(t) * r, z = q.z + sin(t) * r * .8; k.dust(x, z, 1, { size: [.7, 1.9], alpha: .5, up: 2.4 }); leaves(k, x, z, 1, .5); if (random() < .3) k.vfx.add({ look: G(3), x, y: spread(.6, 3.4), z, rot: random() * TAU, spin: 12, size: [1.2, 2], glow: .34, alpha: .5, life: .2 }); });
      every(q, 'rumble', .16, dt, () => { k.shake(.09, q.x, q.z); k.light(q.x, q.z, 7, q.job ? [2, 1, .5] : [.6, 1.6, 1.1], .22); });
    },
  },
};
