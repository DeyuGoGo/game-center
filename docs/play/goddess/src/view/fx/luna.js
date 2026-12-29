// 紫宮露娜：紫色的歌聲、音符、演唱會的燈。
import { FX, look, spread, TAU } from './kit.js';
import { drop, every, fade, line, motes, stay } from './parts.js';
const U = i => look('luna', i), LILAC = [.8, .66, 1], STAR = [1, .86, .6], { cos, min, random, sin } = Math;
const STAGE = [[2, -.74, -.34, 3, .05, -1], [2, .74, -.34, 3, .14, 1], [5, -.92, .2, 1.7, .24, 1], [5, .92, .2, 1.7, .31, -1]]; // 演唱會的音箱：哪一格、擺哪裡（範圍的幾倍）、多大、第幾秒落下來、朝哪邊

export const LUNA = {
  tint: LILAC,
  attack(k, a) { k.face(U(4), a.x + a.u.fx * .7, a.z + a.u.fz * .7, { h: 1.15, size: [.4, 1.2], life: .14, alpha: .9 }); },
  hit(k, x, z, h, crit) { k.face(U(4), x, z, { h, near: 1.4, size: crit ? [1.3, 2.7] : [.8, 1.7], rot: random() * TAU, life: .19, alpha: .95 }); },
  shots: { note: { draw(k, s) { stay.face(k, U(6), s.x, s.z, { h: 1.15 + sin(s.t * 12) * .1, near: 1.5, size: 1.75, rot: s.t * 7, color: [1.35, 1.25, 1.35] }); s.trail(FX.twinkle, LILAC, .5, .3, .8); } } },
  fx: {
    'luna.p'(k, e) { k.stand(U(1), e.x, e.z, { size: [.9, 1.9], forward: .4, life: .45, alpha: .85 }); },
    'luna.q'(k, e, a) {
      const { x, z } = a, { dx, dz, r } = e;
      line(k, U(0), x + dx * .5, z + dz * .5, x + dx * r, z + dz * r, { h: 1.15, near: 1.5, thick: 4.2, life: .38, fadeOut: .7, color: [1.5, 1.4, 1.5] }); line(k, U(0), x + dx * .5, z + dz * .5, x + dx * r, z + dz * r, { h: 1.5, near: 1.2, thick: 2.8, delay: .06, life: .36, alpha: .7 });
      k.face(U(4), x + dx, z + dz, { h: 1.2, near: 1.8, size: [.8, 3], life: .24 }); for (let i = 1; i < 8; i++) k.vfx.add({ look: FX.twinkle, x: x + dx * r * i / 8 + spread(-.5, .5), y: spread(.6, 1.9), z: z + dz * r * i / 8 + spread(-.5, .5), vx: dx * 3, vz: dz * 3, vy: spread(0, 1.4), size: [spread(.4, .9), .1], color: random() < .4 ? STAR : LILAC, delay: i * .02, life: spread(.3, .6) });
      k.light(x + dx * 3, z + dz * 3, 8, [1.4, 1, 2.2], .3); k.shake(.09, x, z);
    },
    // 音符從一個人飄到下一個人
    'luna.w'(k, e) {
      const life = .26, p = k.at(e.x, e.z, 1.3, 1.4), dx = e.x1 - e.x, dz = e.z1 - e.z;
      k.vfx.add({ look: U(6), x: p.x, y: p.y, z: p.z, vx: dx / life, vy: 2.1, g: 16, vz: dz / life, size: [1.8, 1.9], spin: 9, glow: .34, color: [1.4, 1.3, 1.4], life, fadeOut: .1 });
      for (let i = 0; i < 9; i++) k.vfx.add({ look: FX.twinkle, x: e.x + dx * i / 9, y: 1.2 + sin(i / 9 * 3.14) * .5, z: e.z + dz * i / 9, size: [.7, .1], color: i % 3 ? LILAC : STAR, delay: life * i / 9, life: .42 });
    },
    'luna.w2'(k, e) { k.stand(U(1), e.x, e.z, { size: [1.6, 3.5], forward: -.4, life: .62, fadeOut: .5, color: [.92, .66, 1] }); k.stand(U(1), e.x, e.z, { size: [.9, 2], forward: .4, life: .5, fadeOut: .7, alpha: .45, color: [1, .62, .92] }); k.flat(U(5), e.x, e.z, { size: [.5, 1.6], spin: 3, life: .5, color: [.8, .52, 1], alpha: .85 }); k.light(e.x, e.z, 4.5, [1.2, .9, 1.8], .35); },
    'luna.e'(k, e, a) {
      const { x, z } = a; for (let i = 0; i < 2; i++) k.flat(U(5), x, z, { size: [.8, e.r * (1.02 - i * .3)], spin: i ? -2 : 2, delay: i * .08, life: .62, fadeOut: .5 }); k.face(U(7), x, z, { h: 3.1, near: 1, size: [1, 4.6], life: .55, fadeOut: .5 });
      for (const [ox, d] of [[-1.7, .12], [1.7, .2]]) k.face(U(7), x + ox, z, { h: 2.6, near: .8, size: [.6, 2.8], delay: d, life: .45 }); motes(k, x, z, 16, { r: 3, color: LILAC, up: [2, 5] }); k.light(x, z, 9, [1.6, 1.2, 2.4], .5);
    },
    'luna.e2'(k, e) { k.stand(U(3), e.x, e.z, { size: [2, 3.6], forward: .2, life: .7, fadeOut: .5, fadeIn: .1, alpha: .9 }); },
  },
  zones: {
    concert(k, q, dt) {
      const a = fade(q, .3, .5), r = q.r, singer = k.view.actors.map.get(q.src); if (singer) singer.show = q.t; // 她站在台上時跟著拍子換動作
      stay.flat(k, U(5), q.x, q.z, { r: r * 1.04, rot: q.t * .5, alpha: a * .72, color: [.84, .52, 1.06], glow: .3 }); stay.flat(k, U(5), q.x, q.z, { y: .1, r: r * .58, rot: -q.t * .8, alpha: a * .55, color: [1, .56, .92], glow: .3 });
      for (let i = 0; i < 4; i++) { const t = q.t * .9 + i * TAU / 4, d = r * (.45 + .2 * sin(q.t * 1.7 + i * 2)); stay.stand(k, U(2), q.x + cos(t) * d, q.z + sin(t) * d * .9, { size: 7.2, wide: .62, alpha: a * .22, color: i % 2 ? [1.2, .62, .98] : [.62, .72, 1.4] }); }
      stay.stand(k, U(2), q.x, q.z, { size: 8.4, wide: .8, alpha: a * .32, forward: -.5, color: [1, .84, 1.05] });
      const beat = Math.exp(-(q.t % .5) * 9), gone = min(1, (q.life - q.t) * 3); q.down ??= new Set(); // 音箱一顆一顆從天上落下來，跟著拍子一鼓一鼓
      STAGE.forEach(([cell, px, pz, size, wait, face], i) => { const x = q.x + px * r, z = q.z + pz * r, d = drop(q.t - wait); k.prop('objects-b', cell, x, z, { size, lift: d.lift, face, squash: d.squash + (d.landed ? beat * .06 : 0), seen: min(gone, d.seen), shade: size * .3, glow: .25 + beat * .6 }); if (d.landed && !q.down.has(i)) { q.down.add(i); k.dust(x, z, 6, { r: .5, speed: 2.6 }); } });
      every(q, 'beat', .5, dt, () => { k.flat(FX.ring, q.x, q.z, { round: false, size: [1, r * 2.05], color: LILAC, alpha: .5, life: .5 }); k.light(q.x, q.z, r * 1.5, [1.1, .8, 1.7], .36); });
      every(q, 'note', .07, dt, () => { const t = random() * TAU, d = random() * r; k.vfx.add({ look: random() < .16 ? U(6) : FX.twinkle, x: q.x + cos(t) * d, y: .3, z: q.z + sin(t) * d, vy: spread(1.4, 3), size: [spread(.4, .8), .1], color: random() < .4 ? STAR : LILAC, life: spread(.6, 1.1), fadeIn: .15 }); });
      every(q, 'rocket', .42, dt, () => k.face(U(7), q.x + spread(-r, r) * .8, q.z - r * .3, { h: spread(3.4, 5.4), near: .4, size: [.8, spread(2.6, 4.4)], life: .6, fadeOut: .5 }));
    },
  },
};
