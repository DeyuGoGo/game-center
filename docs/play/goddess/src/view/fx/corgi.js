// 柯基犬的招式：橘色的叫聲、飛散的報紙、日出。
import { FX, FX2, look, spread, TAU, TILT } from './kit.js';
import { few } from './parts.js';
const C = i => look('corgi', i), WARM = [1, .62, .24], { atan2, min, random } = Math;

// 一道往前飛的叫聲。力氣越大越大顆
function wave(k, s, size, alpha) {
  const p = k.at(s.x, s.z, 1.0, 1.2), rot = atan2(-s.dz * TILT, s.dx);
  k.vfx.once({ look: C(0), x: p.x, y: p.y, z: p.z, rot, size: size * p.k, color: [1.1, .9, .7], alpha });
  k.vfx.once({ look: FX2.dot, x: p.x, y: p.y, z: p.z, size: size * 1.5 * p.k, color: WARM, alpha: alpha * .13 });
}
export const CORGI = {
  tint: WARM,
  attack(k, a) { const { x, z } = a; k.face(C(4), x + a.u.fx * .8, z + a.u.fz * .8, { h: 1.05, near: 1.2, size: [.3, .85], rot: random() * TAU, life: .13, alpha: .8 }); },
  hit(k, x, z, h, crit) { if (few(k, 'yelp', 4)) k.face(C(4), x, z, { h, size: crit ? [1.3, 2.4] : [.8, 1.45], rot: random() * TAU, life: .17, alpha: .92 }); },
  shots: {
    yap: { draw(k, s) { wave(k, s, min(1.5, .7 + s.t * 2.4), .95); } },
    bark: {
      draw(k, s, dt) {
        const grow = min(1, s.t / .2); wave(k, s, 1.7 + grow * 2.1, min(1, (s.life - s.t) * 7));
        s.next = (s.next ?? 0) - dt; if (s.next > 0) return; s.next = .028;
        k.lick(s.x + spread(-.4, .4), .8 + spread(-.4, .5), s.z + spread(-.5, .5), { size: [.8, .2], color: WARM, alpha: .55, life: .26 });
        k.dust(s.x, s.z, 1, { r: .8, size: [.4, 1.2], alpha: .28 });
      },
    },
  },
  fx: {
    // 上頭條：蓋一個爪印
    'corgi.p'(k, e, a) { k.face(C(1), e.x, e.z, { h: (a?.size ?? 1.5) * .7, near: 1.6, size: [.7, 1.55], rot: spread(-.3, .3), life: .36, fadeOut: .5, alpha: .95 }); },
    'corgi.w'(k, e, a) {
      k.flat(C(7), e.x, e.z, { size: [.5, 1.9], life: .5, alpha: .9 }); k.dust(e.x, e.z, 8, { r: .5, speed: 3 });
      a.trail = { t: 0, every: .045, left: 3, run(kit, me) {
        if (me.speed < 2) return;
        const back = [-me.u.fx, -me.u.fz];
        kit.dust(me.x + back[0] * .5, me.z + back[1] * .5, 1, { r: .25, size: [.5, 1.4], alpha: .4, up: .9 });
        if (random() < .4) kit.vfx.add({ look: FX2.dot, x: me.x + spread(-.3, .3), y: spread(.3, 1.5), z: me.z + spread(-.2, .2), vx: back[0] * 9, vz: back[1] * 9, size: [.09, .02], wide: 16, mode: 3, color: WARM, alpha: .8, life: .22 });
        if (random() < .32) kit.vfx.add({ look: C(6), x: me.x + back[0] * .9, y: .9, z: me.z + back[1] * .9, rot: atan2(-me.u.fz * TILT, me.u.fx), size: [1.4, 2.1], alpha: .55, life: .24 });
      } };
    },
    'corgi.bite'(k, e, a) { k.face(C(3), e.x, e.z, { h: .8, near: 1.6, size: [2.7, 1.5], life: .2, fadeOut: .5, wide: a?.face ?? 1 }); k.sparks(e.x, e.z, 6, { h: .8, speed: [3, 7], color: WARM }); },
    'corgi.e'(k, e, a) {
      const { x, z } = a;
      k.stand(C(5), x, z, { size: [2.2, 6.6], forward: -.5, life: .85, fadeOut: .7, alpha: .95 });
      for (let i = 0; i < 3; i++) k.flat(C(2), x, z, { size: [.5, e.r * (.86 + i * .08)], rot: i * 2, delay: i * .1, life: .6, alpha: .9 - i * .22, fadeOut: .75 });
      k.face(C(1), x, z, { h: 1.5, near: .4, size: [1.2, 3.4], life: .34, fadeOut: .7, alpha: .9 });
      for (let i = 0; i < 18; i++) k.vfx.add({ look: FX.twinkle, x: x + spread(-3.6, 3.6), y: spread(.2, 1), z: z + spread(-3, 3), vy: spread(1.2, 3.4), size: [spread(.2, .6), .1], color: [1, .84, .5], life: spread(.5, 1.1), delay: random() * .25 });
      k.light(x, z, 9, [2.7, 1.7, .7], .7); k.shake(.12, x, z);
    },
    'corgi.r1'(k, e, a) {
      const { x, z } = a;
      k.flat(C(2), x, z, { size: [.6, e.r * 1.04], rot: random() * TAU, life: .44, fadeOut: .65, alpha: .95 }); k.flat(C(7), x, z, { size: [e.r * .3, e.r * .92], rot: random() * TAU, life: .5, alpha: .5 });
      k.face(C(0), x + a.u.fx * 1.2, z + a.u.fz * 1.2, { h: 1.2, size: [1.4, 3.6], rot: atan2(-a.u.fz * TILT, a.u.fx), life: .26, alpha: .95 });
      k.sparks(x, z, 9, { h: .7, speed: [5, 10], up: [.5, 3], color: WARM }); k.light(x, z, 6, [2, 1.1, .4], .3); k.shake(.10, x, z);
    },
    'corgi.r2'(k, e, a) {
      const { x, z } = a;
      k.face(C(1), x, z, { h: 1.6, near: 2.4, size: [2.2, 8.4], life: .42, fadeOut: .7, color: [1.3, 1.1, .9] });
      for (let i = 0; i < 4; i++) k.flat(C(2), x, z, { size: [1, e.r * (.7 + i * .13)], rot: i * 1.7, delay: i * .05, life: .55, alpha: 1 - i * .16 });
      k.stand(C(5), x, z, { size: [3, 8], forward: -.6, life: .7, alpha: .8 }); k.flat(C(7), x, z, { size: [1.4, e.r * 1.05], life: .8, alpha: .85 });
      k.sparks(x, z, 30, { h: .8, speed: [7, 16], up: [1, 7], color: WARM, size: [.14, .02], long: 9, life: [.25, .55] }); k.dust(x, z, 14, { r: 2, size: [1, 2.8], speed: 5 }); k.light(x, z, 12, [3.6, 2, .8], .6); k.shake(.4, x, z);
    },
  },
  zones: { paper(k, q, dt) { q.next = (q.next ?? 0) - dt; if (q.next > 0) return; q.next = 9; k.vfx.add({ look: C(6), x: q.x, y: .05, z: q.z, rot: random() * TAU, size: [2, 2.1], mode: 1, alpha: .55, life: 2.9, fadeOut: .2, fadeIn: .05 }); } },
};
