// 頭目被打倒：最後一下把牠打飛、往後翻，四腳朝天摔在地上，頭上轉星星，抽一下，最後「噗」一聲變成一團雲。只有畫面，規則那邊牠早就不在了。
import { COMMON } from './fx/common.js';
import { FX, look, spread, TAU } from './fx/kit.js';
import { motes } from './fx/parts.js';

const { cos, exp, max, min, PI, random, sin } = Math, clamp = v => min(1, max(0, v)), out = k => 1 - (1 - k) ** 2;
const AT = { land: .48, hop: .68, kick: 1.12, puff: 1.55, fade: 1.64, end: 1.8 }; // 第幾秒：摔到地上、彈完、腳抽一下、雲冒出來、整隻開始淡掉（要等雲蓋住）、整隻不見
const FAR = 1.5, HIGH = .30, FLAT = 1.42, HEAD = .5; // 往後飛多遠；飛多高（身高的幾成）；躺下轉幾度（弧度）；躺著的時候頭離中間多遠（身高的幾成）
const REST = { bear: -.065, rooster: -.02 }; // 躺平的時候要再往下多少才貼到地（身高的幾成）
const CHICK = 3, STARS = { n: 5, wide: .27, deep: .42, size: .2, speed: 4.4 }; // 頭上轉的星星：幾顆、圈多寬（身高的幾成）、前後壓扁成幾成、多大、多快。CHICK：公雞頭上轉的是小雞
const PUFF = { n: 13, life: .85 }, LOW = 5, CLOUD = [.8, .74, 1.12, .22], BOLT = [1.5, 1.05, .5];
export const LINGER = 1.3, THUD = AT.land, POOF = AT.puff; // 倒下之後，鏡頭還要在牠那邊停幾秒；摔到地上、變成雲在第幾秒（給聲音對）

// 往哪一邊倒：被打往哪邊就倒向哪邊；正上正下打過來的，往背後倒
const wayOf = (dx, face) => Math.abs(dx) > .25 ? Math.sign(dx) : -face;
export const knocked = (a, dx, dz) => ({ t: 0, life: AT.end, heavy: 2, way: wayOf(dx, a.face), x: a.x, z: a.z, dx, dz, spin: 0 });

// 這一秒的樣子
export function lying(d, a) {
  const { t, way } = d, air = clamp(t / AT.land), hop = clamp((t - AT.land) / (AT.hop - AT.land)), down = max(0, t - AT.land), gone = clamp((t - AT.fade) / (AT.end - AT.fade)), kick = t > AT.kick ? exp(-(t - AT.kick) * 9) * sin((t - AT.kick) * 34) : 0;
  const lift = a.size * ((REST[a.u.type] ?? 0) * air + HIGH * 4 * air * (1 - air) + (air < 1 ? 0 : .055 * 4 * hop * (1 - hop)));
  const turn = -way * (FLAT * out(air) - .16 * sin(hop * PI) + kick * .05), squash = air < 1 ? -.12 * sin(air * PI) : .24 * exp(-down * 9) * cos(down * 26) + kick * .05;
  return { cell: 7, dx: t < .05 ? sin(t * 400) * .06 : 0, dz: 0, lift, face: a.face, lean: 0, squash: squash + gone * .2, breath: -1, turn, seen: 1 - gone * gone, tone: [1, .95, .85, 0], glow: .75 * exp(-t * 16), shade: 1 + .45 * out(air), scale: 1 - .3 * gone };
}

// 每一格：位置、該放的效果
export function falling(a, view, dt) {
  const d = a.dead, k = view.kit, p = out(clamp(d.t / AT.land)); a.x = d.x + d.dx * FAR * p; a.z = d.z + d.dz * FAR * p * .6; a.lift = 0;
  if (!d.hit) { d.hit = true; struck(k, a, d); }
  if (!d.thud && d.t >= AT.land) { d.thud = true; thud(k, a); }
  if (d.t > AT.land) dizzy(k, a, d, dt);
  if (!d.puffed && d.t >= AT.puff) { d.puffed = true; puff(k, a); }
}
function struck(k, a, { dx, dz }) {
  const { x, z, size } = a, h = size * .5;
  k.face(look('moon', 7), x, z, { h, near: 3.4, size: [size * .8, size * 1.9], rot: spread(-.4, .4), life: .3, fadeOut: .5, color: [1.5, 1.15, .6] }); k.face(look('common', 7), x, z, { h, near: 3.6, size: [size * .6, size * 1.6], rot: spread(0, TAU), life: .2, color: [1.2, 1.1, .9] });
  k.sparks(x, z, 26, { h, dir: [dx, dz], arc: 2.2, speed: [7, 19], up: [1, 9], color: BOLT, size: [.18, .03], life: [.3, .7] }); k.light(x, z, size * 1.5, [2.2, 1.5, .7], .35, h); COMMON.shed(k, a);
}
function thud(k, a) {
  const { x, z, size } = a, tone = k.ground(x, z).map(c => c * 1.1);
  k.dust(x, z, 26, { r: size * .34, size: [size * .18, size * .42], color: tone, alpha: .55, speed: 6.5, up: .8, life: [.45, .95] }); k.flat(FX.ring, x, z, { round: false, size: [size * .8, size * 3], color: tone, alpha: .55, life: .4 }); k.shake(.5, x, z); COMMON.shed(k, a);
}
// 頭上轉一圈星星：一落地就一顆顆彈出來，變成雲的時候跟著散掉
function dizzy(k, a, d) {
  const { size } = a, t = d.t - AT.land, x = a.x + d.way * HEAD * size, left = 1 - clamp((d.t - AT.puff) / .14); if (left <= 0) return;
  for (let i = 0; i < STARS.n; i++) {
    const grow = clamp((t - .06 - i * .04) / .16), pop = grow * (1 + .5 * sin(grow * PI)), g = t * STARS.speed + i / STARS.n * TAU, c = cos(g), s = sin(g); if (pop <= 0) continue;
    k.prop('stars', a.u.type === 'rooster' ? CHICK : i % 3 === 2 ? 2 : i % 2, x + c * STARS.wide * size, a.z, { size: STARS.size * size * pop * left, lift: size * (.6 - s * STARS.wide * STARS.deep) + sin(t * 9 + i * 2) * .05, turn: sin(t * 5 + i) * .3, ahead: s > 0 ? .3 : -.12, tone: [1.3, 1.05, .6, .08], glow: .35 });
  }
}
// 變成一團雲往外散，再縮小不見。前面 LOW 朵貼著地圍一圈，其他的往上堆
function puff(k, a) {
  const { x, z, size } = a, list = Array.from({ length: PUFF.n }, (_, i) => ({ way: (i < LOW ? (i + spread(-.3, .3)) / LOW : random()) * TAU, far: (i < LOW ? spread(.4, .56) : spread(.12, .44)) * size, up: i < LOW ? 0 : spread(.16, .7) * size, big: spread(.36, .6) * size, cell: i % 4, late: spread(0, .07), face: i % 2 ? 1 : -1 }));
  k.play(PUFF.life, (_, t) => { for (const c of list) {
    const p = clamp((t - c.late) / (PUFF.life - .08)), go = 1 - (1 - p) ** 3, grow = min(1, p * 10) * (1 + .25 * sin(min(1, p * 5) * PI)), left = 1 - clamp((p - .42) / .58) ** 1.6; if (p <= 0 || left <= .02) continue; const s = sin(c.way);
    k.prop('clouds', c.cell, x + cos(c.way) * c.far * go, z + s * c.far * go * .5, { size: c.big * grow * left, lift: c.up * (.6 + go * .5), face: c.face, tone: CLOUD, glow: .08, ahead: s * .4 + .2 });
  } });
  motes(k, x, z, 22, { r: size * .3, h: size * .2, up: [2, 7], size: [.22, .55], color: [1.2, .95, 1.3], life: [.5, 1.3] }); k.flat(FX.ring, x, z, { round: false, size: [size * .5, size * 2.4], color: [.8, .66, 1.2], alpha: .7, life: .45 }); k.light(x, z, size * 1.3, [1.1, .9, 1.7], .5, size * .4);
}
