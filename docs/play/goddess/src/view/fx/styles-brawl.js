// 流派的特效：呂布、刀霸翎、西瓜、柯基犬。沒寫到的（普攻、命中、代表色）照原本那位的。
// aura：一直掛在身上的樣子，每一格都會叫一次，看得出他走哪條路、現在存了多少。
import { footing } from '../land.js';
import { FX, FX2, look, spread, TAU } from './kit.js';
import { chase, ease, every, few, fly, heading, line, motes, slash, stay, stacksOf, wears, wisps } from './parts.js';
import { pawFall, pawHit } from './xigua.js';
const L = i => look('lubu', i), R = i => look('renbaling', i), X = i => look('xigua', i), C = i => look('corgi', i), Y = i => look('style', i), D = i => look('deck', i);
const GORE = [1, .09, .06], SUN = [1, .66, .24], JADE = [.44, 1, .66], WARM = [1, .62, .24], { cos, hypot, max, min, PI, random, sin } = Math;
const face = (k, code, x, z, dx, dz, tilt, more) => k.face(code, x, z, { rot: k.aim(dx, dz) + tilt, ...more });

// ── 呂布 ──
const blood = {
  tint: GORE,
  attack(k, a) {
    const { x, z } = a, { fx: dx, fz: dz } = a.u, flip = a.swings % 2 === 1, sweep = { near: 2.6, flip, arc: 1.9, wipe: flip ? -1 : 1 };
    slash(k, Y(6), x, z, dx, dz, { ...sweep, reach: 4.3, life: .34, color: [2.1, 1.25, 1.15] }); slash(k, L(0), x, z, dx, dz, { ...sweep, reach: 3.9, life: .2, color: [1.75, .7, .58] }); // 前面一道亮的，後面拖著濃的血
    k.sparks(x + dx * 2, z + dz * 2, 9, { dir: [dx - dz * (flip ? -.7 : .7), dz + dx * (flip ? -.7 : .7)], arc: 1.3, speed: [5, 12], up: [0, 4], color: GORE, size: [.15, .03], long: 6, g: 16 }); k.dust(x + dx * 1.7, z + dz * 1.7, 2, { r: .7, speed: 2 });
  },
  hit(k, x, z, h, crit) { k.face(L(4), x, z, { h, near: 1.3, size: crit ? [1.5, 2.6] : [1, 1.6], rot: random() * TAU, color: [1.25, .42, .36], alpha: .92, life: .18, fadeOut: .7 }); },
  // 血越少，身上的血氣越濃
  aura(k, a, dt) {
    const low = 1 - a.u.hp / a.u.s.hp; if (low < .2) return;
    every(a.soft ??= {}, 'steam', .17 - low * .11, dt, () => k.lick(a.x + spread(-.6, .6), footing(a.x, a.z) + a.lift + spread(.2, 1.5), a.z + spread(-.3, .2), { size: [1.1, .25], color: [1, .06, .04], alpha: .3 + low * .5, life: spread(.32, .55), vy: 1.9, glow: .25 }));
  },
  fx: {
    'blood.q'(k, e, a) { k.flat(L(6), a.x, a.z, { size: [2, .5], color: [1.25, .3, .24], life: .26 }); for (let i = 0; i < 7; i++) k.lick(a.x + spread(-.8, .8), spread(.2, 1.4), a.z + spread(-.4, .4), { size: [1.4, .3], color: GORE, vy: 3, life: spread(.25, .45) }); k.light(a.x, a.z, 5, [1.9, .3, .22], .3); },
    // 一整圈：三道血弧繞著身體掃過去，砍到的人身上飛出血珠
    'blood.ring'(k, e, a) {
      const { r } = e, from = random() * TAU, { x, z } = a;
      k.flat(L(1), x, z, { y: .12, size: [r * .92, r * 1.1], rot: from, spin: 9, color: [1.5, .5, .4], life: .36, fadeOut: .7 }); k.flat(L(6), x, z, { size: [r * .4, r * 1.12], color: [1.2, .3, .24], life: .34 });
      k.play(.36, p => { for (let i = 0; i < 3; i++) { const t = from + i * TAU / 3 + p * 3.4, c = cos(t), s = sin(t); stay.face(k, Y(6), a.x + c * r * .52, a.z + s * r * .52, { h: 1, near: s > 0 ? 1.9 : -.5, size: r * 1.12, rot: k.aim(c, s), color: [1.45, 1.2, 1.15], alpha: min(1, p * 9, (1 - p) * 2.6) }); } });
      for (const [fx, fz] of e.from) for (let i = 0; i < 2; i++) chase(k, Y(7), fx, fz, 1, a, { size: 1.7, life: spread(.34, .52), color: [1.4, 1.2, 1.15] });
      k.sparks(x, z, 26, { h: .9, speed: [6, 14], up: [0, 6], color: GORE, size: [.17, .03], long: 7, g: 16 }); k.dust(x, z, 9, { r: 1.6, speed: 4 }); k.light(x, z, 8, [2.2, .4, .3], .34); k.shake(.24, x, z);
    },
  },
};
// 普攻是一槍直直捅出去；掃一整圈的時候，赤兔的影子繞著他跑一圈。AGAIN：隔不到這麼久又掃一圈，火就淡一半，才看得到圈裡的敵人
const AGAIN = 1.4;
const onslaught = {
  attack(k, a) {
    const { fx: dx, fz: dz } = a.u, side = a.swings % 2 ? .24 : -.24, x = a.x - dz * side, z = a.z + dx * side;
    line(k, L(7), x + dx * .2, z + dz * .2, x + dx * 4.1, z + dz * 4.1, { h: 1.2, near: 2.2, thick: 2.7, color: [1.7, 1.25, 1.1], life: .2 }); k.sparks(x + dx * 2.8, z + dz * 2.8, 6, { h: 1.2, dir: [dx, dz], arc: .7, speed: [7, 14], color: [1, .55, .2] });
  },
  aura(k, a, dt) { if (wears(a.u, 'rush') && a.speed > 2) every(a.soft ??= {}, 'heel', .03, dt, () => k.lick(a.x + spread(-.4, .4), footing(a.x, a.z) + spread(.1, .7), a.z + spread(-.2, .3), { size: [.9, .2], color: [1, .38, .1], life: spread(.2, .36), vy: 1 })); },
  fx: { 'onslaught.ring'(k, e, a) {
    const { r } = e, { time } = k.view, from = k.turn(e.dx, e.dz) - 1.5, dim = time - (a.swept ?? -9) < AGAIN ? .45 : 1; let gap = 0; a.swept = time;
    k.flat(L(1), a.x, a.z, { y: .12, size: [r * .94, r * 1.1], rot: from, spin: 10, color: [1.1, .78, .6], life: .42, fadeOut: .6, alpha: dim }); k.flat(L(6), a.x, a.z, { size: [r * .5, r * 1.12], life: .4, alpha: dim * .8 });
    k.play(.46, (p, _, dt) => {
      const t = from + p * TAU * 1.05, c = cos(t), s = sin(t), x = a.x + c * r * .74, z = a.z + s * r * .74, show = min(1, p * 9, (1 - p) * 4), near = s > 0 ? 1.8 : -.5;
      stay.face(k, L(2), x, z, { h: 1.25, near, size: 4.2, ...heading(-s, c), color: [1.55, 1.1, .85], alpha: show }); stay.face(k, L(0), a.x + cos(t - .7) * r * .5, a.z + sin(t - .7) * r * .5, { h: 1, near, size: r * 1.2, rot: k.aim(cos(t - .7), sin(t - .7)), color: [1.15, .8, .62], alpha: show * .7 * dim });
      if ((gap -= dt) < 0) { gap = .016; k.lick(x + s * .8, .3 + random() * 1.3, z - c * .8, { size: [.95, .2], color: [1, .3, .07], alpha: .7 * dim, glow: .3, life: spread(.2, .4) }); if (random() < .2) k.dust(x, z, 1, { size: [.8, 2] }); }
    });
    k.sparks(a.x, a.z, 24, { speed: [7, 15], up: [1, 6], color: [1, .55, .22] }); k.light(a.x, a.z, 9, [1.4 * dim, .55 * dim, .2 * dim], .4); k.shake(.3 * dim, a.x, a.z);
  } },
};

// ── 刀霸翎 ──
const lionclaw = {
  attack() {},
  // 下一下會撲：腳下的金圈亮起來，爪子上有一點光
  aura(k, a, dt) {
    const g = ease(a, 'claw', a.u.claw === 2 ? 1 : 0, dt, 14); if (g < .03) return; const { time } = k.view, { fx: dx, fz: dz } = a.u;
    stay.flat(k, R(5), a.x, a.z, { r: 1.7 + sin(time * 9) * .07, rot: time * 1.4, alpha: .8 * g }); stay.face(k, R(4), a.x + dx * .85, a.z + dz * .5, { h: 1.25 + a.lift, near: 1.5, size: (1.05 + sin(time * 17) * .12) * g, rot: time * 2.2, alpha: .85 * g });
  },
  fx: {
    'lionclaw.hit'(k, e, a) {
      const { dx, dz, i } = e, side = i ? -1 : 1, x = a.x + dx * 1.35, z = a.z + dz * 1.35;
      face(k, Y(0), x, z, dx, dz, side * .5, { h: 1.2, near: 2.6, size: [3, 4.2], spin: -side * 3, wide: 1, color: [2.2, 1.6, 1], life: .3, fadeOut: .6 }); k.sparks(x, z, 7, { dir: [dx - dz * side * .8, dz + dx * side * .8], arc: 1, speed: [5, 12], color: SUN }); k.dust(a.x + dx, a.z + dz, 1, { speed: 2 });
    },
    'lionclaw.leap'(k, e, a) { a.trail = wisps([1, .56, .16], { every: .014, left: .24, size: [1.3, .3] }); k.dust(a.x, a.z, 6, { speed: 3, size: [.7, 1.7] }); k.sparks(a.x, a.z, 6, { h: .4, dir: [-e.dx, -e.dz], arc: 1.2, color: SUN }); },
    'lionclaw.q'(k, e, a) {
      a.trail = wisps([1, .56, .16], { every: .014, left: .34, size: [1.5, .3] }); k.dust(e.x, e.z, 10, { speed: 3.6, size: [.8, 2] }); k.flat(FX2.crack, e.x, e.z, { round: false, y: .04, size: [2.4, 2.5], rot: random() * TAU, color: [1, .55, .16], alpha: .6, life: .7 });
      k.flat(R(5), e.x1, e.z1, { size: [2.9, 1.2], spin: 5, life: .34, fadeIn: .2, fadeOut: .1, alpha: .8 }); k.shake(.1, e.x, e.z);
    },
    // 撲到了：兩道爪痕交叉，地面裂開
    'lionclaw.land'(k, e) {
      const { x, z, r, dx, dz, big, far = 0 } = e, power = big ? 1.25 : .8 + far * .6; k.flat(R(3), x, z, { y: .05, size: [r * .8, r * 1.12], rot: random() * TAU, life: big ? 1.3 : .9, fadeOut: .7 }); k.flat(R(5), x, z, { size: [r * .4, r * 1.12], spin: 3, life: .42 });
      for (const [side, delay] of [[1, 0], [-1, .05]]) face(k, Y(0), x - dx * .2, z - dz * .2, dx, dz, side * .62, { h: 1.15, near: 2.3, size: [3 * power, 4.7 * power], spin: -side * 2.4, delay, color: [1.65, 1.4, 1.2], life: .3, fadeOut: .55 });
      k.sparks(x, z, 20 * power, { h: .7, speed: [5, 14], up: [1, 7], color: SUN }); k.dust(x, z, 10, { r: 1, speed: 4.4, size: [.9, 2.2] }); k.light(x, z, 7, [2.6, 1.5, .5], .32); k.shake(.22 * power, x, z); if (far > .8) { k.flat(FX2.crown, x, z, { round: false, size: [r * .8, r * 2.3], color: SUN, alpha: .6, life: .34 }); k.view.pause?.(.035); }
    },
  },
};
const unmoved = {
  // 挨的打存成一圈金環，越多越亮；過半時獅子的影子在背後浮出來
  aura(k, a, dt) {
    const g = ease(a, 'grudge', stacksOf(a.u, 'grudge') / 10, dt, 7); if (g < .03) return; const { time } = k.view, full = g > .96 ? .5 + sin(time * 10) * .5 : 0;
    stay.flat(k, D(4), a.x, a.z, { r: 1.55 + g * .3 + full * .08, rot: time * .35, color: [1.1 + full * .5, 1.05 + full * .35, 1], alpha: .3 + .7 * g });
    if (g > .5) stay.face(k, R(6), a.x, a.z, { h: a.size * .74 + a.lift, near: -.7, size: 3.6 + g * 1.2 + full * .2, color: [1.2, 1, .85], alpha: (g - .5) * .9 }); every(a.soft, 'ember', .32 - g * .24, dt, () => motes(k, a.x, a.z, 1, { r: 1.5, color: SUN, up: [1.4, 3.4] }));
  },
  fx: { 'unmoved.q'(k, e, a) {
    const { dx, dz, r, full, all } = e, { x, z } = a, power = .7 + full * .7;
    if (all) {
      for (let i = 0; i < 2; i++) k.flat(FX2.crown, x, z, { round: false, size: [r * .9, r * 2.15], color: SUN, delay: i * .07, life: .36, alpha: .5 });
      k.flat(D(4), x, z, { y: .12, size: [1.7, r * 1.02], spin: 1.5, life: .5, fadeOut: .5, color: [1.3, 1.1, 1] }); k.face(R(6), x, z, { h: 2.9, near: -1.4, size: [3.4, 5.6 + full * 2.4], life: .6, fadeOut: .5, color: [1.2, 1, .86], alpha: .8 }); k.flat(R(3), x, z, { y: .05, size: [r * .6, r * .9], life: 1.1, fadeOut: .8, color: [.8, .62, .45], alpha: .6 }); // 獅子的頭在他背後，中間才看得到人
    } else {
      fly(k, R(0), x + dx, z + dz, dx, dz, { h: 1.4, near: 2, size: [2.8, r * 1.15], speed: r * 1.3, life: .44, fadeOut: .55, color: [1.55, 1.35, 1.2] }); k.flat(D(4), x, z, { size: [1.6, 3], life: .36, fadeOut: .6 });
      for (let i = 0; i < 3; i++) k.vfx.add({ look: FX2.crown, x: x + dx, y: .5, z: z + dz, vx: dx * r * 2, vz: dz * r * 2, mode: 1, size: [1.5, r], color: SUN, alpha: .55, delay: i * .06, life: .36 });
    }
    k.bits(FX.shard, x, z, 6 + Math.round(full * 14), { h: .8, color: [1.1, .72, .26], size: [.5, .35], speed: [3, 9], up: [3, 8], glow: .3 }); k.sparks(x, z, 28 * power, { speed: [7, 16], up: [1, 7], color: SUN, size: [.15, .02], ...(all ? {} : { dir: [dx, dz], arc: 1.5 }) });
    k.dust(x, z, 12, { r: 1.4, speed: 5, size: [1, 2.6] }); k.light(x, z, 10, [1.9 * power, 1.1 * power, .4], .3); k.shake(.3 * power + .1, x, z); if (all) k.view.pause?.(.04);
  } },
};

// ── 西瓜 ──
const DROP = { wait: .1, high: 6.5, rest: .09, lift: .2 }; // 普攻的貓掌：多快拍到、從多高落下、停多久、多快抽走
const catfist = {
  attack() {},
  fx: {
    'catfist.drop'(k, e) {
      const { x, z, r, stop } = e; let done = false; pawFall(k, { x, z, r: stop ? r * 1.1 : r, wait: DROP.wait }, DROP);
      k.play(.3, () => { if (done) return; done = true; pawHit(k, e, stop ? 1.5 : .75); if (stop) { k.flat(X(5), x, z, { size: [r * .9, r * 1.1], life: .7, fadeOut: .6, color: [1.3, 1.2, 1] }); motes(k, x, z, 10, { r, color: [1, .9, .4], look: FX.star, size: [.3, .6], up: [2, 5] }); } }, DROP.wait);
    },
    'catfist.tell'(k, e) { pawFall(k, e, { high: 15, rest: .22 }); },
    // 大巴掌：一掌拍下去，四周的風往中間捲
    'catfist.slam'(k, e) {
      const { x, z, r } = e; pawHit(k, e, 2); for (let i = 0; i < 3; i++) k.flat(FX.ring, x, z, { round: false, size: [r * (2.9 - i * .3), r * .7], delay: i * .07, color: [.8, .95, .7], alpha: .7, life: .34, fadeIn: .3 }); k.flat(D(7), x, z, { size: [r * 1.35, r * .5], spin: -9, life: .4, fadeIn: .2, fadeOut: .4, alpha: .8 });
      for (let i = 0; i < 14; i++) { const t = i / 14 * TAU + spread(-.1, .1), c = cos(t), s = sin(t), far = r * spread(1.1, 1.4), p = k.at(x + c * far, z + s * far, spread(.2, .9), .2); k.vfx.add({ look: FX2.dot, x: p.x, y: p.y, z: p.z, vx: -c * far * 3, vz: -s * far * 3, size: [.16, .04], wide: 9, mode: 3, color: JADE, alpha: .8, delay: i % 3 * .03, life: .28 }); if (i % 2) k.dust(x + c * r, z + s * r, 1, { speed: 1, size: [1, 2.2] }); }
    },
  },
};
const MELON = { size: 2.3, high: 5.5, fall: 17, life: 1, stain: 1.5 }, PULP = [1, .13, .1], TOP = 1.3; // 西瓜多大、從多高掉、碎塊掉多快、碎塊和汁留多久；TOP：找不到被砸的人時當作多高
// 砸開以後飛出去的：[哪一張圖, 多大, 往右多快, 往上多快, 轉多快]。前兩個是裂成兩半的
const PIECES = [[1, 2.2, -3.6, 4.6, 1.5], [2, 2.2, 3.6, 4.8, -1.5], [3, 1.3, -1.5, 6.4, 4], [4, 1.15, 2.1, 7, -5], [5, 1, .4, 7.8, 6]];
const crown = (k, { on }) => { const a = k.view.actors.map.get(k.view.sim.byId[on]); return a ? a.size * .6 + a.lift : TOP; }; // 被砸的人頭有多高
const lieflat = {
  // 躺著的時候墊一朵玉色的雲，旁邊一圈是會讓敵人沒力的範圍
  aura(k, a, dt) {
    const g = ease(a, 'flat', wears(a.u, 'lounge') ? 1 : 0, dt, 5); if (g < .03) return; const { time } = k.view, puff = 1 + sin(time * 1.7) * .035;
    stay.flat(k, FX.ring, a.x, a.z, { round: false, r: 3.9 * (.5 + .5 * g), color: JADE, alpha: .3 * g }); stay.face(k, D(3), a.x, a.z, { h: .12 + a.lift, near: 1, size: 2.3 * puff * (.4 + .6 * g), wide: 1.8, rot: sin(time * 1.1) * .03, alpha: .92 * g }); // 前面這朵蓋住椅腳
    stay.face(k, D(3), a.x, a.z, { h: 1 + a.lift, near: -.6, size: 5 * puff * (.4 + .6 * g), alpha: .8 * g }); every(a.soft, 'doze', .16, dt, () => motes(k, a.x, a.z, 1, { r: 3.4, color: JADE, up: [.5, 1.5], life: [.8, 1.4] }));
  },
  fx: {
    // 誰打牠，西瓜就掉在誰頭上
    'lieflat.tell'(k, e) { const { x, z, wait } = e, h = crown(k, e), lean = spread(-.6, .6); k.play(wait, p => k.prop('melon', 0, x, z + .15, { size: MELON.size, lift: h + MELON.high * (1 - p * p), turn: lean * (1 - p), seen: min(1, p * 8), shade: 1.1, solid: true })); },
    // 砸開：兩半往兩邊彈、碎塊和籽灑一地，地上留一灘紅的
    'lieflat.bonk'(k, e) {
      const { x, z, r } = e, h = crown(k, e);
      for (const [cell, size, right, up, spin] of PIECES) { const go = spread(.75, 1.2), side = spread(-.7, 1.1), tilt = spread(-.25, .25), end = (up + Math.sqrt(up * up + 2 * MELON.fall * h)) / MELON.fall; k.play(MELON.life, (p, t) => { const s = min(t, end); k.prop('melon', cell, x + right * go * s, z + .2 + side * s, { size, lift: h + up * s - MELON.fall * s * s / 2, turn: tilt + spin * s, seen: min(1, (1 - p) * 4), shade: size * .3, brief: true }); }); }
      k.face(FX.splash, x, z, { h: h + .5, near: 1.5, size: [1, 3.6], rot: random() * TAU, color: PULP, glow: .25, life: .26 }); k.flat(FX.splash, x, z, { round: false, y: .04, size: [r * 1.2, r * 2], rot: random() * TAU, color: [.62, .03, .04], alpha: .55, glow: 0, life: MELON.stain, fadeOut: .6 });
      k.sparks(x, z, 16, { h: h + .4, speed: [3, 10], up: [2, 8], color: PULP, size: [.24, .05], long: 3, glow: .2, life: [.25, .5] }); k.bits(FX2.dot, x, z, 9, { h: h + .4, speed: [2, 6], up: [3, 8], size: [.2, .17], color: [.015, .01, .012], life: [.5, .8] }); k.light(x, z, 5, [1.5, .5, .4], .16); k.shake(.1, x, z);
    },
  },
};

// ── 柯基犬 ──
const FULL = 8; // 跑幾步算滿（跟規則一樣）
const chaser = {
  attack() {},
  // 跑越遠，身後的火越長；跑滿了腳下亮一圈
  aura(k, a, dt) {
    const far = min(1, a.u.miles / FULL), g = ease(a, 'full', far >= 1 ? 1 : 0, dt, 12), { time } = k.view, { fx: dx, fz: dz } = a.u;
    if (g > .03) { stay.flat(k, C(2), a.x, a.z, { r: 1.35 + sin(time * 12) * .06, rot: time * 2, alpha: .8 * g }); stay.face(k, D(5), a.x + dx * .75, a.z + dz * .5, { h: .95 + a.lift, near: 1.5, size: 1.9 * g, ...heading(dx, dz), alpha: (.42 + sin(time * 14) * .1) * g }); }
    if (far < .2 || a.speed < 2) return;
    every(a.soft, 'dash', .05, dt, () => {
      const p = k.at(a.x - dx * .5 + spread(-.3, .3), a.z - dz * .4, a.lift + spread(.2, 1.3), .4); k.vfx.add({ look: FX2.dot, x: p.x, y: p.y, z: p.z, vx: -dx * 10, vz: -dz * 10, size: [.1, .02], wide: 10 + far * 12, mode: 3, color: WARM, alpha: .3 + far * .6, life: .2 });
      if (random() < far) k.lick(p.x, p.y, p.z, { size: [.9 * far, .2], color: [1, .5, .14], alpha: .7, life: spread(.18, .32), vy: .4, rot: k.aim(dx, dz) + PI / 2 });
    });
  },
  fx: {
    'chaser.leap'(k, e, a) { a.trail = wisps([1, .52, .16], { every: .014, left: e.big ? .3 : .18, size: [1.1, .25], h: [.3, 1.2] }); k.dust(e.x, e.z, e.big ? 8 : 4, { r: .3, speed: 3, size: [.6, 1.6] }); if (e.big) k.flat(C(7), e.x, e.z, { size: [.5, 2], life: .4, alpha: .8 }); },
    'chaser.bite'(k, e) {
      const { x, z, dx, dz, full: big } = e, side = dx < 0 ? -1 : 1;
      fly(k, D(5), x - dx * (1.2 + big), z - dz * (1.2 + big), dx, dz, { h: 1, near: 2, size: [2 + big * 1.6, 2.6 + big * 2.2], speed: 7 + big * 5, life: .19, fadeOut: .4, color: [1.45, 1.25, 1.15] }); k.face(C(3), x, z, { h: .95, near: 2.1, size: [2.5 + big * 1.6, 1 + big * .5], life: .17, delay: .07, fadeOut: .5, wide: side });
      k.sparks(x, z, 7 + big * 12, { h: .9, dir: [dx, dz], arc: 2, speed: [4, 10 + big * 5], up: [1, 5], color: WARM }); if (big < .8) return;
      k.flat(C(2), x, z, { size: [.6, 2.2], life: .36 }); k.light(x, z, 6, [2.2, 1.2, .45], .24); k.dust(x, z, 5, { speed: 3 }); k.shake(.15, x, z);
    },
  },
};
// 頭條：頭上飄著一張頭版，隔著一群怪也看得出該打誰。倒了，報紙就攤開拍著翅膀飛到下一條頭上
const NEWS = { size: 1.35, bob: .1, fly: 2.1 };
const clear = (own, b) => own && b.z > own.z ? max(0, min(1, hypot(b.x - own.x, (b.z - own.z) * .55) / .5 - 1.6)) : 1; // 貼在自己前面的敵人，頭上那張縮起來，不蓋住自己
const special = { aura(k, a, dt, sim) {
  const { time, actors } = k.view, own = actors.mine();
  for (const f of sim.foes) {
    const b = !f.gone && f.buffs.some(o => o.id === 'scoop' && o.source === a.u.id) && actors.map.get(f.id), room = b ? clear(own, b) : 0; if (room < .15) continue;
    k.prop('news', 0, b.x, b.z + .05, { size: NEWS.size * room, lift: b.lift + b.size * .88 + sin(time * 5) * NEWS.bob, turn: sin(time * 3.1 + b.x) * .16, glow: .2, solid: true });
  }
}, fx: { 'special.pop'(k, e, a) {
  const { x, z, x1, z1 } = e; if (few(k, 'pop', 2, .3)) { k.flat(C(7), x, z, { size: [.6, 2.6], life: .45, alpha: .9 }); k.face(C(6), x, z, { h: 1.2, near: 1.6, size: [1.2, 3.2], life: .34, fadeOut: .5 }); k.stand(C(5), x, z, { size: [1.6, 4], forward: -.3, life: .5, fadeOut: .6, alpha: .8 }); motes(k, x, z, 12, { r: 2, color: WARM, up: [2, 5] }); k.light(x, z, 6, [2, 1.2, .5], .35); } // 一次倒一片的時候只亮兩個，其他的只飛報紙
  if (x1 === undefined) return; const spin = x1 < x ? 1 : -1, far = hypot(x1 - x, z1 - z);
  k.play(.27, p => k.prop('news', 1, x + (x1 - x) * p, z + (z1 - z) * p, { size: NEWS.fly, lift: .5 + sin(p * PI) * (1 + far * .25), turn: spin * (.35 - p * .7), squash: sin(p * PI * 5) * .22, seen: min(1, p * 9), glow: .35, solid: true, brief: true })); k.play(.27, p => { if (random() < .7) k.lick(x + (x1 - x) * p, 1.4 + sin(p * PI) * (1 + far * .25), z + (z1 - z) * p, { size: [.7, .2], color: WARM, life: .25, vy: 0 }); });
} } };

export const BRAWL = { blood, onslaught, lionclaw, unmoved, catfist, lieflat, chaser, special };
