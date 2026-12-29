// 刀霸翎：獅子的吼聲、盾、王座。又大又重，全部是金紅色。
import { FX2, look, TAU } from './kit.js';
import { drop, every, fade, fly, heading, motes, stay, unit } from './parts.js';
const R = i => look('renbaling', i), SUN = [1, .66, .24], { min, random, sin } = Math;

export const RENBALING = {
  tint: SUN,
  attack(k, a) { const dx = a.u.fx, dz = a.u.fz; k.face(FX2.claws, a.x + dx * 1.2, a.z + dz * 1.2, { h: 1.1, near: 1.7, size: [1.5, 2.4], ...heading(dx, dz), color: [1, .72, .34], life: .2, fadeOut: .6 }); },
  hit(k, x, z, h, crit) { k.face(R(4), x, z, { h, near: 1.4, size: crit ? [1.4, 2.8] : [.9, 1.9], rot: random() * TAU, life: .19, alpha: .95 }); },
  fx: {
    'ren.p'(k, e, a) { k.face(R(6), a.x, a.z, { h: a.size * .7, near: .6, size: [2, 4.6], life: .5, fadeOut: .5 }); k.flat(R(5), a.x, a.z, { size: [.8, e.r * 1.05], spin: 2, life: .5 }); k.dust(a.x, a.z, 10, { speed: 4.4 }); k.light(a.x, a.z, 6, [2.4, 1.4, .5], .4); k.shake(.2, a.x, a.z); },
    'ren.q'(k, e, a) {
      const { dx, dz, r } = e, { x, z } = a;
      fly(k, R(0), x + dx * 1.1, z + dz * 1.1, dx, dz, { h: 1.35, near: 1.9, size: [2.4, r * 1.05], speed: r * 1.25, life: .42, fadeOut: .55, color: [1.45, 1.3, 1.15] });
      for (let i = 0; i < 3; i++) k.vfx.add({ look: FX2.crown, x: x + dx, y: .5, z: z + dz, vx: dx * r * 2, vz: dz * r * 2, mode: 1, size: [1.4, r * .95], color: SUN, alpha: .5, delay: i * .07, life: .36 });
      k.sparks(x + dx, z + dz, 18, { dir: [dx, dz], arc: 1.4, speed: [6, 14], color: SUN }); k.dust(x + dx * 1.6, z + dz * 1.6, 9, { speed: 4, size: [.8, 2.2] }); k.light(x + dx * 2, z + dz * 2, 7, [2.4, 1.3, .45], .32); k.shake(.24, x, z);
    },
    'ren.w'(k, e, a) { const { x, z } = a; k.flat(R(5), x, z, { size: [1, e.r * 1.04], spin: 1.6, life: .7, fadeOut: .5 }); k.stand(R(2), x, z, { size: [3, e.r * 1.5], life: .5, fadeOut: .6, alpha: .7 }); motes(k, x, z, 16, { r: 3.6, color: SUN }); k.light(x, z, 9, [2.4, 1.6, .6], .5); k.shake(.12, x, z); },
    'ren.w2'(k, e, a) {
      if (!a) return; k.face(R(4), e.x, e.z, { h: 1.1, near: 1.2, size: [1.6, 3.4], life: .35, alpha: .8 });
      k.play(.75, t => { const pop = 1 + .5 * Math.max(0, 1 - t * 6); k.prop('objects-b', 1, a.x, a.z, { size: 1.7 * pop, lift: a.size * .96 + t * .35, seen: min(1, (1 - t) * 2.6), glow: .4 }); });
    },
    'ren.e'(k, e, a) {
      const [dx, dz] = unit(e.x1 - e.x, e.z1 - e.z);
      a.trail = { t: 0, every: .016, left: .48, run(kit, me) {
        kit.face(R(4), me.x + dx * 1.4, me.z + dz * 1.4, { h: 1.1, near: 1.2, size: [2.2, 3], rot: random() * TAU, life: .07, fadeOut: .5, alpha: .5 });
        kit.dust(me.x, me.z, 1, { r: .7, size: [.8, 2], alpha: .45, speed: 1.4, up: 1 }); if (random() < .5) kit.sparks(me.x + dx, me.z + dz, 2, { h: .8, dir: [-dx, -dz], arc: 1.6, color: SUN });
        if (random() < .3) kit.flat(FX2.crack, me.x, me.z, { round: false, y: .04, size: [1.5, 1.6], rot: random() * TAU, color: [1, .5, .15], alpha: .5, life: .6 });
      } };
      k.play(.5, t => k.prop('objects-b', 1, a.x + dx * 1.15, a.z + dz * 1.15 + .3, { size: 3, lift: .1, face: dx < 0 ? -1 : 1, turn: Math.sin(t * 40) * .05, glow: .35 }));
      k.dust(e.x, e.z, 9, { speed: 3.6, size: [.8, 2] }); k.shake(.14, e.x, e.z);
    },
    'ren.e2'(k, e) {
      const { x, z, r } = e; k.flat(R(3), x, z, { y: .05, size: [r * .8, r * 1.15], life: 1.2, fadeOut: .7 }); k.face(R(4), x, z, { h: 1.1, near: 2, size: [1.6, r * 2], rot: random() * TAU, life: .26, color: [1.4, 1.3, 1.2] }); k.face(R(1), x, z, { h: 1.2, near: 1.6, size: [2.4, 4.4], life: .3, alpha: .8 });
      k.sparks(x, z, 20, { h: .6, speed: [5, 13], up: [1, 7], color: SUN }); k.dust(x, z, 11, { r: 1, speed: 4.6, size: [.9, 2.4] }); k.light(x, z, 7, [2.8, 1.6, .55], .35); k.shake(.32, x, z);
    },
    'ren.r'(k, e, a) { k.flat(R(3), a.x, a.z, { y: .05, size: [2, 4], life: 1.4, fadeOut: .7 }); k.dust(a.x, a.z, 18, { r: 1.6, speed: 5, size: [1, 2.8] }); k.sparks(a.x, a.z, 20, { h: .3, speed: [3, 10], up: [3, 9], color: SUN }); k.light(a.x, a.z, 11, [3, 1.8, .6], .8); k.shake(.42, a.x, a.z); },
    'ren.r2'(k, e) {
      const { x, z, r } = e; k.face(R(6), x, z, { h: 2, near: 1.6, size: [3.4, 9], life: .55, fadeOut: .5, color: [1.4, 1.25, 1.1] }); k.flat(R(3), x, z, { y: .05, size: [r * .7, r * 1.05], life: 1.5, fadeOut: .7 }); k.flat(R(5), x, z, { size: [1.4, r * 1.12], spin: 3, life: .5 });
      k.sparks(x, z, 34, { h: .5, speed: [7, 16], up: [1, 8], color: SUN, size: [.15, .02] }); k.dust(x, z, 18, { r: 2.4, speed: 6, size: [1, 3] }); k.light(x, z, 13, [4, 2.3, .8], .55); k.shake(.55, x, z); k.view.pause?.(.05);
    },
  },
  shots: {},
  zones: {
    throne(k, q, dt) {
      const a = fade(q, .22, .35), down = drop(q.t, { time: .2, high: 8 }); stay.flat(k, R(5), q.x, q.z, { r: q.r * 1.02, rot: q.t * .25, alpha: a * .62 }); stay.stand(k, R(2), q.x, q.z, { size: q.r * 1.9, alpha: a * (.2 + sin(q.t * 3) * .04), forward: .5 });
      k.prop('objects', 2, q.x, q.z - .7, { size: 5.8, lift: down.lift, squash: down.squash, seen: min(down.seen, (q.life - q.t) / .3) * k.behind(q, q.x, q.z - .7, 1.8, 3.4, down.landed ? dt : 0), shade: 1.9, glow: .25 }); if (!q.shown && down.landed) { q.shown = 1; q.edge = .3; k.dust(q.x, q.z - .4, 12, { r: 1.4, speed: 4, size: [.8, 2.2] }); k.shake(.18, q.x, q.z); }
      every(q, 'edge', .1, dt, () => motes(k, q.x, q.z, 1, { r: q.r, color: SUN, up: [1.4, 3] }));
    },
  },
};
