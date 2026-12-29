// 織田信長：紫火和鐵砲。每一輪都要看得到槍、火光、彈道、煙。
import { FX2, look, spread, TAU } from './kit.js';
import { drop, fade, heading, line, motes, slash, stay, unit, wisps } from './parts.js';
const N = i => look('nobunaga', i), VIOLET = [.78, .3, 1], FLASH = [1, .74, .36], { exp, random, sin } = Math;

// 一挺槍打出去：槍口火光加一條彈道
function round(k, x, z, dx, dz, r, thick, delay = 0) {
  line(k, N(6), x, z, x + dx * r, z + dz * r, { h: 1.15, near: 1.4, thick, delay, life: .2, fadeOut: .8, color: [1.6, 1.45, 1.35] });
  k.face(FX2.flare, x, z, { h: 1.15, near: 1.6, size: [thick * .8, thick * 1.9], color: FLASH, delay, life: .1, alpha: .9 });
}
export const smoke = (k, x, z, dx, dz, n = 3) => { for (let i = 0; i < n; i++) k.vfx.add({ look: FX2.smoke, x: x + dx * spread(0, 1), y: 1.1, z: z + dz * spread(0, 1) + .3, vx: dx * spread(1, 4), vy: spread(.4, 1.2), vz: dz * spread(1, 4), drag: 2.5, rot: random() * TAU, spin: spread(-1, 1), size: [.7, 2.2], color: k.ground(x, z).map(c => c * .9), alpha: .42, glow: 0, life: spread(.5, 1), fadeOut: .85 }); };
// 一排浮在半空的鐵砲。shots：第幾秒開火，開火時往後頓一下、槍口往上跳
function squad(k, x, z, dx, dz, { life, rows = [0], gap = .8, shots = [], size = 2.6, h = 1.2 } = {}) {
  const way = heading(dx, dz), flip = way.wide;
  k.play(life, (_, t) => {
    const show = Math.min(1, t * 9, (life - t) * 7);
    rows.forEach((s, i) => {
      const last = shots.reduce((n, at) => t >= at + i * .012 ? at + i * .012 : n, -9), kick = Math.exp(-(t - last) * 11), px = x - dz * s * gap - dx * kick * .42, pz = z + dx * s * gap - dz * kick * .42;
      k.prop('objects-b', 0, px, pz, { size, lift: h - size * .42 + sin(t * 5 + i * 2) * .04, face: flip, turn: way.rot + kick * .2 * flip, seen: show, glow: .25 + kick * .8, shade: .7 });
    });
  });
}

export const NOBUNAGA = {
  tint: VIOLET,
  attack(k, a) { slash(k, N(0), a.x, a.z, a.u.fx, a.u.fz, { reach: 2.7, flip: a.swings % 2 === 1, life: .2, arc: .8 }); },
  hit(k, x, z, h, crit) { k.face(N(4), x, z, { h, near: 1.4, size: crit ? [1.4, 2.7] : [.8, 1.7], rot: random() * TAU, life: .18, alpha: .95 }); },
  fx: {
    'nobu.p'(k, e, a) {
      const { dx, dz } = e, bx = a.x - dx * 1.2, bz = a.z - dz * 1.2;
      squad(k, bx, bz, dx, dz, { life: .55, rows: [-1, 0, 1], shots: [.1], size: 2.4 });
      for (const s of [-.8, 0, .8]) round(k, bx - dz * s + dx * .9, bz + dx * s + dz * .9, dx, dz, e.r, 1.05, .1 + Math.abs(s) * .03);
      smoke(k, bx + dx, bz + dz, dx, dz, 3); k.shake(.08, a.x, a.z);
    },
    'nobu.q'(k, e, a) {
      const { dx, dz, r, i, half } = e, x = e.x - dx * .7, z = e.z - dz * .7, n = half > 1.4 ? 2 : 1;
      if (i === 0) squad(k, x + dx * .5, z + dz * .5, dx, dz, { life: .8, rows: Array.from({ length: n * 2 + 1 }, (_, j) => j - n), gap: half * .75, shots: [0, .18, .36], size: 3 });
      for (let j = -n; j <= n; j++) round(k, x - dz * j * half * .75 + dx * 1.9, z + dx * j * half * .75 + dz * 1.9, dx, dz, r, 1.6, random() * .03);
      smoke(k, x + dx, z + dz, dx, dz, 4); k.sparks(x + dx * 1.6, z + dz * 1.6, 8, { dir: [dx, dz], arc: .5, speed: [9, 18], up: [0, 2], color: FLASH });
      k.light(x + dx * 1.5, z + dz * 1.5, 6, [2.2, 1.2, .8], .13); k.shake(i === 2 ? .2 : .1, a.x, a.z);
    },
    'nobu.w2'(k, e) { const [dx, dz] = unit(e.x1 - e.x, e.z1 - e.z); round(k, e.x + dx * .4, e.z + dz * .4, dx, dz, Math.hypot(e.x1 - e.x, e.z1 - e.z), .9); smoke(k, e.x, e.z, dx, dz, 1); },
    'nobu.e'(k, e, a) { a.trail = wisps([.7, .24, 1], { every: .016, left: .28, size: [1.5, .3] }); k.dust(e.x, e.z, 7, { speed: 3 }); },
    'nobu.e2'(k, e, a) {
      const { dx, dz, r } = e, { x, z } = a;
      slash(k, N(0), x, z, dx, dz, { reach: r * 1.25, near: 2.4, arc: 1.6, life: .3, color: [1.7, 1.5, 1.7] }); k.flat(N(7), x, z, { size: [1, r], rot: random() * TAU, life: .4 }); k.stand(N(5), x + dx * 1.8, z + dz * 1.8, { size: [1.8, 3.6], life: .42 });
      k.sparks(x + dx * 2, z + dz * 2, 16, { dir: [dx, dz], arc: 1.8, speed: [5, 12], color: VIOLET }); k.dust(x + dx, z + dz, 7, { speed: 3 }); k.light(x + dx * 2, z + dz * 2, 7, [1.7, .7, 2.3], .35); k.shake(.22, x, z);
    },
    // 天下布武：地上先亮家紋，一整排鐵砲在身後浮出來
    'nobu.r'(k, e, a) {
      const { dx, dz, n } = e, life = .3 * n + .35;
      k.flat(N(3), e.x, e.z, { size: [2.5, 5.6], life: life + .3, fadeIn: .15, fadeOut: .3 });
      squad(k, e.x, e.z, dx, dz, { life, rows: [-4, -3, -2, -1, 0, 1, 2, 3, 4], gap: 1.15, shots: Array.from({ length: n }, (_, i) => .06 + i * .3), size: 3 });
      for (let j = -2; j <= 2; j++) { const x = e.x - dz * j * 2.1, z = e.z + dx * j * 2.1; k.stand(N(5), x - dx * .5, z - dz * .5, { size: [1.6, 3.2], life: .5, delay: Math.abs(j) * .04, alpha: .85 }); }
      k.play(life + .2, (t, at) => { const d = drop(at); k.prop('objects', 0, a.x - .6, a.z - 1.1, { size: 5.6, lift: d.lift, squash: d.squash, seen: Math.min(d.seen, (1 - t) * 6), lean: sin(at * 4) * .03, shade: .9, glow: .3 }); }); k.light(a.x, a.z, 10, [1.8, .7, 2.4], life); k.shake(.2, a.x, a.z);
    },
    'nobu.r1'(k, e, a) {
      const { dx, dz, r } = e;
      for (let j = -4; j <= 4; j++) { const s = j * 1.15, x = e.x - dz * s + dx * 1.3, z = e.z + dx * s + dz * 1.3; round(k, x, z, dx, dz, r * spread(.86, 1), 1.35, j % 3 ? .02 + random() * .05 : 0); if (j % 2 === 0) smoke(k, x, z, dx, dz, 2); }
      for (let j = 0; j < 7; j++) { const d = spread(3, r), s = spread(-4.4, 4.4), x = e.x + dx * d - dz * s, z = e.z + dz * d + dx * s; k.face(N(4), x, z, { h: .6, size: [.7, 2], rot: random() * TAU, delay: .05 + d * .006, life: .2 }); k.dust(x, z, 1, { size: [.7, 1.8] }); }
      k.light(e.x + dx * 3, e.z + dz * 3, 11, [2.6, 1.6, 1.6], .18); k.shake(.34, a.x, a.z);
    },
  },
  shots: {},
  zones: {
    banner(k, q, dt) {
      const a = fade(q, .2, .4), d = drop(q.t), sway = sin(q.t * 3.2) * .03; // 從天上落下來，插到地上時頓一下
      stay.flat(k, N(3), q.x, q.z, { r: q.r * (.9 + .1 * a), rot: q.t * .22, alpha: a * (.34 + .34 * exp(-q.t * 1.6)) }); k.prop('objects', 0, q.x - .35, q.z, { size: 4.6, lift: d.lift, squash: d.squash, lean: sway * 1.6, seen: Math.min(d.seen, (q.life - q.t) * 3), shade: .9, glow: .2 });
      if (!q.shown && d.landed) { q.shown = 1; k.dust(q.x, q.z, 9, { speed: 3 }); k.flat(N(7), q.x, q.z, { size: [1, q.r], life: .45 }); k.shake(.16, q.x, q.z); k.light(q.x, q.z, 7, [1.6, .6, 2], .5); }
      if (random() < dt * 6) motes(k, q.x, q.z, 1, { r: q.r * .9, color: [.8, .4, 1] });
    },
  },
};
