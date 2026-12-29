// 流派的特效：趙雲、織田信長、服部半藏。沒寫到的照原本那位的。
import { planted } from '../../sim/skills/styles-blade.js';
import { footing } from '../land.js';
import { FX2, look, spread, TAU } from './kit.js';
import { ease, every, fade, few, fly, heading, kick, line, motes, pointing, slash, stay, stacksOf, unit, wears } from './parts.js';
import { smoke } from './nobunaga.js';
import { vanish } from './hanzo.js';
const Z = i => look('zhaoyun', i), N = i => look('nobunaga', i), H = i => look('hanzo', i), Y = i => look('style', i), D = i => look('deck', i);
const TEAL = [.34, 1, .84], PALE = [.75, 1.1, 1.05], VIOLET = [.78, .3, 1], FLASH = [1, .74, .36], SHADE = [.62, .32, 1], { abs, cos, hypot, max, min, random, sin } = Math;

// ── 趙雲 ──
const FLOCK = { most: 10, birds: 5, r: 1.45, h: 1.75 }; // 疊到幾層算滿；身邊最多飛幾隻、離她多遠、多高
const phoenix = {
  attack() {},
  // 疊越多層，繞著她飛的小鳳越多；疊滿了腳下轉起一圈
  aura(k, a, dt) {
    const n = stacksOf(a.u, 'birds'), { time } = k.view, all = ease(a, 'flock', n >= FLOCK.most ? 1 : 0, dt, 9);
    for (let i = 0; i < FLOCK.birds; i++) {
      const g = ease(a, 'bird' + i, n > i * 2 ? 1 : 0, dt, 9); if (g < .03) continue; const t = time * (2.3 + all) + i * TAU / FLOCK.birds, c = cos(t), s = sin(t);
      stay.face(k, Y(1), a.x + c * FLOCK.r, a.z + s * FLOCK.r * .7, { h: FLOCK.h + a.lift + sin(time * 4 + i * 2) * .22, near: s > 0 ? 1.5 : -.6, size: (1.15 + all * .25) * g, ...heading(-s, c * .5), color: [1.2, 1.25, 1.25], alpha: .95 * g });
    }
    if (all > .03) stay.flat(k, Z(5), a.x, a.z, { r: 1.9, rot: time * 5, alpha: .75 * all });
  },
  fx: {
    'phoenix.peck'(k, e, a) {
      const { dx, dz, n } = e, grow = n / FLOCK.most, side = (a.swings % 3 - 1) * .42, h = 1 + (a.swings % 2) * .42, x = a.x - dz * side, z = a.z + dx * side, far = 2.9 + grow * .6;
      line(k, Z(1), x + dx * .4, z + dz * .4, x + dx * far, z + dz * far, { h, near: 1.6, thick: 1.6 + grow * .9, color: [1.3, 1.45, 1.4], life: .16, fadeOut: .75 }); fly(k, Y(1), x + dx * 1.1, z + dz * 1.1, dx, dz, { h: h + .15, near: 2, size: [1.2 + grow, 1.9 + grow * 1.7], speed: 9, life: .22, color: [1.25, 1.3, 1.3], alpha: .55 + grow * .45 });
      k.sparks(x + dx * 2.4, z + dz * 2.4, 3 + Math.round(grow * 4), { h, dir: [dx, dz], arc: .8, speed: [6, 12], up: [0, 3], color: TEAL });
    },
    // 疊滿：整隻鳳凰沿著槍尖飛出去
    'phoenix.fly'(k, e, a) {
      const { dx, dz, r } = e, side = (a.swings % 3 - 1) * .3, x = a.x - dz * side, z = a.z + dx * side;
      fly(k, Y(1), x + dx * .9, z + dz * .9, dx, dz, { h: 1.25, near: 2.2, size: [2.6, 4.3], speed: r * 3, life: .3, fadeOut: .45, color: [1.4, 1.45, 1.4] }); line(k, Z(1), x + dx * .3, z + dz * .3, x + dx * r, z + dz * r, { h: 1.05, near: 1.6, thick: 2.6, color: [1.45, 1.45, 1.4], life: .2, fadeOut: .8 });
      for (let i = 0; i < 4; i++) k.vfx.add({ look: 'plume', x: x + dx * spread(1, r), y: spread(.8, 1.9), z: z + dz * spread(1, r), vx: dx * 2, vz: dz * 2, vy: spread(.2, 1.2), g: 2.4, drag: 2, rot: random() * TAU, spin: spread(-5, 5), size: [.5, .4], color: PALE, glow: .3, life: spread(.4, .7), fadeOut: .5 });
      k.sparks(x + dx * 3, z + dz * 3, 8, { dir: [dx, dz], arc: .7, speed: [8, 16], color: TEAL }); k.light(x + dx * 2.4, z + dz * 2.4, 5, [.5, 1.5, 1.25], .16);
    },
    'phoenix.q'(k, e) {
      const { x, z, dx, dz, r } = e; for (const [s, d] of [[-.35, 0], [.35, .03], [0, .06]]) line(k, Z(1), x - dz * s, z + dx * s, x - dz * s + dx * r, z + dz * r + dx * s, { h: 1.05 + s * .5, near: 1.7, thick: 2.4, delay: d, color: [1.5, 1.45, 1.4], life: .2 });
      fly(k, Y(1), x + dx, z + dz, dx, dz, { h: 1.3, near: 2.2, size: [2.2, 4.2], speed: r * 2.6, life: .34, color: [1.4, 1.45, 1.4] }); k.dust(x, z, 7, { speed: 3 }); k.sparks(x + dx * 2, z + dz * 2, 14, { dir: [dx, dz], arc: 1, speed: [8, 16], color: TEAL }); k.light(x + dx * 2, z + dz * 2, 7, [.6, 2, 1.7], .3); k.shake(.14, x, z);
    },
  },
};
// 普攻是馬上劈下來的一刀；衝的時候騎著白馬，後面拖一條青色的風
const longslope = {
  attack(k, a) { const { x, z } = a, { fx: dx, fz: dz } = a.u, flip = a.swings % 2 === 1; slash(k, Z(0), x, z, dx, dz, { reach: 3.5, near: 2.3, flip, arc: 1.4, life: .22, color: [1.5, 1.6, 1.55], wipe: flip ? -1 : 1 }); k.sparks(x + dx * 2.2, z + dz * 2.2, 5, { dir: [dx, dz], arc: 1.2, speed: [5, 11], color: TEAL }); },
  aura(k, a, dt) { if (a.u.again && a.u.again.key === 'w') { const { time } = k.view; stay.flat(k, Z(5), a.x, a.z, { r: 1.5, rot: time * 3, alpha: .6 }); every(a.soft ??= {}, 'mane', .05, dt, () => k.lick(a.x + spread(-.7, .7), footing(a.x, a.z) + spread(.1, .5), a.z + spread(-.3, .3), { size: [.8, .2], color: TEAL, alpha: .6, life: spread(.25, .45), vy: 1.4 })); } },
  fx: {
    'longslope.w'(k, e, a) {
      const [dx, dz] = unit(e.x1 - e.x, e.z1 - e.z), life = .1 + hypot(e.x1 - e.x, e.z1 - e.z) * .022; a.mount = { t: 0, life: life + .2, look: Y(2), color: [1, 1.2, 1.14], glow: [.3, 1, .84] };
      a.trail = { t: 0, every: .028, left: life + .05, run(kit, me) {
        fly(kit, Z(7), me.x - dx * 1.6, me.z - dz * 1.6, dx, dz, { h: .8, near: .1, size: [2.8, 2.1], speed: 4, life: .18, alpha: .5 }); kit.lick(me.x + spread(-.5, .5), spread(.2, 1.7), me.z + spread(-.3, .3), { size: [1.2, .2], color: TEAL, alpha: .6, life: spread(.2, .4), rot: kit.aim(dx, dz) + Math.PI / 2 });
        kit.dust(me.x, me.z, 1, { r: .5, size: [.6, 1.7], speed: 1.6, up: 1 });
      } };
      k.dust(e.x, e.z, 10, { speed: 3.6, size: [.8, 2] }); k.flat(Z(5), e.x, e.z, { size: [.6, 2.6], spin: 6, life: .4 }); k.light(e.x, e.z, 7, [.6, 2, 1.7], .35); k.shake(.13, e.x, e.z);
    },
    'longslope.hit'(k, e) {
      const { x, z, dx, dz } = e; k.sparks(x, z, 8, { dir: [dx, dz], arc: 2, speed: [6, 13], up: [1, 5], color: TEAL }); if (!few(k, 'trample', 2, .12)) return;
      k.face(Z(4), x, z, { h: 1.1, near: 1.9, size: [1.1, 2.7], rot: random() * TAU, life: .2 }); slash(k, Z(0), x - dx * .8, z - dz * .8, dx, dz, { reach: 2.6, near: 2, life: .18, alpha: .85 }); k.shake(.08, x, z);
    },
  },
};

// ── 織田信長 ──
const GUN = { h: 1.2, side: .62, ahead: .55, size: 2.7, long: 1.35 }, ROW = [-1.6, -.55, .55, 1.6], LINE = [1, 0, 0, 1]; // 身邊那挺：多高、離身體多遠、往前多少、多大、從正中到槍口多長；身後整排站的位置、各自在開過第幾槍之後排出來
const muskets = {
  attack() {},
  // 身邊一直浮著一挺鐵砲，跟著她指的方向轉。站在原地開槍，身後就一挺一挺排出來，第三槍整排一起轟；一走開就散掉
  aura(k, a, dt) {
    const [dx, dz] = pointing(a, dt), back = kick(a, dt), { time } = k.view, near = dx >= 0 ? 1 : -1, way = heading(dx, dz), flip = way.wide, set = planted(a.u) ? wears(a.u, 'rapidfire') ? 2 : a.u.swings % 3 : 0, loud = a.kicked < .3 && a.volley;
    const gun = (x, z, h, seen, i) => k[i ? 'prop' : 'carry'](...(i ? [] : [a]), 'objects-b', 0, x - dx * back * .5, z - dz * back * .5, { size: GUN.size, lift: h - GUN.size * .42 + a.lift + sin(time * 3 + i * 2) * .05, face: flip, turn: way.rot + back * .22 * flip, seen, glow: .2 + back * .9, shade: .5, solid: true });
    gun(a.x - dz * near * GUN.side + dx * GUN.ahead, a.z + abs(dx) * GUN.side + dz * GUN.ahead, GUN.h, 1, 0);
    const rear = 1.1 * max(-.2, min(1, .55 + dz * 1.3)), wide = 1 + max(0, -dz) * .4; ROW.forEach((s, i) => { const seen = ease(a, 'row' + i, loud ? 1 : set > LINE[i] ? .8 : 0, dt, 14); if (seen > .05) gun(a.x - dx * rear - dz * s * wide, a.z - dz * rear + dx * s * wide, 1.75 + abs(s) * .12, seen, i + 1); }); // 往畫面上方開槍時，排到兩旁去，不要擋在她身上
  },
  fx: {
    'muskets.fire'(k, e, a) {
      const { dx, dz, r, half, all } = e, near = dx >= 0 ? 1 : -1, x = a.x - dz * near * GUN.side * .6 + dx * (GUN.ahead + GUN.long), z = a.z + abs(dx) * GUN.side * .6 + dz * (GUN.ahead + GUN.long); a.kicked = 0; a.volley = all;
      fly(k, Y(3), x + dx * .9, z + dz * .9, dx, dz, { h: GUN.h, near: 1.9, size: [all ? 2.8 : 2, all ? 3.8 : 2.7], speed: 2, life: .15, fadeOut: .5, color: [1.35, 1.2, 1.1] }); line(k, N(6), x, z, x + dx * (r - 1.6), z + dz * (r - 1.6), { h: GUN.h, near: 1.5, thick: all ? 1.7 : 1.2, life: .2, fadeOut: .8, color: [1.6, 1.4, 1.25] });
      if (all) for (const s of ROW) { const px = a.x - dx * .1 - dz * s * (half / 1.35 * .5 + .5), pz = a.z - dz * .1 + dx * s * (half / 1.35 * .5 + .5); k.face(FX2.flare, px, pz, { h: 1.7, near: 1.7, size: [.9, 2], color: FLASH, delay: random() * .03, life: .1 }); line(k, N(6), px, pz, px + dx * r, pz + dz * r, { h: 1.6, h1: 1, near: 1.4, thick: 1.3, delay: random() * .035, life: .2, fadeOut: .8, color: [1.6, 1.4, 1.3] }); }
      smoke(k, x, z, dx, dz, all ? 5 : 2); k.sparks(x, z, all ? 10 : 4, { dir: [dx, dz], arc: .5, speed: [9, 18], up: [0, 2], color: FLASH }); k.light(x, z, all ? 6 : 4, [2.1, 1.2, .6], .12); k.shake(all ? .13 : .04, a.x, a.z);
    },
    'muskets.q'(k, e, a) { k.flat(N(3), a.x, a.z, { size: [1.2, 3.6], life: .6, fadeOut: .5 }); k.flat(N(7), a.x, a.z, { size: [.8, 3], spin: 3, life: .4 }); smoke(k, a.x, a.z, 0, 0, 5); motes(k, a.x, a.z, 10, { r: 1.8, color: VIOLET }); k.light(a.x, a.z, 7, [1.7, .7, 2.2], .4); },
  },
};
// 兩支旗中間的火牆：一叢一叢紫火和紅火站成一排，底下的地燒黑
const PILE = .5;
const warcamp = { zones: { firewall(k, q, dt) {
  if (!q.ends) return; const [x0, z0, x1, z1] = q.ends, dx = x1 - x0, dz = z1 - z0, l = hypot(dx, dz), deep = abs(dz) / l, n = max(2, Math.round(l / (PILE * (1 + deep)))), a = fade(q, .3, .45), grow = min(1, q.t * 2.6), turn = k.turn(dx, dz), { time } = k.view;
  stay.flat(k, FX2.fog, (x0 + x1) / 2, (z0 + z1) / 2, { y: .05, round: false, r: 1.5, wide: l / 2.4, rot: turn, color: [.05, .015, .03], alpha: .75 * a, glow: 0 }); stay.flat(k, FX2.jet, (x0 + x1) / 2, (z0 + z1) / 2, { y: .16, round: false, r: 1.7, wide: l / 2.8, rot: turn, color: [1, .26, .08], alpha: .5 * a });
  for (let i = 0; i <= n; i++) {
    const p = i / n, on = min(1, max(0, grow * 1.6 - p)), off = (i % 3 - 1) * .34, x = x0 + dx * p - dz / l * off, z = z0 + dz * p + dx / l * off, beat = sin(time * (7 + i % 3) + i * 2.3), tall = (2.7 + (i * 7 % 5) * .24 + beat * .3) * on, red = i % 4 !== 1; if (on < .05) continue;
    stay.stand(k, red ? look('lubu', 5) : N(5), x, z, { size: tall, forward: .1 + (i % 2) * .1, wide: (Math.floor(time * 9 + i) % 2 ? 1 : -1) * (.95 + beat * .08), color: red ? [1.2, .62, .36] : [1, .62, .95], alpha: (.92 - deep * .3) * a });
  }
  every(q, 'spark', .05, dt, () => { const p = random(), x = x0 + dx * p, z = z0 + dz * p; k.sparks(x, z, 1, { h: .8, speed: [.2, 1], up: [2, 5], g: -1.5, color: random() < .5 ? [1, .5, .2] : VIOLET, size: [.11, .02], long: 2, life: [.4, .8] }); if (random() < .4) k.vfx.add({ look: FX2.smoke, x, y: 1.6, z, vy: spread(.8, 1.8), rot: random() * TAU, spin: spread(-1, 1), size: [.9, 2.3], color: [.16, .11, .17], alpha: .22 * a, glow: 0, life: spread(.6, 1.1), fadeOut: .7 }); });
  every(q, 'glow', .2, dt, () => k.light((x0 + x1) / 2, (z0 + z1) / 2, l * .9, [1.5, .55, .8], .26));
} } };

// ── 服部半藏 ──
const ink = (k, x, z, n) => { for (let i = 0; i < n; i++) k.vfx.add({ look: FX2.smoke, x: x + spread(-.5, .5), y: spread(.3, 1.5), z: z + spread(-.2, .5), vx: spread(-.6, .6), vy: spread(.2, 1), rot: random() * TAU, spin: spread(-1.4, 1.4), size: [1.2, 2.6], color: [.05, .02, .09], alpha: .7, glow: 0, life: spread(.45, .8), fadeOut: .7 }); }; // 黑煙
const backstab = {
  // 眼前這隻沒在看我：牠腳下一圈紫影；繞背之後刀上一直有光，砍出去才滅
  aura(k, a, dt, sim) {
    const { u } = a, { time } = k.view, f = sim.byId[u.held], open = u === k.view.me && f && !f.gone && f.kind === 'foe' && f.prey !== u.id && hypot(f.x - u.x, f.z - u.z) < 6, g = ease(a, 'open', open ? 1 : 0, dt, 10), edge = ease(a, 'edge', wears(u, 'behind') ? 1 : 0, dt, 12), b = open && k.view.actors.map.get(f.id); if (b) a.soft.mark = b;
    if (g > .04 && a.soft.mark) { const m = a.soft.mark; stay.flat(k, H(5), m.x, m.z, { r: .75 + m.size * .3, rot: -time * 3.4, alpha: .8 * g }); }
    if (edge > .04) stay.face(k, H(4), a.x + u.fx * 1.1, a.z + u.fz * .7, { h: 1.05 + a.lift, near: 1.6, size: (1.5 + sin(time * 21) * .2) * edge, rot: time * 3, alpha: .9 * edge });
  },
  fx: {
    'backstab.cut'(k, e) {
      const { x, z, dx, dz, big } = e, tilt = spread(-.35, .35), c = cos(tilt), s = sin(tilt), ux = dx * c - dz * s, uz = dz * c + dx * s;
      fly(k, D(6), x - ux * 1.7, z - uz * 1.7, ux, uz, { h: 1.05, near: 2, size: [2.4, big ? 4.6 : 3.3], speed: 15, life: .17, fadeOut: .45, color: [1.6, 1.45, 1.7] }); line(k, FX2.jet, x - ux * 2.4, z - uz * 2.4, x + ux * 2.4, z + uz * 2.4, { h: 1.05, near: 2.2, thick: big ? 1 : .6, color: [2.3, 2.1, 2.5], life: big ? .2 : .13, fadeOut: .6 }); k.sparks(x, z, big ? 18 : 7, { dir: [ux, uz], arc: 1, speed: [7, 14], color: SHADE });
      if (!big) return; k.face(H(3), x, z, { h: 1.1, near: 2.1, size: [2.2, 4.2], rot: spread(-.3, .3), life: .26, color: [1.7, 1.5, 1.8] }); k.light(x, z, 6, [1.5, .8, 2.6], .24); k.shake(.18, x, z);
    },
    'backstab.q'(k, e) { ink(k, e.x, e.z, 7); vanish(k, e.x, e.z, 2); ink(k, e.x1, e.z1, 3); line(k, H(6), e.x, e.z, e.x1, e.z1, { h: 1, near: 1.4, thick: 2, life: .24, color: [1.4, 1.3, 1.6] }); k.flat(H(5), e.x1, e.z1, { size: [2.4, 1], spin: -9, life: .4 }); k.dust(e.x1, e.z1, 4, { speed: 2.4 }); },
  },
};
const doubles = { aura(k, a, dt, sim) {
  const { time } = k.view, mine = [...k.view.actors.map.values()].filter(b => b.u.kind === 'pet' && b.u.owner === a.u.id && !b.dead);
  for (const [i, b] of mine.entries()) { const dx = b.x - a.x, dz = b.z - a.z, l = hypot(dx, dz) || 1; stay.flat(k, H(5), b.x, b.z, { r: .9, rot: time * 3 + i, alpha: .4 }); if (l > 1) stay.flat(k, FX2.jet, (a.x + b.x) / 2, (a.z + b.z) / 2, { y: .09, round: false, r: .2, wide: l / .4, rot: k.turn(dx, dz), color: SHADE, alpha: .42 + sin(time * 5 + i) * .1 }); }
  if (mine.length) stay.flat(k, H(5), a.x, a.z, { r: 1.3, rot: -time * 2, alpha: .2 + mine.length * .09 });
}, fx: { 'doubles.throw'(k, e) { slash(k, H(0), e.x, e.z, e.dx, e.dz, { reach: 2.2, life: .16, alpha: .6 }); vanish(k, e.x, e.z, 1); } },
// 分身丟的那幾把是影子：小一點、暗一點，看得出哪一把是本人的
shots: { shadestar: { draw(k, s) { stay.face(k, H(1), s.x, s.z, { h: 1, size: 1.7 * min(1, .5 + s.t * 5), rot: s.t * 26, color: [.62, .5, 1], alpha: .66 }); s.trail(FX2.dot, SHADE, .5, .16, .5); } } } };

export const BLADE = { phoenix, longslope, muskets, warcamp, backstab, doubles };
