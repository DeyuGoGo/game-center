// 趙雲：青白色的龍。每一槍都是直的，大招是一條龍。
import { FX2, look, spread, TAU } from './kit.js';
import { every, fly, line, motes, slash, unit } from './parts.js';
const Z = i => look('zhaoyun', i), JADE = [.34, 1, .84], PALE = [.75, 1.1, 1.05], { cos, random, sin } = Math;

function thrust(k, a, dx, dz, r, i, power = 1) {
  const side = (i % 3 - 1) * .26, x = a.x - dz * side, z = a.z + dx * side, h = 1.05 + (i % 2) * .28;
  line(k, Z(1), x + dx * .3, z + dz * .3, x + dx * r, z + dz * r, { h, near: 1.7, thick: 2.1 * power, color: [1.5, 1.45, 1.4], life: .17, fadeOut: .8 });
  k.face(Z(4), x + dx * r * .93, z + dz * r * .93, { h, near: 1.8, size: [.6, 1.7 * power], rot: random() * TAU, life: .15, alpha: .9 });
  k.sparks(x + dx * r * .8, z + dz * r * .8, 5, { h, dir: [dx, dz], arc: .7, speed: [7, 14], up: [0, 2.5], color: JADE });
}
export const ZHAOYUN = {
  tint: JADE,
  attack(k, a) { const dx = a.u.fx, dz = a.u.fz; line(k, Z(1), a.x + dx * .4, a.z + dz * .4, a.x + dx * 2.6, a.z + dz * 2.6, { h: 1.05 + (a.swings % 2) * .2, near: 1.6, thick: 1.4, color: PALE, life: .15 }); },
  hit(k, x, z, h, crit) { k.face(Z(4), x, z, { h, near: 1.4, size: crit ? [1.3, 2.6] : [.8, 1.6], rot: random() * TAU, life: .18, alpha: .95 }); },
  fx: {
    'zhao.q'(k, e, a) { thrust(k, a, e.dx, e.dz, e.r, e.i); if (e.i === 0) k.dust(a.x - e.dx * .5, a.z - e.dz * .5, 4, { speed: 2 }); k.light(a.x + e.dx * 2, a.z + e.dz * 2, 5, [.4, 1.3, 1.1], .16); k.shake(.05, a.x, a.z); },
    'zhao.q2'(k, e, a) {
      thrust(k, a, e.dx, e.dz, e.r, 1, 1.7);
      fly(k, Z(2), a.x + e.dx * 1.1, a.z + e.dz * 1.1, e.dx, e.dz, { h: 1.25, near: 2, size: [2.4, 4.6], speed: 13, life: .34, color: [1.5, 1.45, 1.4] });
      k.sparks(a.x + e.dx * 2, a.z + e.dz * 2, 20, { dir: [e.dx, e.dz], arc: 1.1, speed: [8, 17], color: JADE, size: [.14, .02] }); k.light(a.x + e.dx * 3, a.z + e.dz * 3, 8, [.7, 2.2, 1.8], .35); k.shake(.22, a.x, a.z);
    },
    'zhao.w'(k, e, a) {
      const [dx, dz] = unit(e.x1 - e.x, e.z1 - e.z);
      a.trail = { t: 0, every: .022, left: .32, run(kit, me) {
        fly(kit, Z(7), me.x - dx * .6, me.z - dz * .6, dx, dz, { h: 1.05, near: .5, size: [2.7, 2.1], speed: 4, life: .16, alpha: .8 });
        kit.lick(me.x + spread(-.4, .4), spread(.3, 1.5), me.z + spread(-.3, .3), { size: [1, .2], color: JADE, alpha: .6, life: spread(.2, .35) });
      } };
      k.dust(e.x, e.z, 8, { speed: 3, size: [.7, 1.8] }); k.sparks(e.x, e.z, 8, { h: .6, dir: [-dx, -dz], arc: 1.2, color: JADE });
    },
    'zhao.w2'(k, e) {
      k.flat(Z(5), e.x, e.z, { size: [.8, e.r * 1.08], rot: random() * TAU, spin: 5, life: .5, fadeOut: .5 }); k.stand(Z(6), e.x, e.z, { size: [2.6, 4.9], life: .5, fadeOut: .5, fadeIn: .06 });
      k.sparks(e.x, e.z, 16, { h: .5, speed: [4, 10], up: [2, 6], color: JADE }); k.dust(e.x, e.z, 9, { r: 1, speed: 3.4, size: [.8, 2] }); k.light(e.x, e.z, 7, [.6, 2, 1.7], .4); k.shake(.2, e.x, e.z);
    },
    'zhao.w3'(k, e, a) { k.face(Z(3), e.x, e.z, { h: (a?.size ?? 2) * .5, near: 1.6, size: [1.2, 3.6], life: .6, fadeOut: .55, alpha: .9 }); motes(k, e.x, e.z, 12, { r: 1.2, color: JADE }); },
    // 盤槍：人走到哪，圈就轉到哪
    'zhao.e'(k, e, a) {
      let t = random() * TAU;
      a.trail = { t: 0, every: .05, left: e.life, run(kit, me) {
        t += .95; const dx = cos(t), dz = sin(t);
        for (const [y, alpha] of [[.07, .5], [.5, .72]]) kit.flat(Z(5), me.x, me.z, { y, size: [e.r * .92, e.r * 1.04], rot: t, spin: 13, life: .17, alpha, fadeIn: .2, fadeOut: .5 }); // 一圈貼地，一圈浮在身前
        slash(kit, Z(0), me.x, me.z, dx, dz, { reach: e.r * 1.02, h: .95, near: dz > 0 ? 1.9 : -.6, out: .5, arc: 1.4, life: .17, color: [1.35, 1.35, 1.3] });
        if (random() < .5) kit.sparks(me.x + dx * e.r * .8, me.z + dz * e.r * .8, 3, { dir: [-dz, dx], arc: .8, speed: [5, 10], up: [0, 3], color: JADE });
        if (random() < .3) kit.dust(me.x + dx * e.r * .6, me.z + dz * e.r * .6, 1, { size: [.6, 1.5] });
      } };
      k.light(a.x, a.z, 6, [.5, 1.6, 1.3], .8);
    },
    'zhao.r'(k, e) { k.flat(Z(5), e.x, e.z, { size: [e.r * .3, e.r], spin: 2.2, life: 1.5, fadeIn: .1, fadeOut: .3, alpha: .8 }); k.light(e.x, e.z, 11, [.5, 1.7, 1.4], 1.2); k.dust(e.x, e.z, 8, { r: 2 }); },
    'zhao.r1'(k, e) {
      const [dx, dz] = unit(e.x1 - e.x, e.z1 - e.z);
      line(k, Z(7), e.x, e.z, e.x1, e.z1, { h: 1.1, near: 1.6, thick: 3, color: [1.6, 1.5, 1.45], life: .32, fadeOut: .85 }); line(k, FX2.jet, e.x, e.z, e.x1, e.z1, { h: 1, near: .8, thick: 1.4, color: [.2, .8, .7], alpha: .6, life: .45 });
      k.face(Z(4), e.x1, e.z1, { h: 1.1, near: 1.8, size: [1, 2.9], rot: e.ang, life: .2 }); k.sparks(e.x1, e.z1, 9, { dir: [dx, dz], arc: 1, speed: [6, 14], color: JADE }); k.dust(e.x, e.z, 3, { speed: 2 }); k.shake(.12, e.x, e.z);
    },
    'zhao.r2'(k, e, a) {
      const { dx, dz, r } = e, { x, z } = a;
      fly(k, Z(2), x + dx * 1.4, z + dz * 1.4, dx, dz, { h: 1.5, near: 2.4, size: [4.2, 7.6], speed: r * 1.5, life: .52, fadeOut: .4, color: [1.6, 1.5, 1.45] });
      line(k, Z(1), x, z, x + dx * r, z + dz * r, { h: 1.1, near: 1.7, thick: 4.4, life: .4, color: [1.4, 1.35, 1.3] }); k.flat(Z(5), x, z, { size: [1, 3.8], spin: 7, life: .5 }); k.stand(Z(6), x, z, { size: [3.6, 6.4], forward: -.4, life: .6, fadeOut: .5 });
      for (let i = 1; i < 6; i++) { k.dust(x + dx * i * 1.7, z + dz * i * 1.7, 3, { r: .8, speed: 3.4, size: [.9, 2.3] }); k.sparks(x + dx * i * 1.7, z + dz * i * 1.7, 6, { dir: [dx, dz], arc: 1.6, speed: [6, 15], up: [1, 7], color: JADE, size: [.14, .02] }); }
      k.light(x + dx * 4, z + dz * 4, 12, [.9, 2.8, 2.3], .6); k.shake(.5, x, z); k.view.pause?.(.05);
    },
  },
  shots: {}, zones: {},
};
