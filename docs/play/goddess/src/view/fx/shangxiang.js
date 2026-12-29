// 孫尚香：火箭、鳳凰、從天上落下來的火箭雨。
import { FX2, MODE, look, spread, TAU, TILT } from './kit.js';
import { every, fade, heading, slash, stay } from './parts.js';
const S = i => look('shangxiang', i), FIRE = [1, .5, .16], PETAL = [1, .5, .62], { atan2, exp, min, random, sqrt, cos, sin } = Math;
const aim = s => atan2(-s.dz * TILT, s.dx);
const blazing = u => !!u?.buffs?.some(b => b.id === 'barrage'), hot = (k, s) => s.hot ??= blazing(k.view.sim?.byId[s.src]);
// 連弩那幾秒：腳下的火輪一直轉，鳳凰停在肩後搧翅膀；時間到（或倒下）一起淡掉
function wheel(k, a) {
  let g = 0;
  k.play((a.u.job ? 10 : 7) + .5, (_, t, dt) => {
    g += ((blazing(a.u) && !a.dead ? 1 : 0) - g) * (1 - exp(-dt * 7)); if (g < .02) return; const face = a.face ?? 1, flap = sin(t * 8.4);
    stay.flat(k, S(7), a.x, a.z, { r: 2, rot: t * 1.7, color: [1.3, 1.1, 1], alpha: .85 * g }); stay.flat(k, S(5), a.x, a.z, { r: 2.6 + sin(t * 6) * .08, rot: -t * 1.1, alpha: .6 * g });
    stay.face(k, S(1), a.x - face * .85, a.z - .3, { h: 2.7 + (a.lift ?? 0) + flap * .12, near: -.5, size: 4.1 * (1 + flap * .045), wide: face * (1 - flap * .05), color: [1.4, 1.22, 1.1], alpha: .78 * g });
  });
}

export const SHANGXIANG = {
  tint: FIRE,
  attack(k, a) {
    const { fx, fz } = a.u; if (blazing(a.u)) { k.face(S(6), a.x + fx * 1.05, a.z + fz * 1.05, { h: 1.15, near: 1.5, size: [1.5, 2.7], rot: k.aim(fx, fz), color: [1.4, 1.2, 1.1], life: .17, fadeOut: .7 }); k.sparks(a.x + fx, a.z + fz, 5, { dir: [fx, fz], arc: 1, speed: [8, 15], color: FIRE }); k.light(a.x + fx, a.z + fz, 5, [1.6, .75, .3], .14); return; }
    k.face(S(4), a.x + a.u.fx * .8, a.z + a.u.fz * .8, { h: 1.15, size: [.5, 1.2], rot: random() * TAU, life: .12, alpha: .9 });
  },
  hit(k, x, z, h, crit) { k.face(S(crit ? 3 : 4), x, z, { h, near: 1.4, size: crit ? [1.2, 2.5] : [.8, 1.6], rot: random() * TAU, life: crit ? .22 : .16, alpha: .95 }); },
  shots: {
    arrow: { draw(k, s) { const h = hot(k, s); stay.face(k, S(0), s.x, s.z, { h: 1.1, size: h ? 3.2 : 2.1, rot: aim(s), color: [1.35, 1.2, 1.1] }); if (h) s.trail('lick', [1, .42, .12], 1, .28, .85); else s.trail(FX2.dot, FIRE, .42, .18); } },
    arrow2: { draw(k, s) { const h = hot(k, s); stay.face(k, S(0), s.x, s.z, { h: 1.05, size: h ? 2.5 : 1.55, rot: aim(s), color: [1.25, 1.1, 1] }); if (h) s.trail('lick', [1, .38, .10], .75, .24, .8); else s.trail(FX2.dot, FIRE, .3, .14, .6); } },
    pierce: { draw(k, s) {
      const grow = min(1, .4 + s.t * 5); stay.face(k, S(1), s.x, s.z, { h: 1.2, near: 1.6, size: 3.7 * grow, ...heading(s.dx, s.dz), color: [1.45, 1.3, 1.15] }); stay.face(k, FX2.dot, s.x, s.z, { h: 1.1, size: 3.8 * grow, color: FIRE, alpha: .3 });
      s.trail('lick', [1, .40, .11], 1.5, .34, .85);
    } },
  },
  fx: {
    'shang.q'(k, e, a) { k.dust(e.x, e.z, 7, { speed: 3 }); a.trail = { t: 0, every: .03, left: .32, run(kit, me) { kit.lick(me.x + spread(-.4, .4), me.lift + spread(.5, 1.4), me.z, { size: [.8, .3], color: random() < .5 ? PETAL : FIRE, life: spread(.3, .6), vy: spread(-.2, .6) }); } }; },
    'shang.q2'(k, e, a) {
      const { x, z } = a; slash(k, S(6), x, z, e.dx, e.dz, { reach: 2.7, life: .24, arc: .5, color: [1.4, 1.2, 1.1] }); k.face(S(3), x + e.dx, z + e.dz, { h: 1.15, size: [.7, 2], life: .16 }); k.dust(x, z, 5, { speed: 2.4 });
      k.sparks(x + e.dx, z + e.dz, 10, { dir: [e.dx, e.dz], arc: .8, speed: [7, 14], color: FIRE }); k.light(x + e.dx, z + e.dz, 6, [2, .9, .35], .22); k.shake(.12, x, z);
    },
    'shang.e'(k, e, a) {
      const { x, z } = a; slash(k, S(6), x, z, e.dx, e.dz, { reach: 4.2, near: 2, life: .28, arc: .3, color: [1.5, 1.3, 1.15] }); k.sparks(x + e.dx, z + e.dz, 18, { dir: [e.dx, e.dz], arc: 1.5, speed: [8, 17], color: FIRE }); k.dust(x + e.dx, z + e.dz, 6, { speed: 3.4 });
      k.light(x + e.dx * 2, z + e.dz * 2, 7, [2.2, 1, .4], .25); k.shake(.14, x, z);
    },
    'shang.r'(k, e, a) {
      const { x, z } = a; k.flat(S(7), x, z, { size: [1, 4], spin: 1.7, life: .7, fadeOut: .6 }); k.stand(S(5), x, z, { size: [2, 3.4], life: .5, alpha: .7 });
      const p = k.at(x, z, 1.6, 1.4); k.vfx.add({ look: S(1), x: p.x, y: p.y, z: p.z, vy: 3.2, size: [2.6, 6], wide: a.face, glow: .34, color: [1.6, 1.4, 1.2], life: .75, fadeOut: .5, fadeIn: .1 });
      k.sparks(x, z, 20, { h: .5, speed: [2, 7], up: [4, 10], color: FIRE, life: [.3, .7] }); k.light(x, z, 8, [2.4, 1.1, .4], .7); k.shake(.18, x, z);
      if (a.u.buffs) wheel(k, a);
      a.trail = { t: 0, every: .07, left: a.u.job ? 10 : 7, run(kit, me) { kit.lick(me.x + spread(-.7, .7), .2, me.z + spread(-.4, .4), { vy: spread(1, 2.2), size: [.8, .15], life: spread(.3, .6) }); } };
    },
  },
  zones: {
    // 火箭雨：一波一波斜斜落下，插到地上才炸開
    arrowrain(k, q, dt) {
      const a = fade(q, .2, .35), r = q.r; stay.flat(k, S(5), q.x, q.z, { r: r * 1.02, rot: q.t * .4, alpha: a * .8 }); stay.flat(k, S(7), q.x, q.z, { r: r * .6, rot: -q.t * .3, alpha: a * .4 });
      if (q.life - q.t < .4) return;
      every(q, 'fall', .045, dt, () => {
        const t = random() * TAU, d = sqrt(random()) * r * .92, x = q.x + cos(t) * d, z = q.z + sin(t) * d, life = .24;
        k.vfx.add({ look: S(0), x: x - 26 * .42 * life, y: 26 * life + .3, z, vx: 26 * .42, vy: -26, size: [2.3, 2.3], rot: -1.17, color: [1.4, 1.2, 1.1], glow: .34, mode: MODE.face, life, fadeOut: .05, fadeIn: .1 });
        k.face(S(3), x, z, { h: .5, size: [.6, 1.9], rot: random() * TAU, delay: life, life: .2 }); k.flat(FX2.crack, x, z, { round: false, y: .04, size: [1.2, 1.3], rot: random() * TAU, color: [1, .3, .08], alpha: .5, delay: life, life: .7 });
      });
      every(q, 'sweep', .16, dt, () => { const x = q.x + spread(-r, r) * .5, z = q.z + spread(-r, r) * .5; k.face(S(2), x, z, { h: 3.4, near: 2, size: [4, 4.4], life: .16, alpha: .5, fadeIn: .3 }); k.light(q.x, q.z, r * 1.6, [1.4, .6, .22], .2); k.shake(.05, q.x, q.z); });
    },
  },
};
