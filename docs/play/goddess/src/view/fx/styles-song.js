// 流派的特效：宙斯、紫宮露娜。沒寫到的照原本那位的。
import { AURA } from '../../sim/skills/styles-song.js';
import { FX, FX2, look, spread, TAU } from './kit.js';
import { ease, every, few, fly, kick, motes, stay, wears } from './parts.js';
import { bolt, strike } from './zeus.js';
const Z = i => look('zeus', i), U = i => look('luna', i), Y = i => look('style', i);
const VOLT = [1, .84, .36], LILAC = [.8, .66, 1], STAR = [1, .86, .6], { cos, min, random, sin } = Math;
const flash = (k, name) => few(k, name, 1, .34) ? 1 : .3; // 打很快的時候，一秒最多大亮三次，其他的只亮一點，才不會刺眼
const wings = (k, a, size, alpha) => stay.face(k, Z(7), a.x, a.z, { h: a.size * .62 + a.lift, near: -.6, size, alpha, color: [1.3, 1.2, 1.1] });

// ── 宙斯 ──
const thunder = {
  icy: true, // 整套招式都是藍白電光，跟另一條流派的金色落雷分開
  attack() {},
  // 平常兩顆小雷球繞著他轉；附體的時候全身爆電、背後張開光翼，地上一圈是會電到的範圍
  aura(k, a, dt) {
    const { time } = k.view, g = ease(a, 'volt', wears(a.u, 'possessed') ? 1 : 0, dt, 9);
    for (let i = 0; i < 2; i++) { const t = time * (3 + g * 4) + i * Math.PI, s = sin(t); stay.face(k, Z(2), a.x + cos(t) * 1.2, a.z + s * .8, { h: 1.35 + a.lift + sin(time * 2 + i) * .2, near: s > 0 ? 1.5 : -.6, size: .85 + g * .35 + random() * .1, rot: Math.floor(time * 16) * 1.7 + i, color: [1.3, 1.2, 1.15] }); }
    if (g < .05) return; wings(k, a, 4 + sin(time * 9) * .2, .5 * g); stay.flat(k, Z(6), a.x, a.z, { r: 1.7, rot: time * 3, alpha: .8 * g }); stay.flat(k, FX.ring, a.x, a.z, { round: false, r: AURA * (.6 + .4 * g), color: VOLT, alpha: (.42 + sin(time * 13) * .1) * g });
    every(a.soft, 'zap', .06, dt, () => { const t = random() * TAU, h = spread(.3, 2.2), x = a.x + cos(t) * .9, z = a.z + sin(t) * .5; bolt(k, x, z, x + spread(-1, 1), z + spread(-.6, .6), spread(.4, .8), 0, h + a.lift); });
  },
  fx: {
    'thunder.arc'(k, e) {
      const { path } = e; path.slice(1).forEach(([x, z], i) => { const [x0, z0] = path[i], d = i * .035; bolt(k, x0, z0, x, z, i ? 1.5 : 2.1, d, 1.15); k.face(Z(4), x, z, { h: 1.1, near: 1.8, size: [.7, i ? 1.7 : 2.3], rot: random() * TAU, delay: d + .02, life: .17 }); });
      const [x, z] = path[1], lit = flash(k, 'arc'); k.light(x, z, 5, [1.7 * lit, 1.4 * lit, 1.1 * lit], .16); k.sparks(x, z, 6, { speed: [4, 11], color: VOLT });
    },
    // 每打一下，靠近的每一隻都被身上竄出來的電打到
    'thunder.burst'(k, e, a) {
      const { x, z } = a, { r, to } = e; k.flat(Z(6), x, z, { size: [r * .4, r * 1.05], spin: 6, life: .24, fadeOut: .6, alpha: to.length ? .9 : .4 });
      to.forEach(([tx, tz], i) => { bolt(k, x, z, tx, tz, 1.4, i * .008, 1.05); k.face(Z(4), tx, tz, { h: 1, near: 1.7, size: [.6, 1.7], rot: random() * TAU, delay: .02, life: .15 }); });
      if (to.length) { const lit = flash(k, 'volt'); k.light(x, z, r * 2, [1.7 * lit, 1.4 * lit, 1.05 * lit], .14); k.sparks(x, z, 6, { h: 1, speed: [6, 13], color: VOLT }); }
    },
    'thunder.bolt'(k, e) { strike(k, e.x, e.z, e.r, .8, { back: true }); },
    'thunder.q'(k, e, a) { const { x, z } = a; k.stand(Z(1), x, z, { size: [4, 6.4], forward: -.3, life: .36, fadeOut: .6, color: [1.6, 1.4, 1.3] }); k.flat(Z(6), x, z, { size: [.8, 3.4], spin: 6, life: .5 }); k.flat(Z(3), x, z, { size: [.6, 2.6], life: .45 }); for (let i = 0; i < 5; i++) { const t = i * TAU / 5 + random(); bolt(k, x, z, x + cos(t) * 2.4, z + sin(t) * 1.8, 1.3, i * .025, .8); } k.sparks(x, z, 18, { speed: [5, 12], up: [2, 8], color: VOLT }); k.light(x, z, 9, [2.6, 2, 1.5], .4); k.shake(.2, x, z); },
  },
};
// 下一招會放兩次：背後的光翼一直張著
const twice = {
  aura(k, a, dt) { const { time } = k.view, g = ease(a, 'wrath', wears(a.u, 'wrathful') ? 1 : 0, dt, 7); if (g < .04) return; wings(k, a, (4.8 + sin(time * 5) * .22) * (.6 + .4 * g), .85 * g); stay.flat(k, Z(6), a.x, a.z, { r: 1.6 + sin(time * 5) * .06, rot: time * 1.4, alpha: .75 * g }); every(a.soft, 'halo', .12, dt, () => motes(k, a.x, a.z, 1, { r: 1.2, color: VOLT, up: [1.6, 3.4] })); },
  fx: {
    'twice.ready'(k, e, a) { const { x, z } = a; k.face(Z(7), x, z, { h: 1.8, near: -.5, size: [3, 6.6], life: .5, fadeOut: .6, color: [1.4, 1.25, 1.1] }); k.flat(Z(6), x, z, { size: [.6, 2.6], spin: 4, life: .5 }); motes(k, x, z, 14, { r: 1.6, color: VOLT, up: [2, 6] }); k.light(x, z, 7, [2.2, 1.7, .9], .5); },
    'twice.cast'(k, e, a) { k.face(Z(7), a.x, a.z, { h: 1.8, near: -.5, size: [5, 7.4], life: .3, fadeOut: .7, color: [1.5, 1.35, 1.15] }); k.flat(Z(3), a.x, a.z, { size: [.6, 2.4], life: .4 }); },
    'twice.echo'(k, e, a) { const { x, z } = a; k.stand(Z(1), x, z, { size: [3, 5.4], forward: -.4, life: .3, fadeOut: .6, color: [1.5, 1.35, 1.25], alpha: .85 }); k.face(Z(4), x, z, { h: 1.4, near: 1.6, size: [1.4, 4], rot: random() * TAU, life: .22 }); k.flat(Z(6), x, z, { size: [2.8, 1], spin: -6, life: .36 }); k.light(x, z, 8, [2.4, 1.9, 1.3], .3); k.shake(.12, x, z); },
  },
};

// ── 紫宮露娜 ──
const GUITAR = { h: .95, ahead: .42, size: 2.35 }; // 抱在身前的吉他：多高、往前多少、多大
const rock = {
  attack() {},
  // 身前浮著一把電吉他，每彈一下往下頓；獨奏的時候頭上打燈
  aura(k, a, dt) {
    const { time } = k.view, side = a.face ?? 1, back = kick(a, dt, 9), solo = ease(a, 'solo', wears(a.u, 'solo') ? 1 : 0, dt, 8), beat = (a.u.swings % 4) === 3 ? .5 + sin(time * 16) * .5 : 0; // 下一下是重拍：吉他會閃
    k.carry(a, 'objects-c', 1, a.x + side * GUITAR.ahead, a.z + .3, { size: GUITAR.size * (1 + back * .08), lift: GUITAR.h - GUITAR.size * .42 + a.lift + sin(time * 4) * .04 - back * .16, face: side, turn: side * (back * .3 - .06 + sin(time * 4) * .04), glow: .14 + back * .5 + beat * .5, shade: .5 });
    if (solo < .04) return; stay.stand(k, U(2), a.x, a.z, { size: 6.6, wide: .7, forward: -.4, alpha: .5 * solo, color: [1.1, .8, 1.35] }); stay.flat(k, U(5), a.x, a.z, { r: 1.8 + back * .2, rot: time * 2.6, alpha: .85 * solo }); every(a.soft, 'spark', .07, dt, () => k.vfx.add({ look: random() < .3 ? U(6) : FX.twinkle, x: a.x + spread(-1.4, 1.4), y: .4, z: a.z + spread(-.6, .8), vy: spread(2, 4), size: [spread(.4, .9), .1], color: random() < .4 ? STAR : LILAC, life: spread(.4, .8) }));
  },
  shots: { riff: { draw(k, s) {
    const wide = (s.r ?? .85) * 2.7 * min(1, .5 + s.t * 7), show = min(1, (s.life - s.t) * 9); stay.face(k, Y(5), s.x, s.z, { h: 1.1, near: 1.7, size: wide * (s.beat ? 1.25 : 1), rot: k.aim(s.dx, s.dz), color: s.beat ? [1.6, 1.3, 1.45] : [1.25, 1.1, 1.3], alpha: show }); stay.face(k, FX2.dot, s.x, s.z, { h: 1, size: wide * 1.3, color: LILAC, alpha: .22 * show }); s.trail(FX.twinkle, random() < .3 ? STAR : LILAC, .6, .32, .8);
  } } },
  fx: {
    'rock.riff'(k, e, a) {
      const { dx, dz, beat } = e, { x, z } = a; a.kicked = 0; k.face(U(4), x + dx * .9, z + dz * .9, { h: 1.1, near: 1.8, size: [.6, beat ? 2.8 : 1.5], rot: random() * TAU, life: .16 }); if (!beat) return;
      fly(k, Y(5), x + dx, z + dz, dx, dz, { h: 1.2, near: 1.9, size: [2.4, 4.6], speed: 5, life: .24, color: [1.15, .85, 1.25], alpha: .6 }); k.flat(U(5), x, z, { size: [.8, 7], spin: 2, life: .5, fadeOut: .7, alpha: .8 }); k.flat(FX.ring, x, z, { round: false, size: [1, 14], color: LILAC, alpha: .4, life: .42 }); k.sparks(x + dx, z + dz, 14, { dir: [dx, dz], arc: 1.2, speed: [7, 15], color: LILAC }); k.light(x, z, 8, [1.6, 1, 2.3], .28); k.shake(.12, x, z);
    },
    'rock.q'(k, e, a) { const { x, z } = a; k.flat(U(5), x, z, { size: [.7, 3.4], spin: 5, life: .55 }); k.stand(U(1), x, z, { size: [2.4, 5], forward: -.4, life: .5, fadeOut: .5 }); for (const ox of [-1.5, 1.5]) k.face(U(7), x + ox, z, { h: 2.8, near: .8, size: [.8, 3.2], delay: .06, life: .45 }); motes(k, x, z, 16, { r: 2, color: LILAC, up: [2, 6] }); k.light(x, z, 8, [1.8, 1.2, 2.6], .45); k.shake(.1, x, z); },
  },
};
// 音符每彈一下，那個人頭上升起一彎金色的月亮。第一個補兩倍，月亮也最大
const reprise = { fx: { 'reprise.hop'(k, e, a) {
  const main = e.n === 0, size = main ? 2.9 : 1.7, { x, z } = e, top = a.size * 1.02 + a.lift + size * .4; k.play(.7, p => stay.face(k, U(6), x, z, { h: top + p * .8, near: .6, size: size * min(1, p * 6), rot: -.3 + p * .6, color: [1.7, 1.25, .62], alpha: min(1, (1 - p) * 2.5) }));
  k.flat(U(5), x, z, { size: [.5, main ? 2.8 : 1.8], spin: 3, life: .5, color: [1.3, .95, .5], alpha: .9 }); k.stand(U(1), x, z, { size: main ? [2, 4.8] : [1.4, 3.2], forward: -.4, life: .55, fadeOut: .5, color: [1.2, .85, .7], alpha: .7 }); motes(k, x, z, main ? 14 : 6, { r: 1.1, color: STAR, up: [2, 5] }); k.light(x, z, 4.5, [1.7, 1.2, .6], .35);
} } };

export const SONG = { thunder, twice, rock, reprise };
