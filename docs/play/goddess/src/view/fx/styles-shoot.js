// 流派的特效：孫尚香、米菈、諸葛亮。沒寫到的照原本那位的。
import { near } from '../../sim/math.js';
import { footing } from '../land.js';
import { FX2, look, spread, TAU } from './kit.js';
import { drop, ease, every, few, fly, heading, kick, motes, pointing, slash, stay, unit } from './parts.js';
import { MIRA } from './mira.js';
import { SHANGXIANG } from './shangxiang.js';
import { leaves } from './zhuge.js';
const S = i => look('shangxiang', i), M = i => look('mira', i), G = i => look('zhuge', i), Y = i => look('style', i), D = i => look('deck', i);
const FIRE = [1, .5, .16], GOLD = [1, .78, .34], WIND = [.42, 1, .72], SUIT = [[.66, .4, 1], [1, .3, .56], [1, .74, .26]], { abs, cos, hypot, max, min, PI, random, sin } = Math; // SUIT：黑桃紫、紅心桃紅、方塊金

// 箭和牌插在敵人身上，跟著他動，過一下才不見。一個人身上最多插三支。(x, z)：從哪一側射進來；draw 收到插在哪裡、朝哪邊、還剩多濃
const PINS = 3;
function stick(k, a, x, z, h, life, draw) {
  const { time } = k.view; a.pins = (a.pins ?? []).filter(t => t > time); if (a.pins.length >= PINS) return; a.pins.push(time + life);
  const [dx, dz] = unit(a.x - x, a.z - z), ox = spread(-.18, .18) * a.size, up = h - a.lift + spread(-.2, .2) * a.size; k.play(life, p => { if (!a.dead) draw(a.x + ox - dx * .5, a.z - dz * .5, up + a.lift, dx, dz, min(1, (1 - p) * 4)); });
}

// ── 孫尚香 ──
const rapid = {
  hit(k, x, z, h, crit, a, by) { SHANGXIANG.hit(k, x, z, h, crit); if (by) stick(k, a, x, z, h, .5, (px, pz, up, dx, dz, seen) => stay.face(k, S(0), px, pz, { h: up, near: 1.5, size: 1.9, rot: k.aim(dx, dz), color: [1.2, .95, .8], alpha: seen })); },
  // 邊跑邊射：腳邊一路掉火星
  aura(k, a, dt) { if (a.speed < 2) return; const { fx: dx, fz: dz } = a.u; every(a.soft ??= {}, 'step', .055, dt, () => { k.lick(a.x + spread(-.35, .35), footing(a.x, a.z) + spread(.05, .5), a.z + spread(-.2, .3), { size: [.7, .15], color: [1, .42, .12], alpha: .75, life: spread(.22, .4), vy: 1 }); if (random() < .35) k.sparks(a.x - dx * .3, a.z - dz * .3, 1, { h: .3, speed: [1, 3], up: [1, 3], color: FIRE }); }); },
  // 一支一支拖著長長的紅金色尾巴，連起來像一條線。站住射的比較重：箭大一號，尾巴又粗又亮
  shots: { swift: { draw(k, s) {
    const rot = k.aim(s.dx, s.dz), show = min(1, s.t * 16), big = s.big ? 1.45 : 1; stay.face(k, FX2.jet, s.x - s.dx * 1.5 * big, s.z - s.dz * 1.5 * big, { h: 1.12, near: 1.5, size: s.big ? 1.5 : .8, wide: 4.6, rot, color: s.big ? [1.9, .95, .34] : [1.5, .55, .16], alpha: .9 * show }); stay.face(k, S(0), s.x, s.z, { h: 1.12, near: 1.7, size: 3 * big, rot, color: s.big ? [2, 1.65, 1.35] : [1.6, 1.35, 1.2] });
    if (s.big) s.trail('lick', FIRE, 1, .24, .8); else s.trail(FX2.dot, FIRE, .5, .2, .75);
  } }, firebird: { draw(k, s) {
    const grow = min(1, .4 + s.t * 5), flap = sin(s.t * 26); stay.face(k, S(1), s.x, s.z, { h: 1.35 + flap * .1, near: 1.7, size: 4.4 * grow * (1 + flap * .05), ...heading(s.dx, s.dz), color: [1.55, 1.3, 1.15] }); stay.face(k, FX2.dot, s.x, s.z, { h: 1.2, size: 4.4 * grow, color: FIRE, alpha: .3 }); s.trail('lick', [1, .4, .11], 1.6, .36, .85);
  } } },
  fx: { 'rapid.bird'(k, e, a) { const { dx, dz } = e, { x, z } = a; slash(k, S(6), x, z, dx, dz, { reach: 3.2, near: 2, life: .24, arc: .4, color: [1.5, 1.3, 1.15] }); k.sparks(x + dx, z + dz, 12, { dir: [dx, dz], arc: 1, speed: [7, 15], color: FIRE }); k.light(x + dx, z + dz, 6, [2.1, 1, .35], .22); k.shake(.08, x, z); } },
};
// 著火的敵人下半身包著一團火，一眼就看得出誰能引爆；倒下就炸開
const BLAZE = { tall: .95, most: 3, low: .4, flips: 9 }; // 火是身高的幾倍、最高多高、離地多高（身高的幾倍）、一秒換幾次樣子
export function burning(k, a, dt) {
  const { time } = k.view, g = ease(a, 'lit', 1, dt, 12), tall = min(BLAZE.most, a.size * BLAZE.tall) * g, step = Math.floor(time * BLAZE.flips + a.x * 7);
  stay.flat(k, FX2.dot, a.x, a.z, { r: tall * .8, color: [1, .34, .08], alpha: .55 * g });
  stay.face(k, look('lubu', 5), a.x, a.z, { h: a.lift + a.size * BLAZE.low, near: .9, size: tall * (1 + sin(time * 13 + a.x * 5) * .07), wide: step % 2 ? 1 : -1, color: [1.35, .85, .5], alpha: .88 * g });
  every(a.soft, 'fire', .16, dt, () => k.lick(a.x + spread(-.3, .3) * a.size, footing(a.x, a.z) + a.lift + a.size * spread(.3, .8), a.z + .25, { size: [.5 * a.size, .15], color: [1, .36, .1], life: spread(.24, .42), vy: 1.7 }));
}
const wildfire = { fx: { 'wildfire.blast'(k, e) {
  const { x, z, r } = e, full = few(k, 'blast', 2, .16); if (!full && !few(k, 'puff', 4, .16)) return; // 一連串一起炸的時候，後面的只畫小火球，再多就不畫了
  k.face(S(3), x, z, { h: 1, near: full ? 2 : -.4, size: full ? [r * .7, r * 1.8] : [r * .4, r * 1.1], rot: random() * TAU, spin: 1.5, life: full ? .26 : .2, fadeOut: .7, color: [1.15, .86, .68] }); if (!full) return; k.flat(S(5), x, z, { size: [r * .3, r * 1.08], rot: random() * TAU, life: .32, fadeOut: .7 });
  k.stand(look('lubu', 5), x, z, { size: [r * .6, r * 1.3], forward: -.2, life: .34, fadeOut: .6 }); k.flat(FX2.crack, x, z, { round: false, y: .04, size: [r * 1.5, r * 1.6], rot: random() * TAU, color: [1, .3, .08], alpha: .55, life: .9, fadeOut: .8 });
  k.sparks(x, z, 14, { h: .6, speed: [5, 13], up: [2, 8], color: FIRE, size: [.14, .02] }); k.dust(x, z, 6, { r: .8, speed: 4, size: [.8, 2.2] }); k.light(x, z, r * 2.4, [2.4, 1.1, .4], .26); k.shake(.13, x, z);
} } };

// ── 米菈 ──
// 立著的一張牌：spin 給的時候像翻牌一樣左右翻。牌面本來就很白，再加亮會糊成一塊；翻到只剩一條邊的就不用畫
const FACE = [.86, .78, .84], EDGE = .12;
const card = (k, suit, x, z, { size = 1, rot = 0, spin, wide = spin === undefined ? 1 : .42 + .58 * abs(cos(spin)), ...more } = {}) => { if (wide > EDGE) stay.face(k, D(suit), x, z, { size, rot, wide, color: FACE, glow: .06, ...more }); };
const CLEAR = 3.2, SHUT = .74; // 大獎的牌離她至少多遠；開獎的牌演到幾成開始收
const edge = p => p < SHUT ? 1 : max(.03, cos((p - SHUT) / (1 - SHUT) * PI / 2)); // 收的時候翻到只剩一條邊。慢慢淡掉會變成一塊半透明的方框
const dealer = {
  // 打中了，那張牌插在他身上
  hit(k, x, z, h, crit, a, by) { MIRA.hit(k, x, z, h, crit); const suit = by?.hand.at(-1); if (suit !== undefined) stick(k, a, x, z, h, .42, (px, pz, up, dx, dz, seen) => card(k, suit, px, pz, { h: up, near: 1.6, size: 1.9, rot: k.aim(dx, dz) + PI / 2, alpha: seen })); },
  // 手上湊到哪幾張，就飄在她肩後；出老千的時候三張一樣的牌繞著她轉
  aura(k, a, dt) {
    const { u } = a, { time } = k.view, side = -(a.face ?? 1), hot = ease(a, 'cheat', u.rigged > 0 ? 1 : 0, dt, 9); if (hot > .04) a.soft.suit = u.rigged ? u.suit : a.soft.suit;
    for (let i = 0; i < 2; i++) { const got = u.hand[i], g = ease(a, 'hand' + i, got === undefined ? 0 : 1, dt, 14); if (got !== undefined) a.soft['suit' + i] = got; if (g > .05) card(k, a.soft['suit' + i], a.x + side * (1.05 + i * .42), a.z - .1, { h: 1.6 + a.lift + i * .16 + sin(time * 3 + i) * .06, near: 1.3, size: 1.5 * g, rot: side * (-.2 - i * .24), alpha: g }); }
    if (hot > .04) for (let i = 0; i < 3; i++) { const t = time * 5 + i * TAU / 3, s = sin(t); card(k, a.soft.suit, a.x + cos(t) * 1.45, a.z + s * .9, { h: 1.15 + a.lift, near: s > 0 ? 1.7 : -.6, size: 1.7 * hot, spin: t * 1.5, alpha: hot }); }
  },
  shots: { suit: { draw(k, s) { const c = SUIT[s.suit ?? 0]; card(k, s.suit ?? 0, s.x, s.z, { h: 1.15, near: 1.6, size: 2.3, rot: s.t * 17 }); stay.face(k, FX2.dot, s.x, s.z, { h: 1.1, size: 2.6, color: c, alpha: .34 }); s.trail(FX2.dot, c, .7, .26, .85); } } },
  fx: {
    'dealer.q'(k, e, a) { const { x, z } = a, c = SUIT[e.suit]; k.face(M(1), x, z, { h: 1.3, near: -.5, size: [1.6, 4.6], life: .34, fadeOut: .6 }); k.flat(M(6), x, z, { size: [.7, 2.8], spin: 4, life: .5 }); k.sparks(x, z, 16, { speed: [4, 10], up: [2, 7], color: c }); motes(k, x, z, 8, { r: 1.6, color: c }); k.light(x, z, 6, c.map(n => n * 2), .4); k.play(.5, p => { for (let i = 0; i <= e.n; i++) card(k, e.suit, x + (i - e.n / 2) * 1.1, z, { h: 2.4 + p * 1.1, near: 1.8, size: 2.6 * min(1, p * 5), wide: p < SHUT ? .42 + .58 * abs(cos(p * 7)) : edge(p) * (.42 + .58 * abs(cos(SHUT * 7))), rot: -(i - e.n / 2) * .24 }); }); },
    // 沒湊到：三張牌掉到地上
    'dealer.fold'(k, e, a) { for (let i = 0; i < 3; i++) k.vfx.add({ look: D(i), x: a.x - (a.face ?? 1) * (1 + i * .2), y: 1.7, z: a.z, vx: spread(-2, 2), vy: spread(1, 2.6), vz: spread(-.4, 1), g: 11, rot: random() * TAU, spin: spread(-7, 7), size: [1.05, .9], color: [.55, .52, .6], glow: .2, floor: true, life: .6, fadeOut: .5 }); },
    // 開獎：兩張一樣只炸一下，三張一樣三張大牌從天上砸下來，金幣噴一地
    'dealer.win'(k, e, a) {
      const { r, big, suit } = e, c = SUIT[suit], rich = 1 + (e.bet ?? 0) * .08, [ax, az] = unit(e.x - a.x, e.z - a.z), off = big ? max(0, CLEAR - hypot(e.x - a.x, e.z - a.z)) : 0, x = e.x + ax * off, z = e.z + az * off; // 目標貼在她身上時，牌往外挪一點，不要蓋住她
      k.flat(M(6), x, z, { size: [r * .3, r * 1.06], rot: random() * TAU, life: .42 }); k.face(M(1), x, z, { h: 1.1, near: 1.9, size: [r * .5, r * 1.5], rot: random() * TAU, life: .3, fadeOut: .6 });
      k.play(big ? .54 : .4, (p, t) => { for (let i = big ? -1 : 0; i <= (big ? 1 : 0); i++) { const d = drop(t - abs(i) * .05, { time: .13, high: 5 }); card(k, suit, x + i * 1.6, z + .1, { h: (big ? 1.7 : 1.3) - abs(i) * .2 + d.lift, near: 2.2 - abs(i) * .1, size: (big ? 2.9 * rich : 2.2) * (1 + d.squash), wide: edge(p), rot: -i * .3, alpha: d.seen }); } });
      k.sparks(x, z, big ? 24 : 9, { h: .8, speed: [4, big ? 14 : 9], up: [2, 7], color: c }); k.light(x, z, r * 2.6, c.map(n => n * 2.2), .32); k.shake(big ? .26 * rich : .1, x, z); if (!big) return;
      for (let i = 0; i < 6 * rich; i++) k.face(M(3), x + spread(-r, r) * .6, z + spread(-r, r) * .4, { h: spread(.8, 2.8), near: 2.3, size: [1, 2.8], delay: .1 + random() * .14, life: .4 }); k.sparks(x, z, 20, { h: .8, speed: [3, 9], up: [5, 11], color: GOLD, size: [.17, .04], long: 2, life: [.4, .8] }); k.dust(x, z, 8, { r: 1.2, speed: 4.4 });
    },
  },
};
// 牌和牌之間拉一條線：看得出踩一張會炸到哪裡
const THREAD = 4;
const snare = { aura(k, a, dt, sim) {
  const mine = sim.zones.filter(o => o.k === 'trapcard' && o.src === a.u.id && !o.used), { time } = k.view, y = .09;
  for (const [i, p] of mine.entries()) for (const q of mine.slice(i + 1)) {
    if (q.i !== p.i + 1 && !(p.i === 0 && q.i > 2) || !near(p, q.x, q.z, THREAD)) continue; const dx = q.x - p.x, dz = q.z - p.z, l = hypot(dx, dz), age = min(1, (sim.tick - q.born) / 20);
    stay.flat(k, FX2.jet, (p.x + q.x) / 2, (p.z + q.z) / 2, { y, round: false, r: .17, wide: l / .34, rot: k.turn(dx, dz), color: [1, .3, .62], alpha: (.34 + sin(time * 4 + i) * .12) * age });
  }
} };

// ── 諸葛亮 ──
const BOW = { h: 1.2, side: .6, ahead: .5, size: 2.35, long: 1.15 }; // 身邊那把連弩：多高、離身體多遠、往前多少、多大、從正中到弩口多長
const repeater = {
  // 裝了箭的時候弩身發亮，空了就暗下來
  aura(k, a, dt) {
    const [dx, dz] = pointing(a, dt), back = kick(a, dt, 13), { time } = k.view, way = heading(dx, dz), flip = way.wide, lit = ease(a, 'load', a.u.bolts > 0 ? 1 : 0, dt, 9), side = dx >= 0 ? 1 : -1;
    const x = a.x - dz * side * BOW.side + dx * (BOW.ahead - back * .42), z = a.z + abs(dx) * BOW.side + dz * (BOW.ahead - back * .42), h = BOW.h + a.lift + sin(time * 3) * .05;
    k.carry(a, 'objects-c', 0, x, z, { size: BOW.size, lift: h - BOW.size * .42, face: flip, turn: way.rot + back * .18 * flip, seen: .72 + lit * .28, glow: .08 + lit * .28 + back * .5, shade: .5 }); if (lit > .1) stay.face(k, FX2.dot, x, z, { h, near: 1, size: 2.4, color: WIND, alpha: .22 * lit });
    if (a.u.bolts > 0) every(a.soft, 'leaf', .2, dt, () => motes(k, x, z, 1, { r: .8, h: h - .4, color: WIND, up: [.6, 1.6] }));
  },
  // big：最後補的那支，又大又亮，拖著一道風
  shots: { jade: { draw(k, s, dt) {
    const way = k.aim(s.dx, s.dz), show = min(1, s.t * 14); if (s.big) { stay.face(k, FX2.jet, s.x - s.dx * 2.6, s.z - s.dz * 2.6, { h: 1.2, near: 1.5, size: 2.6, wide: 3.2, rot: way, color: [.12, 1.1, .62], alpha: show }); stay.face(k, G(0), s.x + s.dx * 1.2, s.z + s.dz * 1.2, { h: 1.2, near: 1.6, size: 4.2, rot: way, color: [.5, 1.2, .8], alpha: .8 * show }); every(s, 'gust', .02, dt, () => leaves(k, s.x, s.z, 2, 1)); }
    stay.face(k, Y(4), s.x, s.z, { h: 1.15, near: 1.7, size: s.big ? 7 : 2.6, rot: way, color: s.big ? [1.15, 1.2, 1.1] : [1.35, 1.3, 1.25] }); s.trail(FX2.dot, WIND, s.big ? 1.5 : .5, s.big ? .34 : .2, .7);
  } } },
  fx: {
    'repeater.shoot'(k, e, a) { a.kicked = 0; const [dx, dz] = [a.u.fx, a.u.fz], side = dx >= 0 ? 1 : -1, x = a.x - dz * side * BOW.side * .6 + dx * (BOW.ahead + BOW.long), z = a.z + abs(dx) * BOW.side * .6 + dz * (BOW.ahead + BOW.long); k.face(G(4), x, z, { h: BOW.h, near: 1.8, size: [.7, 1.8], rot: random() * TAU, life: .13 }); k.sparks(x, z, 6, { h: BOW.h, dir: [dx, dz], arc: .7, speed: [7, 14], up: [0, 2], color: WIND }); },
    'repeater.q'(k, e, a) { const { x, z } = a; const long = .3 + e.n * .06; k.flat(G(5), x, z, { size: [1.4, 3.2], spin: 9, life: long, fadeOut: .4, color: [.7, 1, .82] }); k.flat(G(2), x, z, { size: [.8, 2.6], spin: 3, life: long, fadeOut: .5, color: [.8, .95, .8] }); leaves(k, x, z, 4 + e.n, 1.6); k.light(x, z, 8, [.8, 2.2, 1.4], long); k.shake(.05 + e.n * .012, x, z); },
    'repeater.lance'(k, e, a) { a.kicked = 0; const { dx, dz } = e, x = a.x + dx * 1.4, z = a.z + dz * 1.4; k.face(G(4), x, z, { h: BOW.h, near: 1.9, size: [1.4, 4], rot: random() * TAU, life: .2 }); k.flat(G(5), a.x, a.z, { size: [.8, 3], spin: 7, life: .3 }); k.sparks(x, z, 18, { h: BOW.h, dir: [dx, dz], arc: .9, speed: [9, 18], up: [0, 3], color: WIND }); k.light(x, z, 8, [.9, 2.6, 1.6], .26); k.shake(.2, a.x, a.z); },
  },
};
const eightgates = {
  // 站在自己的陣裡：腳下八片風刃一直轉
  aura(k, a, dt, sim) {
    const home = sim.zones.some(o => o.k === 'bagua' && o.src === a.u.id && !o.dead && near(a.u, o.x, o.z, o.r + .3)), g = ease(a, 'gates', home ? 1 : 0, dt, 8), { time } = k.view; if (g < .04) return;
    stay.flat(k, D(7), a.x, a.z, { y: .12, r: 2 * (.4 + .6 * g), rot: time * 4.4, alpha: .9 * g }); stay.flat(k, D(7), a.x, a.z, { y: .5, r: 1.5 * (.4 + .6 * g), rot: -time * 6, alpha: .5 * g }); every(a.soft, 'gale', .09, dt, () => leaves(k, a.x, a.z, 1, 1.6));
  },
  shots: { blade: { draw(k, s) { const show = min(1, s.t * 9, (s.life - s.t) * 8); stay.face(k, G(0), s.x, s.z, { h: .95, near: 1.4, size: 2.3 * min(1, .5 + s.t * 5), rot: k.aim(s.dx, s.dz), color: [.75, 1.15, .9], alpha: .92 * show }); s.trail(FX2.dot, WIND, .5, .18, .5 * show); } } },
  fx: { 'eightgates.burst'(k, e, a) { const { x, z } = a; k.flat(D(7), x, z, { y: .14, size: [1, 3.4], rot: e.spin, spin: 7, life: .34, fadeOut: .6, color: [1.3, 1.25, 1.2] }); k.flat(G(5), x, z, { size: [.6, 2.6], spin: 6, life: .4, alpha: .7 }); k.light(x, z, 6, [.6, 1.7, 1.1], .22); k.shake(.05, x, z); } },
};

export const SHOOT = { rapid, wildfire, dealer, snare, repeater, eightgates };
