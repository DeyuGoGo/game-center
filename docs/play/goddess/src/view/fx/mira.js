// 米菈：桃紅色的牌、金幣，和一口會敲三下的大金鐘。
import { FX2, look, spread, TAU, TILT } from './kit.js';
import { fade, few, fly, heading, line, motes, stay, unit } from './parts.js';
const M = i => look('mira', i), PINK = [1, .34, .66], GOLD = [1, .78, .34], { atan2, cos, exp, max, min, PI, random, sin } = Math;
const burst = (k, x, z, h, size) => { k.face(M(1), x, z, { h, near: 1.5, size: [size * .4, size], rot: random() * TAU, life: .32, fadeOut: .6 }); k.face(M(4), x, z, { h, near: 1.6, size: [size * .4, size * .9], rot: random() * TAU, life: .2 }); };

// 立起來的牌：像翻牌一樣打開，亮一下，再翻成一條邊不見。不能用淡掉的，淡到一半會變成一個灰框
const OPEN = .26, SHUT = .56, CARD = [.94, .76, .84], EDGE = .12; // EDGE：窄到這樣就不畫了，不然會是一條細線
const flip = (k, x, z, size, life) => k.play(life, p => { const wide = p < OPEN ? sin(p / OPEN * PI / 2) : p < SHUT ? 1 : cos((p - SHUT) / (1 - SHUT) * PI / 2); if (wide > EDGE) stay.stand(k, M(7), x, z, { size: size * (.55 + .45 * min(1, p / OPEN)), forward: .3, wide, color: CARD, glow: .08 }); });

export const MIRA = {
  tint: PINK,
  attack(k, a) { k.face(M(4), a.x + a.u.fx * .8, a.z + a.u.fz * .8, { h: 1.1, size: [.4, 1.1], rot: random() * TAU, life: .13, alpha: .9 }); },
  hit(k, x, z, h, crit) { k.face(M(crit ? 3 : 4), x, z, { h, near: 1.4, size: crit ? [1.3, 3] : [.7, 1.6], rot: random() * TAU, life: crit ? .32 : .17, alpha: .95 }); },
  shots: { card: { draw(k, s) { stay.face(k, M(0), s.x, s.z, { h: 1.1, near: 1.5, size: 2.1, rot: atan2(-s.dz * TILT, s.dx) + PI, color: [1.08, .94, 1], glow: .2 }); s.trail(FX2.dot, PINK, .6, .24, .8); } } },
  fx: {
    'mira.p'(k, e, a) { k.face(M(3), e.x, e.z, { h: (a?.size ?? 2) + .2, near: 1.4, size: [.6, 1.9], life: .42 }); },
    'mira.q'(k, e, a) {
      const { x, z } = a; k.face(M(1), x + e.dx * 1.1, z + e.dz * 1.1, { h: 1.15, near: 1.7, size: [1.2, 3], ...heading(e.dx, e.dz), life: .26, color: [.98, .74, .86], glow: .16 });
      k.sparks(x + e.dx, z + e.dz, 12, { dir: [e.dx, e.dz], arc: 1.1, speed: [6, 13], color: PINK }); k.light(x + e.dx, z + e.dz, 5, [1.8, .6, 1.2], .2); k.shake(.08, x, z);
    },
    'mira.w'(k, e) { k.flat(M(6), e.x, e.z, { size: [.8, 2.9], spin: 2, life: .6, fadeOut: .5 }); motes(k, e.x, e.z, 8, { r: 2, color: PINK }); },
    'mira.w2'(k, e) {
      const { x, z } = e, full = few(k, 'trap', 2, .25); flip(k, x, z, 2.3, .5); k.sparks(x, z, 7, { h: .5, speed: [4, 10], up: [2, 7], color: PINK }); if (!full) return; // 一連串炸開時，後面的只翻牌
      burst(k, x, z, .9, 3.2); k.flat(M(6), x, z, { size: [.8, e.r * 1.05], rot: random() * TAU, life: .4 });
      k.light(x, z, 6, [1.4, .5, 1], .24); k.shake(.18, x, z);
    },
    'mira.e'(k, e) {
      for (const [x, z] of [[e.x, e.z], [e.x1, e.z1]]) { burst(k, x, z, 1.1, 4.6); k.flat(M(6), x, z, { size: [.7, e.r * 1.02], rot: random() * TAU, spin: 3, life: .45 }); k.sparks(x, z, 12, { speed: [4, 11], up: [1, 6], color: PINK }); k.light(x, z, 6, [2, .7, 1.4], .3); }
      const [dx, dz] = unit(e.x1 - e.x, e.z1 - e.z); line(k, FX2.jet, e.x, e.z, e.x1, e.z1, { h: 1.1, thick: 1.8, color: PINK, alpha: .7, life: .3 });
      for (let i = 1; i < 6; i++) fly(k, M(0), e.x + (e.x1 - e.x) * i / 6, e.z + (e.z1 - e.z) * i / 6, -dx, -dz, { h: spread(.6, 1.7), size: [1.1, .8], speed: 2, life: .3 + i * .03 }); k.shake(.12, e.x1, e.z1);
    },
    // 每敲一下：一圈聲波往外推，第三下灑金幣
    'mira.r'(k, e) {
      const { x, z, r, n } = e, last = n === 3;
      k.flat(M(6), x, z, { size: [1.4, r * 1.04], rot: random() * TAU, life: .55, fadeOut: .5, color: [1.3, 1.15, 1.2] }); for (let i = 0; i < 2; i++) k.flat(FX2.crown, x, z, { round: false, size: [2, r * 2.1], color: GOLD, delay: i * .07, life: .42, alpha: .7 });
      k.face(M(4), x, z, { h: 1.2, near: 2.6, size: [3, last ? 9 : 6], life: .26, color: [1.4, 1.2, 1.2] }); k.sparks(x, z, last ? 34 : 16, { h: .6, speed: [6, 15], up: [1, 7], color: GOLD, size: [.14, .02] }); k.dust(x, z, 10, { r: 2, speed: 5, size: [1, 2.4] });
      if (last) for (let i = 0; i < 9; i++) k.face(M(3), x + spread(-r, r) * .7, z + spread(-r, r) * .6, { h: spread(.6, 2.6), size: [1, 3], delay: random() * .16, life: .42 });
      k.light(x, z, 11, last ? [4, 2.6, 1.6] : [2.4, 1.5, 1.1], .4); k.shake(last ? .52 : .3, x, z); if (last) k.view.pause?.(.045);
    },
  },
  zones: {
    trapcard(k, q) { const a = fade(q, .3, .1), glow = .8 + sin(q.t * 3 + q.id) * .2; stay.flat(k, M(7), q.x, q.z, { round: false, r: .92, rot: (q.id % 5 - 2) * .3, alpha: a * .92, color: [glow, glow, glow] }); },
    // 大金鐘：從天上掉下來，敲的時候左右晃
    bell(k, q, dt) {
      const drop = min(1, q.t / .42), y = 1.7 + (1 - drop * drop) * 9, since = (q.t - .45) % .8, ring = q.t > .45 ? sin(since * 17) * exp(-since * 3.4) * .34 : 0, a = min(1, q.t * 8) * min(1, (q.life - q.t) * 5);
      if (q.t > .4 && !q.down) { q.down = 1; k.dust(q.x, q.z, 16, { r: 1.6, speed: 6, size: [1, 2.8] }); k.shake(.36, q.x, q.z); }
      stay.flat(k, M(6), q.x, q.z, { r: q.r * .9 * min(1, .4 + q.t * 2), rot: q.t * .8, alpha: a * .7 });
      k.prop('objects', 1, q.x, q.z, { size: 6.4, lift: y - .9, turn: ring * .5, squash: q.t > .45 ? max(0, .12 - since) * 1.2 : 0, seen: a * k.behind(q, q.x, q.z, 2.1, 3.8, q.down ? dt : 0), shade: 2, glow: ring ? .5 : .15 });
      if (ring) stay.face(k, FX2.dot, q.x, q.z, { h: 2.6, near: -.4, size: 9, color: GOLD, alpha: a * .3 });
    },
  },
};
