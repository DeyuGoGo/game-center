// 大家共用的效果：打到、補血、升級、倒下、夜燈的光。
import { FX, FX2, look, spread, TAU } from './kit.js';
import { motes, stay } from './parts.js';
const READ = { come: .42, stay: .85, sink: .26, far: 16, flip: .1, wide: 1.34 }, WHITE = [1, 1, 1], LILAC = [.80, .68, 1.2], O = i => look('common', i), M = i => look('moon', i), { max, min, random } = Math, swell = p => 1 - (1 - p) ** 2;
// READ：讀書時書飛過來、停在頭上、收進身上各幾秒；離書架太遠就直接從頭上落下來。flip：闔著的轉成一條邊、再翻開各幾秒；wide：翻開的那張圖要放大多少，書才會一樣高
// 小兵倒下時掉什麼：哪一張小碎片、幾片、是不是重的（重的直接掉地上彈一下，輕的慢慢飄）、染成什麼顏色
const SHED = { sparrow: ['plume', 5, false, [1, .80, .58]], woodpecker: ['plume', 5, false, [1, .46, .38]], crane: ['plume', 5], goose: ['plume', 9], crow: ['inky', 5], penguin: ['navy', 5], mosquito: ['wing', 2], cicada: ['wing', 4], cricket: ['wing', 2], drumfrog: ['leaf', 4], beetle: ['shell', 5, true], scarecrow: ['straw', 6, true], snowman: ['snow', 7, true], yeti: ['wool', 9], reindeer: ['fur', 5], boar: ['fur', 6] };
function shed(k, { x, z, size, u }) {
  const [piece, n, heavy, dye = WHITE] = SHED[u.type] ?? []; if (!piece) return; const p = k.at(x, z, size * .45, .6), big = .62 * Math.sqrt(size / 1.6);
  for (let i = 0; i < n; i++) {
    const a = random() * TAU, v = spread(1, 3.2), way = heavy ? { g: 13, drag: .8, spin: spread(-9, 9), life: spread(.6, .95) } : { g: 4.2, drag: 2.4, spin: spread(-3.4, 3.4), life: spread(.7, 1.15) };
    k.vfx.add({ look: piece, x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: spread(2.4, 4.8), rot: random() * TAU, size: [big * spread(.7, 1.1), big * .7], color: k.view.tint.map((c, j) => c * dye[j]), glow: 0, floor: true, fadeOut: .5, ...way });
  }
}

export const COMMON = {
  tint: [1, .9, .7],
  hit(k, x, z, h, crit) { k.face(O(7), x, z, { h, size: crit ? [1.2, 2.4] : [.7, 1.5], rot: random() * TAU, color: [1.1, 1, .85], life: .15, alpha: .9 }); },
  // 每次打到都有的火花，順著打的方向噴
  impact(k, x, z, h, dir, tint, power) { k.sparks(x, z, 4 + Math.round(power * 6), { h, dir, arc: 1.5, speed: [3, 9 + power * 4], up: [0, 4], color: tint, size: [.10, .02], long: 8, life: [.12, .3] }); },
  heal(k, a, n) {
    const { x, z } = a, big = min(1.6, .8 + n / 220);
    k.play(.7, p => stay.stand(k, O(5), a.x, a.z, { size: (1.5 + 1.2 * swell(p)) * big, forward: -.15, alpha: .8 * min(1, p / .12, (1 - p) / .6), color: [.72, .95, .7] })); // 畫在人後面，臉才看得到。人在走，光也跟著走
    for (let i = 0; i < 6; i++) k.vfx.add({ look: FX.twinkle, x: x + spread(-.7, .7), y: spread(.1, .8), z: z + spread(-.3, .5), vy: spread(1, 2.6), size: [.42, .1], color: [.6, 1, .5], life: spread(.4, .8), delay: random() * .2 });
  },
  shield(k, a, color = [1, .86, .5]) { k.play(.6, p => stay.face(k, FX.bubble, a.x, a.z, { h: a.size * .5 + a.lift, near: .8, size: a.size * (.8 + .7 * swell(p)), color, alpha: .5 * min(1, (1 - p) / .9) })); }, // 跟著人走，衝出去時才不會留在原地
  level(k, a) {
    k.play(1.1, p => stay.stand(k, O(4), a.x, a.z, { size: 3 + 3 * swell(p), forward: -.3, alpha: min(1, p / .08, (1 - p) / .5) })); k.flat(FX.ring, a.x, a.z, { round: false, size: [1, 5], color: [1, .8, .35], life: .6 });
    k.light(a.x, a.z, 6, [2.6, 1.8, .7], .8);
  },
  // 讀書：那本書從床邊的書架飛過來，停在頭上翻開，再收進身上。from：書架在哪
  read(k, a, cell, color, from) {
    const { come, stay: rest, sink, flip, wide } = READ, far = Math.hypot(a.x - from.x, a.z - from.z) > READ.far, soft = color.map(c => .3 + c * .5), turn = far ? 0 : a.x < from.x ? TAU : -TAU;
    const mark = a.reading = {}; let shut = come + rest; // 又讀了下一本：手上這本馬上收起來，兩本才不會疊在一起
    k.play(come + rest + sink, (_, t) => {
      if (a.reading !== mark) shut = min(shut, max(t, come)); if (t >= shut + sink) return;
      const go = swell(min(1, t / come)), end = max(0, (t - shut) / sink) ** 2, high = a.size * 1.06 + 2.5 + a.lift + Math.sin(t * 4) * .06, x = far ? a.x : from.x + (a.x - from.x) * go, z = far ? a.z : from.z + (a.z - from.z) * go, up = (far ? high + (1 - go) * 1.6 : from.lift + (high - from.lift) * go + Math.sin(go * Math.PI) * 1.5) * (1 - end) + a.size * .5 * end;
      const size = (.95 + .75 * go) * (1 - .72 * end), on = min(1, t / come), at = k.at(x, z, up, .2), lit = go * go * (1 - end);
      k.vfx.once({ look: FX.glow, ...at, size: 3.3 * on * (1 - end * .5), color: soft, alpha: .34 * on }); const show = (sheet, face, big = 1) => k.prop(sheet, cell, x, z + .15, { size: size * big, lift: up - size * big * .42, face, turn: turn * (1 - go) + Math.sin(t * 3.2) * .05 * go, seen: min(1, t * 9), glow: .12 + lit * .1, solid: true });
      const spin = (t - come) / flip; if (spin < 1) show('books', spin < 0 ? 1 : max(.04, 1 - spin)); else { const o = min(1, (spin - 1) / 1.4); show('pages', max(.04, 1 - (1 - o) ** 3 * Math.cos(o * 4.4)), wide); }
      if (lit > .1) stay.stand(k, O(4), a.x, a.z, { size: 3.6, forward: -.3, alpha: .5 * lit, color: soft });
    });
    for (let i = 0; i < 18; i++) { const side = spread(-.7, .7), p = k.at(a.x + side, a.z, a.size * 1.06 + spread(.6, 1.2), .9); k.vfx.add({ look: FX.twinkle, x: p.x, y: p.y, z: p.z, vx: -side * 1.4, vy: spread(-3.6, -2.2), size: [.62, .16], color: color.map(c => c * 1.4), life: spread(.45, .75), delay: come + i * rest / 18 }); }
    const done = come + rest + sink * .8; k.flat(FX.ring, a.x, a.z, { round: false, size: [1, 5], color, life: .6, delay: done }); k.play(.6, (p, t, dt) => { if (t < dt * 1.01) { k.light(a.x, a.z, 7, color.map(c => c * 2.2), .7); k.sparks(a.x, a.z, 14, { h: a.size * .5, speed: [3, 7], up: [2, 6], color }); } }, done);
  },
  shed,
  // 小兵倒下：一陣煙，掉羽毛、毛絮，再跳出金幣
  poof(k, a) {
    const { x, z, size } = a, big = size / 1.6;
    k.dust(x, z, 7 + a.u.tier * 3, { r: size * .22, size: [size * .4, size * .95], color: k.ground(x, z).map(c => c * 1.08), alpha: .5, speed: 1.6 * big, up: 1.3, life: [.3, .62] });
    k.face(O(7), x, z, { h: size * .4, size: [size * .5, size * 1.4], rot: random() * TAU, life: .16, color: [1, .9, .7] });
    shed(k, a);
  },
  coins(k, x, z, n) { for (let i = 0; i < n; i++) k.vfx.add({ look: O(6), x, y: .7, z, vx: spread(-1.6, 1.6), vy: spread(3, 5), vz: spread(-1, 1), g: 14, size: [.8, .8], rot: random() * TAU, spin: spread(-5, 5), life: .55, fadeOut: .3, floor: true }); },
  noise(k, x, z) { const rot = spread(-.5, .5), at = { h: 2.3, near: 5 - z * .4, life: .42, fadeOut: .4 }; k.face(FX.glow, x, z, { ...at, size: [1.6, 3.8], color: [1, .40, .14], alpha: .6 }); for (const [size, color, delay] of [[[2, 4.4], [1.25, .6, .5], 0], [[1, 2.5], [1.5, 1.05, .6], .05]]) k.face(M(7), x, z, { ...at, size, rot, color, delay, glow: 0 }); },
  // 女神翻身：被子一掀，一圈風往外掃，雲絮和羽毛跟著飛出去
  toss(k, r) {
    k.flat(FX.ring, 0, 0, { round: false, size: [8, r * 2.1], color: [.60, .44, .95], life: .5, fadeOut: .5, delay: .04 }); k.flat(FX.ring, 0, 0, { round: false, size: [6, r * 1.7], color: [.85, .56, .22], life: .6, fadeOut: .5, delay: .12 });
    for (let i = 0; i < 26; i++) {
      const a = (i + random() * .7) / 26 * TAU, c = Math.cos(a), s = Math.sin(a), v = spread(9, 15), big = spread(1.3, 2.5); k.vfx.add({ look: FX2.puff, x: c * 4.6, y: .5, z: 1 + s * 3.6, vx: c * v, vz: s * v, vy: spread(.4, 1.8), drag: 2.1, rot: random() * TAU, spin: spread(-2, 2), size: [big * .6, big], color: [.94, .9, 1.08], alpha: .62, glow: 0, life: spread(.55, .95), fadeOut: .6, delay: .05 });
      if (i % 2) k.vfx.add({ look: M(1), x: c * 3.4, y: spread(1.6, 3), z: 1 + s * 2.6, vx: c * v * .55, vz: s * v * .55, vy: spread(3, 6.5), g: 6, drag: 1.5, rot: random() * TAU, spin: spread(-4, 4), size: [2, 1.6], life: spread(1.1, 1.9), fadeOut: .35, delay: .08, floor: true });
    }
    motes(k, 0, 1, 26, { r: 5.5, color: [1.2, .95, .6], up: [2, 7], size: [.2, .5], life: [.5, 1.2] }); k.light(0, 2, 17, [1.9, 1.5, 2.5], .7, 2.4); k.stage.shake(.32);
  },
  // 燈重新點亮
  relit(k, x, z) { k.face(M(4), x, z, { h: 3.4, near: 1.2, size: [2, 6], life: .8, fadeOut: .6 }); k.flat(FX.ring, x, z, { round: false, size: [1.2, 9], color: [1, .78, .36], life: .7 }); k.light(x, z, 11, [3, 2.1, .9], 1); motes(k, x, z, 18, { r: 2.2, up: [1.5, 5], size: [.2, .5], life: [.6, 1.4] }); },
  revive(k, x, z) { k.stand(O(4), x, z, { size: [4, 7.5], forward: -.35, life: 1.3, fadeOut: .5 }); k.light(x, z, 8, [2.6, 2, 1], .9); },
  // 站著傳送回家：光柱慢慢長高，小光點往上飄
  homing(k, a, p) {
    stay.flat(k, M(2), a.x, a.z, { r: 1.7 + p * .5, rot: p * .6, alpha: min(1, p * 5) }); stay.stand(k, M(3), a.x, a.z, { size: 3 + p * 3.6, forward: -.3, alpha: .2 + p * .8 });
    if (random() < .3 + p * .4) motes(k, a.x, a.z, 1, { r: 1.3, color: LILAC, up: [1.6, 4 + p * 3], size: [.16, .4] });
  },
  // 傳走、傳到的那一下
  warp(k, x, z) { k.stand(M(3), x, z, { size: [6.6, 9], life: .6, fadeOut: .7 }); k.flat(M(2), x, z, { size: [2.2, 3], life: .7, fadeOut: .6 }); k.flat(FX.ring, x, z, { round: false, size: [1.2, 6], color: LILAC, life: .45 }); k.light(x, z, 8, [1.5, 1.1, 2.8], .5); motes(k, x, z, 14, { r: 1.2, color: LILAC, up: [3, 8], size: [.2, .5] }); },
  // 天使之翼：倒下的地方亮起來，羽毛慢慢飄下來
  angel(k, a, s) {
    k.play(s, (p, t) => { const open = min(1, t * 3.2); stay.face(k, M(0), a.x, a.z, { h: 1.7 + Math.sin(t * 2.6) * .12, near: -.3, size: 3.2 + p * 1.6, wide: .35 + open * .65, alpha: min(1, t * 4, (s - t) * 5) }); });
    k.light(a.x, a.z, 9, [2.6, 2.2, 1.4], s); k.flat(FX.ring, a.x, a.z, { round: false, size: [6, 1], color: [1, .85, .5], life: s, alpha: .8 });
    for (let i = 0; i < 5; i++) k.vfx.add({ look: M(1), x: a.x + spread(-1.4, 1.4), y: spread(3, 5), z: a.z + spread(-.6, .9), vx: spread(-.4, .4), vy: spread(-1.7, -.9), rot: random() * TAU, spin: spread(-.7, .7), size: [2, 1.6], life: spread(1.2, 1.9), delay: random() * s * .6, fadeIn: .2, fadeOut: .35 });
  },
  shots: {
    light: { draw(k, s) { const p = k.at(s.x, s.z, 1.9 - min(1, s.t * 2) * .9, 1.2); k.vfx.once({ look: FX2.dot, x: p.x, y: p.y, z: p.z, size: 1.3, color: [1, .74, .36], alpha: .9 }); k.vfx.once({ look: FX2.flare, x: p.x, y: p.y, z: p.z, size: 1.1, color: [1, .9, .7], alpha: .9 }); s.trail(FX2.dot, [1, .7, .3], .5, .2); } },
  },
  fx: {},
  zones: {},
};
