// 呂布的招式：赤紅的刀光、火馬、砸裂的地面。
import { FX, FX2, look, spread, TAU } from './kit.js';
const L = i => look('lubu', i), HOT = [1, .42, .14], { random } = Math;

// 掃一圈的刀光：直立一片跟著手，地上再一圈跟著範圍
function sweep(k, x, z, dx, dz, r, flip, power = 1) {
  const rot = k.turn(dx, dz) + (flip ? 1 : -1) * .5, spin = (flip ? -1 : 1) * 2.4;
  k.face(L(0), x + dx * r * .34, z + dz * r * .34, { h: 1.05, near: 2.6, size: [r * 1.35, r * 1.75], rot: k.aim(dx, dz) + (flip ? 1 : -1), spin: (flip ? -1 : 1) * 6.4, color: [1.7 * power, 1.4 * power, 1.25 * power], life: .3, fadeOut: .62 });
  k.flat(L(1), x, z, { y: .12, size: [r * .92, r * 1.06], rot, spin, color: [1.25, 1.1, 1], alpha: .95, life: .34, fadeOut: .75 });
  k.sparks(x + dx * r * .75, z + dz * r * .75, 16, { dir: [dx + dz * .7 * (flip ? 1 : -1), dz - dx * .7 * (flip ? 1 : -1)], arc: 1.7, speed: [6, 13], up: [.5, 4.5], color: [1, .55, .22], size: [.12, .02], long: 9 });
  k.dust(x + dx * r * .6, z + dz * r * .6, 5, { r: 1, speed: 2.4 });
  k.light(x + dx * 1.6, z + dz * 1.6, 6, [1.5, .55, .22], .26);
  k.shake(.17 * power, x, z);
}

export const LUBU = {
  tint: HOT,
  // 普攻：一道短刀光
  attack(k, a) {
    const { x, z } = a, dx = a.u.fx, dz = a.u.fz, flip = a.swings % 2;
    k.face(L(0), x + dx * .95, z + dz * .95, { h: 1.15, near: 1.4, size: [2.3, 2.7], rot: k.aim(dx, dz) + (flip ? .35 : -.35), spin: flip ? -3 : 3, color: [1.15, .95, .85], alpha: .9, life: .2, fadeOut: .7, wipe: flip ? -1 : 1 });
  },
  hit(k, x, z, h, crit) {
    k.face(L(4), x, z, { h, near: 1.3, size: crit ? [1.6, 2.7] : [1.1, 1.75], rot: random() * TAU, color: [1.2, 1, .95], alpha: .95, life: crit ? .24 : .18, fadeOut: .7 });
  },
  fx: {
    'lubu.q'(k, e, a) { sweep(k, a.x, a.z, e.dx, e.dz, e.r, false); },
    'lubu.q2'(k, e, a) { sweep(k, a.x, a.z, e.dx, e.dz, e.r, true, .85); },
    'lubu.cleave'(k, e, a) { k.flat(L(1), a.x, a.z, { y: .12, size: [2.4, 2.9], rot: random() * TAU, spin: 5, alpha: .8, life: .24 }); },
    // 騎赤兔衝出去：火馬跟著人跑，後面拖火和土
    'lubu.w'(k, e, a) {
      a.trail = { t: 0, every: .018, left: .44, run(kit, me) {
        kit.dust(me.x, me.z, 1, { r: .5, size: [.6, 1.6], alpha: .42, speed: 1.2, up: 1.1 });
        kit.lick(me.x + spread(-.5, .5), .4 + random() * 1.1, me.z + spread(-.4, .4), { vy: spread(.6, 1.8), size: [1.1, .3], color: [1, .36 + random() * .25, .10], life: spread(.22, .42) });
        kit.flat(FX2.crack, me.x, me.z, { round: false, y: .04, size: [1.5, 1.6], rot: random() * TAU, color: [1, .3, .08], alpha: .5, life: .7, fadeOut: .85 });
      } };
      if (!a.u.job) a.mount = { t: 0, life: .46, look: L(2), color: [1.7, 1.25, 1.05], glow: [1, .3, .1] };
      const [dx, dz] = unit(e.x1 - e.x, e.z1 - e.z);
      k.face(L(4), e.x, e.z, { h: .5, near: .6, size: [1.6, 3.2], life: .26, alpha: .9 });
      k.dust(e.x, e.z, 8, { r: .6, size: [.8, 2], speed: 3, up: 1 }); k.shake(.14, e.x, e.z); k.light(e.x, e.z, 5, [2.2, .8, .3], .3);
      k.sparks(e.x, e.z, 10, { dir: [-dx, -dz], arc: 1.2, h: .4, speed: [3, 8], up: [1, 4], color: [1, .6, .3] });
    },
    'lubu.w2'(k, e) { k.flat(L(6), e.x, e.z, { size: [1, 2.7], life: .32, alpha: .95 }); k.sparks(e.x, e.z, 14, { h: .4, speed: [4, 9], up: [1, 5], color: [1, .55, .25] }); k.dust(e.x, e.z, 8, { r: .8, size: [.8, 1.9], speed: 3 }); k.shake(.16, e.x, e.z); },
    'lubu.e'(k, e, a) {
      for (let i = 0; i < 3; i++) k.flat(L(6), a.x, a.z, { size: [.5, e.r * (.72 + i * .16)], delay: i * .07, rot: i * 1.1, life: .42, alpha: .95 - i * .2, fadeOut: .7 });
      k.stand(L(5), a.x, a.z, { size: [2.6, 4.3], forward: -.35, life: .5, fadeOut: .65, alpha: .95 });
      k.sparks(a.x, a.z, 18, { h: .3, speed: [2, 7], up: [3, 8], color: [1, .6, .25], life: [.3, .6] }); k.dust(a.x, a.z, 9, { r: 1.2, size: [.9, 2.2], speed: 3.4 }); k.light(a.x, a.z, 7, [1.7, .7, .3], .4); k.shake(.26, a.x, a.z);
    },
    // 大招：跳起來時地上先出現落點，砸下去地面裂開、火柱衝上來
    'lubu.r'(k, e, a) {
      k.dust(e.x0, e.z0, 10, { r: .7, size: [.8, 2], speed: 3, up: 1.2 }); k.sparks(e.x0, e.z0, 12, { h: .2, speed: [2, 5], up: [4, 9], color: [1, .6, .25] });
      a.trail = { t: 0, every: .014, left: .5, run(kit, me) { kit.lick(me.x + spread(-.3, .3), me.lift + 1 + spread(-.5, .5), me.z, { size: [1.4, .25], color: [1, .36, .10], life: spread(.2, .36), fadeOut: .8 }); } };
      k.flat(L(6), e.x, e.z, { size: [e.r * 1.15, e.r * .35], rot: random() * TAU, life: .5, alpha: .55, fadeIn: .3, fadeOut: .25 });
    },
    'lubu.r2'(k, e) {
      const { x, z, r } = e;
      k.flat(L(3), x, z, { y: .05, size: [r * .7, r * 1.02], life: 1.9, fadeOut: .55, color: [1.5, 1.15, 1] });
      k.flat(L(6), x, z, { size: [r * .3, r * 1.18], life: .42, color: [1.4, 1.2, 1.1] }); k.flat(L(1), x, z, { y: .16, size: [r * .5, r * 1.02], rot: 1, spin: 6, life: .38 });
      k.stand(L(5), x, z, { size: [r * .9, r * 1.95], forward: -.6, life: .7, fadeOut: .5, glow: .15, color: [1.7, 1.3, 1.1] });
      for (const [ox, oz, s, d] of [[-1.9, .5, .55, .05], [1.9, .3, .58, .09], [.4, 1.7, .42, .13], [-.7, -1.5, .5, .11]]) k.stand(L(5), x + ox * r * .4, z + oz * r * .4, { size: [r * s * .6, r * s * 1.35], delay: d, life: .46, fadeOut: .6 });
      k.face(L(4), x, z, { h: .9, near: 2, size: [3, 6.4], rot: random() * TAU, life: .24, color: [1.5, 1.35, 1.2] });
      k.sparks(x, z, 36, { h: .4, speed: [5, 15], up: [3, 10], color: [1, .62, .26], size: [.15, .02], long: 9, life: [.3, .7] });
      k.bits(FX.shard, x, z, 16, { color: [.34, .22, .18], size: [.55, .4], speed: [2, 7], up: [4, 9] }); k.dust(x, z, 14, { r: r * .8, size: [1, 2.6], speed: 4.5, up: 1.2, alpha: .4, life: [.6, 1.2] });
      k.light(x, z, 11, [2.3, .9, .35], .6); k.shake(.62, x, z); k.view.pause?.(.055);
    },
    'lubu.r3'(k, e) { k.flat(L(6), e.x, e.z, { size: [e.r * .5, e.r * 1.25], life: .5 }); k.flat(L(3), e.x, e.z, { y: .06, size: [e.r * .9, e.r * 1.2], life: 1.2, alpha: .8 }); k.dust(e.x, e.z, 14, { r: e.r * .7, size: [1, 2.6], speed: 4 }); k.shake(.3, e.x, e.z); },
  },
  zones: {
    // 燒過的地面：一小叢一小叢的火竄起來，底下一片紅光
    embers(k, q, dt) {
      q.next = (q.next ?? 0) - dt; if (q.next > 0) return; q.next = spread(.16, .26);
      const x = q.x + spread(-.6, .6), z = q.z + spread(-.4, .4), tall = spread(1.5, 2.2);
      k.stand(L(5), x, z, { size: [tall * .75, tall], color: [1.25, .95, .85], alpha: .85, life: spread(.4, .55), fadeIn: .16, fadeOut: .55, wide: random() < .5 ? -1 : 1 });
      k.flat(FX2.fog, q.x, q.z, { y: .05, size: [1.7, 2], rot: q.id, glow: 0, color: [.07, .02, .012], alpha: .5, life: .6, fadeIn: .35, fadeOut: .4 }); // 焦黑的地，火在淺色石板上才看得清楚
      k.flat(FX.glow, q.x, q.z, { size: [2, 2.5], color: [1, .3, .07], alpha: .3, life: .5, fadeIn: .4 });
      k.sparks(x, z, 2, { h: .4, speed: [.3, 1], up: [1.5, 3.4], g: -1, color: [1, .55, .2], size: [.09, .02], long: 2, life: [.4, .8] });
    },
  },
};
const unit = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
