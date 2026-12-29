// 服部半藏：紫黑的影子、大手裏劍、從背後冒出來的刀。
import { FX2, look, spread, TAU } from './kit.js';
import { line, slash, stay } from './parts.js';
const H = i => look('hanzo', i), SHADE = [.62, .32, 1], { cos, random, sin } = Math;
export const vanish = (k, x, z, n = 5) => { for (let i = 0; i < n; i++) k.face(H(2), x + spread(-.7, .7), z + spread(-.4, .4), { h: spread(.4, 1.7), near: 1, size: [1, 2.9], rot: random() * TAU, spin: spread(-2, 2), life: spread(.32, .58), fadeOut: .75, alpha: .85 }); k.dust(x, z, 3, { speed: 2 }); };

export const HANZO = {
  tint: SHADE,
  attack(k, a) { slash(k, H(0), a.x, a.z, a.u.fx, a.u.fz, { reach: 2.5, flip: a.swings % 2 === 1, life: .15, arc: 1, near: 1.7 }); },
  hit(k, x, z, h, crit) { k.face(H(crit ? 3 : 4), x, z, { h, near: 1.4, size: crit ? [1.7, 2.8] : [.7, 1.5], rot: crit ? spread(-.3, .3) : random() * TAU, life: crit ? .2 : .15, alpha: .95 }); },
  gone(k, a) { vanish(k, a.x, a.z, 4); },
  shots: {
    shuriken: { draw(k, s) {
      const size = 2.5 * Math.min(1, .5 + s.t * 5); stay.face(k, H(1), s.x, s.z, { h: 1, size, rot: s.t * 26, color: [1.35, 1.3, 1.4] }); stay.face(k, FX2.dot, s.x, s.z, { h: 1, size: size * 1.7, color: SHADE, alpha: .25 });
      s.trail('lick', SHADE, 1, .24, .7);
    } },
  },
  fx: {
    'hanzo.p'(k, e) { k.face(H(3), e.x, e.z, { h: 1, near: 1.8, size: [1.4, 3.1], rot: spread(-.4, .4), life: .22 }); k.sparks(e.x, e.z, 8, { speed: [5, 11], color: SHADE }); },
    'hanzo.w'(k, e) {
      vanish(k, e.x, e.z, 6); vanish(k, e.x1, e.z1, 4); k.flat(H(5), e.x, e.z, { size: [2.5, .8], spin: 9, life: .95, fadeIn: .1, fadeOut: .1, alpha: .9 });
      line(k, H(6), e.x, e.z, e.x1, e.z1, { h: 1, thick: 1.8, life: .22, alpha: .8 }); k.face(H(4), e.x1, e.z1, { h: 1.2, size: [.6, 2.4], life: .2 });
    },
    'hanzo.w2'(k, e) {
      k.stand(H(7), e.x, e.z, { size: [e.r * .9, e.r * 1.75], life: .45, fadeOut: .5, color: [1.4, 1.3, 1.5] }); k.flat(H(5), e.x, e.z, { size: [.8, e.r * 1.1], spin: 7, life: .4 }); vanish(k, e.x, e.z, 5);
      k.sparks(e.x, e.z, 16, { h: .5, speed: [4, 11], up: [1, 6], color: SHADE }); k.light(e.x, e.z, 7, [1.3, .7, 2.4], .3); k.shake(.2, e.x, e.z);
    },
    'hanzo.e'(k, e) { for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .6; vanish(k, e.x + cos(a) * 1.5, e.z + sin(a) * 1.5, 3); } k.flat(H(5), e.x, e.z, { size: [.6, 2.6], spin: 8, life: .45 }); k.sparks(e.x, e.z, 8, { color: SHADE }); },
    'hanzo.r'(k, e) {
      k.flat(H(5), e.x, e.z, { size: [e.r * 1.25, e.r], spin: 3, life: 1.3, fadeIn: .08, fadeOut: .3 }); k.flat(H(5), e.x, e.z, { y: .1, size: [e.r * .3, e.r * .66], spin: -4, life: 1.2, fadeIn: .1, fadeOut: .3, alpha: .7 });
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + .2, d = e.r * (i % 2 ? .55 : .85); k.stand(H(7), e.x + cos(a) * d, e.z + sin(a) * d, { size: [1, 2.3], delay: i * .016, life: .6, fadeOut: .5, alpha: .9 }); }
      vanish(k, e.x, e.z, 3); k.light(e.x, e.z, 10, [.9, .4, 2], 1); k.shake(.16, e.x, e.z);
    },
    'hanzo.r1'(k, e) {
      const dx = cos(e.a), dz = sin(e.a);
      k.face(H(3), e.x, e.z, { h: 1, near: 2, size: [2, 4], rot: e.a, life: .22, color: [1.6, 1.5, 1.7] }); line(k, H(6), e.x - dx * 2.6, e.z - dz * 2.6, e.x + dx * 2, e.z + dz * 2, { h: 1, near: 1.6, thick: 2.4, life: .2 });
      k.sparks(e.x, e.z, 9, { dir: [dx, dz], arc: 1, speed: [6, 14], color: SHADE }); k.light(e.x, e.z, 5, [1.4, .9, 2.4], .14); k.shake(.13, e.x, e.z);
    },
    'hanzo.r2'(k, e, a) {
      vanish(k, a.x, a.z, 5); k.flat(H(5), a.x, a.z, { size: [.8, e.r * 1.15], spin: 9, life: .42 }); k.face(H(4), a.x, a.z, { h: 1.2, near: -.6, size: [2, 5.6], life: .28, color: [1.3, 1.2, 1.5] });
      for (const s of [-1, 1]) slash(k, H(0), a.x, a.z, s, .2, { reach: e.r * 1.2, near: 2.2, life: .26, arc: 1.4 });
      k.sparks(a.x, a.z, 20, { speed: [6, 14], up: [1, 6], color: SHADE }); k.light(a.x, a.z, 8, [1.7, .9, 3], .35); k.shake(.3, a.x, a.z);
    },
  },
  zones: {},
};
