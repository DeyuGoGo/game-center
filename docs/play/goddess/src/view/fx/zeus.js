// 宙斯：金紫色的雷。劈下來的時候，地面和旁邊的人都會被照亮。
import { FX2, look, spread, TAU } from './kit.js';
import { every, fade, line, motes, stay } from './parts.js';
const Z = i => look('zeus', i), VOLT = [1, .84, .36], ARC = [.75, .5, 1], { cos, min, random, sin } = Math;
export const bolt = (k, x0, z0, x1, z1, thick, delay = 0, h = 1.1) => { line(k, Z(0), x0, z0, x1, z1, { h, near: 1.6, thick, delay, life: .22, fadeOut: .7, color: [1.7, 1.5, 1.4] }); line(k, FX2.jet, x0, z0, x1, z1, { h, near: 1.2, thick: thick * .9, delay, life: .3, color: ARC, alpha: .5 }); };
// back：連續劈的時候，雷柱排在被劈到的人後面、小一點暗一點，才不會一直蓋住牠的臉
export function strike(k, x, z, r, power = 1, { delay = 0, back = false } = {}) {
  k.stand(Z(1), x, z, { size: back ? [r * 3.1, r * 3.5] : [r * 3.6, r * 4], forward: back ? -.5 : .2, delay, life: .3, fadeOut: .7, color: back ? [1.3, 1.16, 1.1] : [1.7, 1.5, 1.4], alpha: back ? .82 : 1 }); k.flat(Z(3), x, z, { size: [r * .5, r * 1.05], rot: random() * TAU, delay, life: .4 }); k.face(Z(4), x, z, { h: .7, near: 1.8, size: [r * .6, r * 2.1], rot: random() * TAU, delay, life: .2 });
  k.flat(FX2.crack, x, z, { round: false, y: .04, size: [r * 1.8, r * 1.9], rot: random() * TAU, color: [.7, .4, 1], alpha: .6, delay, life: 1.1, fadeOut: .85 });
  k.sparks(x, z, Math.round(10 * power), { h: .3, speed: [4, 12], up: [2, 8], color: VOLT }); k.light(x, z, r * 4, [2.6 * power, 2.1 * power, 1.7 * power], .22); k.shake(.18 * power, x, z);
}
export const ZEUS = {
  tint: VOLT,
  attack(k, a) { k.face(Z(4), a.x + a.u.fx * .7, a.z + a.u.fz * .7, { h: 1.2, size: [.4, 1.3], rot: random() * TAU, life: .13, alpha: .9 }); },
  hit(k, x, z, h, crit) { k.face(Z(4), x, z, { h, near: 1.4, size: crit ? [1.4, 3.1] : [.8, 1.8], rot: random() * TAU, life: .18, alpha: .95 }); },
  shots: { bolt: { draw(k, s) { stay.face(k, Z(2), s.x, s.z, { h: 1.15, size: 1.35 + random() * .25, rot: random() * TAU, color: [1.3, 1.2, 1.15] }); stay.face(k, FX2.dot, s.x, s.z, { h: 1.15, size: 2.4, color: VOLT, alpha: .3 }); s.trail(FX2.bolt, VOLT, .9, .14, .8); } } },
  fx: {
    'zeus.q'(k, e) {
      for (let i = 1; i < e.path.length; i++) { const [x0, z0] = e.path[i - 1], [x1, z1] = e.path[i], d = (i - 1) * .05; bolt(k, x0, z0, x1, z1, i === 1 ? 2.6 : 2, d); k.face(Z(4), x1, z1, { h: 1.1, near: 1.8, size: [.8, 2.5], rot: random() * TAU, delay: d + .02, life: .2 }); k.flat(Z(3), x1, z1, { size: [.4, 1.1], delay: d + .02, life: .32, alpha: .8 }); }
      const [x, z] = e.path[1]; k.light(x, z, 7, [2.2, 1.8, 1.5], .24); k.shake(.12, x, z);
    },
    // 落雷：先在地上亮一圈、雲壓下來，再劈
    'zeus.w'(k, e) { k.flat(Z(6), e.x, e.z, { size: [e.r * 1.3, e.r * .7], spin: 5, life: e.wait + .08, fadeIn: .25, fadeOut: .1, alpha: .9 }); k.play(e.wait + .45, (_, t) => { const hit = t > e.wait ? Math.exp(-(t - e.wait) * 12) : 0; k.prop('objects-b', 3, e.x, e.z - .3, { size: 4.4 * min(1, .5 + t * 3), lift: 4.6 - min(1, t * 3) * .5 + hit * .3, squash: hit * .2, seen: min(1, t * 6, (e.wait + .45 - t) * 5), glow: .3 + hit * 2, shade: 1.6 }); }); motes(k, e.x, e.z, 8, { r: e.r, color: VOLT, up: [2, 5], life: [.2, e.wait] }); },
    'zeus.w2'(k, e) { strike(k, e.x, e.z, e.r, 1.3); k.dust(e.x, e.z, 7, { speed: 4 }); },
    'zeus.e'(k, e, a) { const { x, z } = a ?? e; for (const [tx, tz] of e.to) { bolt(k, x, z, tx, tz, 1.3); k.face(Z(4), tx, tz, { h: 1, size: [.5, 1.5], rot: random() * TAU, life: .15 }); } k.light(x, z, 5, [1.4, 1.1, .9], .14); },
    'zeus.r'(k, e) { strike(k, e.x, e.z, e.r, 1, { back: true }); },
    'zeus.r2'(k, e) {
      const { x, z, r } = e; strike(k, x, z, r, 2); k.stand(Z(1), x, z, { size: [r * 4, r * 4.4], forward: .4, delay: .07, life: .34, color: [1.9, 1.7, 1.5] }); k.flat(Z(6), x, z, { size: [1, r * 1.3], life: .5, spin: 4 });
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + random(); bolt(k, x, z, x + cos(a) * r * 1.2, z + sin(a) * r * 1.2, 2, .05 + i * .02, .4); } k.dust(x, z, 16, { r: 2, speed: 6, size: [1, 3] }); k.bits(FX2.dot, x, z, 10, { color: VOLT, size: [.2, .1], glow: 1 }); k.shake(.6, x, z); k.view.pause?.(.06);
    },
  },
  zones: {
    storm(k, q, dt) {
      const a = fade(q, .2, .3); stay.flat(k, Z(6), q.x, q.z, { r: q.r * 1.02, rot: q.t * 1.6, alpha: a * .5 }); stay.face(k, Z(2), q.x, q.z, { h: 1.15, near: 1.5, size: 3.5 + sin(q.t * 13) * .12, rot: Math.floor(q.t * 14) * 1.3, alpha: a * .5 });
      every(q, 'zap', .09, dt, () => { const t = random() * TAU, r = q.r * spread(.4, .95); bolt(k, q.x + cos(t) * r * .4, q.z + sin(t) * r * .4, q.x + cos(t + .5) * r, q.z + sin(t + .5) * r, .8, 0, spread(.3, 1.6)); });
    },
    wrath(k, q, dt) {
      const a = fade(q, .3, .4); stay.flat(k, Z(6), q.x, q.z, { r: q.r * 1.02, rot: q.t * .35, alpha: a * .85 }); stay.flat(k, Z(3), q.x, q.z, { r: q.r * .7, rot: -q.t * .5, alpha: a * .18 });
      const u = k.view.actors.map.get(q.src); if (u) stay.face(k, Z(7), u.x, u.z, { h: u.size * .62 + u.lift, near: -.5, size: 4.6 + sin(q.t * 6) * .25, alpha: a, color: [1.3, 1.2, 1.1] });
      const show = min(1, q.t * 3, (q.life - q.t) * 3);
      // 雲只繞在戰場後面半圈，前面留給人看路
      for (let i = 0; i < 7; i++) { const t = -Math.PI * (i + .5 + sin(q.t * .7 + i) * .12) / 7, lit = Math.max(0, sin(q.t * 17 + i * 2.4)) ** 6; k.prop('objects-b', 3, q.x + cos(t) * q.r * .95, q.z + sin(t) * q.r * .9, { size: 3.1 + i % 3 * .6, lift: 4.4 + sin(q.t * 2 + i) * .22, face: i % 2 ? -1 : 1, seen: show, glow: .25 + lit * 1.8, shade: 1.3 }); }
    },
  },
};
export { min };
