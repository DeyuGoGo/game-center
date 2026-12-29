// 西瓜：天上掉下來的大貓掌、雲、替他出門的金龍。
import { FX2, look, spread, TAU } from './kit.js';
import { every, fade, heading, motes, slash, stay } from './parts.js';
const PAW = 3.2, PAW_MAX = 13, TALL = 3.2, LIFT = .26, NEXT = { from: .32, size: .7, gone: .16 }; // 貓掌的圖要多大，掌心才會剛好蓋住範圍；多高以上算大隻；拍完幾秒抽回天上。NEXT：連拍三下時，後面補的（比較晚落地的）小一點、收得快一點，不然三隻疊成一座塔
const X = i => look('xigua', i), GOLD = [1, .8, .36], JADE = [.44, 1, .66], CLOUD = [.92, .94, 1], { cos, exp, hypot, max, min, random, sin } = Math;
// 雲海：外圈一朵接一朵圍住範圍，裡面浮幾朵小的。每一朵：在圈子的哪裡、離中間多遠、哪一張圖、多大、慢多少冒出來
const RIM = 16, BANK = [...Array.from({ length: RIM }, (_, i) => ({ way: i / RIM * TAU + .2, far: [.95, 1, .91][i % 3], cell: [0, 2, 1, 2, 0, 3][i % 6], size: [2.7, 2, 2.45, 2.2][i % 4], late: .06 + (i * 5 % RIM) / RIM * .16 })), ...Array.from({ length: 9 }, (_, i) => ({ way: i / 9 * TAU + .5, far: [.84, 1.05, .78][i % 3], cell: [3, 2, 3, 1][i % 4], size: [1.35, 1.7, 1.2][i % 3], late: .1 + i / 9 * .14, drift: .05 })), ...Array.from({ length: 6 }, (_, i) => ({ way: i / 6 * TAU + .9, far: [.34, .62, .48][i % 3], cell: [3, 2, 3, 0, 3, 1][i], size: [1.5, 1.25, 1.35][i % 3], late: i / 6 * .1, drift: .16 }))];
const GILT = [1.44, 1.2, .74, .2], SPRING = { in: 7, bob: 11, press: 3.4, squash: .5, low: .14 }, WARM = [1.2, 1.12, 1, .1], SHEER = { least: .2, away: 7, back: 2 }, OVER = .95; // OVER：雲排到前面多遠以內的草前面，草尖才不會從白雲裡戳出來。SHEER：飄在紅圈上的雲淡到剩多少、多快淡掉、多快變回來，才看得到要往哪裡躲。其他：冒出來的快慢、彈的快慢；掌拍下來時多近的雲會被壓扁、壓多扁；平常就壓低一點，才不會擋住站在裡面的人
// 打到大隻頭目時，掌落在牠的頭頂，才不會一直蓋住牠的臉。回傳 [掌心離地多高, 前後位置]
function landing(k, x, z) {
  let top = null; for (const a of k.view.actors.map.values()) if (a.u.kind === 'foe' && !a.dead && a.size > max(TALL, top?.size ?? 0) && hypot(a.x - x, a.z - z) < a.u.r + 1.6) top = a;
  return top ? [top.size * .8, max(z, top.z)] : [0, z];
}

// 貓掌：地上先有掌印的影子越來越清楚，掌從高處落下，拍完很快抽回天上。慢慢淡掉的話，會剩一條半透明的直手臂掛在畫面上
// high 從多高落下、rest 拍著停多久、lift 幾秒抽回天上、size 圖要多大
export function pawFall(k, { x, z, r, wait }, { high = 10, rest = .15, lift = LIFT, size = min(PAW_MAX, r * PAW) } = {}) {
  let on = [0, z]; k.flat(X(5), x, z, { size: [r * .55, r * .98], life: wait + .04, fadeIn: .9, fadeOut: .05, alpha: .8 });
  k.play(wait + rest + lift, (_, t) => { // 落下、壓扁一下、抽走
    if (t < wait) on = landing(k, x, z); const fall = min(1, t / wait), up = max(0, (t - wait - rest) / lift), hit = max(0, t - wait);
    k.prop('objects', 3, x, on[1] + .2, { size, lift: on[0] + high * (1 - fall * fall) + high * up * up, squash: t > wait ? .2 * exp(-hit * 13) * cos(hit * 26) : -.06, seen: min(1, t * 9) * min(1, (1 - up) * 2.5), shade: r * .95 * (1 - up), brief: true });
  });
}
// 拍到地上的那一下
const SMALL = 2; // 掌多小算小掌：裂紋淡、退得快，一直拍的時候才不會鋪滿地上
export function pawHit(k, { x, z, r }, power) {
  const [h, front] = landing(k, x, z), soft = min(1, power); k.play(.45, (p, t) => { k.press = { x, z, r: SPRING.press + r * .5, by: exp(-t * 7) * (1 - p) }; });
  k.flat(X(3), x, z, { y: .05, size: [r * .8, r * 1.12], rot: random() * TAU, life: (.3 + .8 * soft) * (r < SMALL ? .4 : 1), alpha: r < SMALL ? .6 : 1, fadeOut: .7 }); k.flat(X(6), x, z, { size: [r * .4, r * 1.3], life: .4 });
  k.face(X(4), x, front, { h: h + .7, near: 1.8, size: [r * .6, r * 2], rot: random() * TAU, life: .22 }); k.sparks(x, front, 14 * power, { h: h + .4, speed: [4, 12], up: [1, 7], color: GOLD }); k.dust(x, z, 9 * power, { r: r * .5, speed: 4.6, size: [.9, 2.4] }); k.light(x, z, r * 3, [2.2, 1.7, .7], .26); k.shake(.24 * power, x, z);
}

export const XIGUA = {
  tint: GOLD,
  attack(k, a) { slash(k, X(7), a.x, a.z, a.u.fx, a.u.fz, { reach: 2.5, flip: a.swings % 2 === 1, arc: .4, life: .19 }); },
  hit(k, x, z, h, crit) { k.face(X(4), x, z, { h, near: 1.4, size: crit ? [1.4, 2.8] : [.8, 1.8], rot: random() * TAU, life: .19, alpha: .95 }); },
  shots: { dragon: { draw(k, s, dt) {
    const grow = min(1, .45 + s.t * 4), bob = sin(s.t * 14) * .14; const way = heading(s.dx, s.dz), size = 5.6 * grow; k.prop('objects', 4, s.x, s.z, { size, lift: 1.5 + bob - size * .42, turn: way.rot + sin(s.t * 12) * .08, face: way.wide, seen: min(1, (s.life - s.t) * 7), shade: 1.5, glow: .3 }); stay.face(k, X(1), s.x, s.z, { h: 1.5 + bob, near: 1.1, size: 5 * grow, ...way, alpha: .4 }); stay.face(k, FX2.dot, s.x, s.z, { h: 1.3, size: 5, color: GOLD, alpha: .24 });
    every(s, 'next', .03, dt, () => { k.dust(s.x, s.z, 1, { r: .8, size: [.6, 1.6], alpha: .4, color: CLOUD.map(c => c * k.view.tint[1]) }); motes(k, s.x, s.z, 1, { r: 1.1, color: random() < .5 ? GOLD : JADE, h: .8 }); });
  } } },
  fx: {
    'xigua.tell'(k, e) { const { r, wait, big } = e; pawFall(k, e, big ? { high: 15, rest: .26 } : wait > NEXT.from ? { size: min(PAW_MAX, r * PAW) * NEXT.size, rest: .08, lift: NEXT.gone } : {}); },
    'xigua.paw'(k, e) { pawHit(k, e, e.big ? 2 : 1); if (e.big) k.view.pause?.(.06); },
    'xigua.w'(k, e, a) {
      const { x, z } = a; k.flat(X(6), x, z, { size: [.8, e.r * 1.06], spin: 3, life: .55, fadeOut: .5 }); k.flat(X(2), x, z, { size: [.6, e.r * .92], spin: -1, life: .7, fadeOut: .6, alpha: .8 }); for (const s of [-1, 1]) k.face(X(7), x + s * 1.4, z, { h: 1, near: 1.4, size: [1.6, 3.3], ...heading(s, 0), life: .28 });
      motes(k, x, z, 12, { r: 1.6, color: JADE }); k.light(x, z, 7, [1.2, 2, 1], .4); k.shake(.16, x, z);
    },
  },
  zones: {
    cloudsea(k, q, dt) {
      const a = fade(q, .3, .5), t = k.view.tint, tone = CLOUD.map((c, i) => c * (.4 + t[i] * .6)), pop = 1 - exp(-q.t * 6), hit = k.press;
      stay.flat(k, X(6), q.x, q.z, { r: q.r * 1.08 * pop, rot: q.t * .2, alpha: a * .6 }); stay.flat(k, X(2), q.x, q.z, { y: .1, r: q.r * .9 * pop, rot: -q.t * .16, alpha: a * .3, color: tone, glow: .04 });
      for (const [i, c] of BANK.entries()) {
        const age = q.t - c.late; if (age <= 0) continue;
        const up = 1 - exp(-age * SPRING.in) * cos(age * SPRING.bob), way = c.way + q.t * (c.drift ?? .03), far = q.r * c.far * (.35 + .65 * min(1, up)), x = q.x + cos(way) * far, z = q.z + sin(way) * far, size = c.size * (1.1 - .2 * sin(way)) * (.45 + .55 * up) * (.6 + .4 * a); // 靠後面的大一點、前面的小一點，才不會擋住人
        const clear = (q.clear ??= [])[i] = k.threat(x, z, size * .45) ? max(SHEER.least, (q.clear[i] ?? 1) - dt * SHEER.away) : min(1, (q.clear[i] ?? 1) + dt * SHEER.back);
        const flat = hit ? hit.by * max(0, 1 - hypot(x - hit.x, z - hit.z) / hit.r) : 0;
        k.prop('clouds', c.cell, x, z, { size, lift: .1 + sin(q.t * 1.7 + i * 2.1) * .08, face: i % 2 ? 1 : -1, squash: SPRING.low + flat * SPRING.squash + (1 - up) * .3, seen: a * clear, shade: size * .5 * clear, ahead: OVER, tone: q.job ? GILT : WARM, glow: .09 });
      }
      every(q, 'puff', .14, dt, () => { const g = random() * TAU, d = q.r * spread(.3, 1.02), x = q.x + cos(g) * d, z = q.z + sin(g) * d; k.vfx.add({ look: FX2.puff, x, y: .3, z, vy: spread(.2, .6), rot: random() * TAU, spin: spread(-.5, .5), size: [1.2, 2.6], color: tone, alpha: .3 * a, glow: 0, life: spread(.8, 1.5), fadeIn: .3, fadeOut: .5 }); if (random() < .4) motes(k, x, z, 1, { color: GOLD }); });
    },
  },
};
