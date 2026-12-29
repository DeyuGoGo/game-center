// 角色共用的招式零件：刀光、兩點連線、往前飛的圖、每一格都重畫的圖。
import { footing } from '../land.js';
import { MARK } from '../marks.js';
import { isSheet } from '../fx-names.js';
import { FX, FX2, MODE, look, spread, TAU, TILT, ROUND } from './kit.js';
import { PITCH } from '../stage.js';

const { atan2, cos, hypot, max, min, PI, random, sin } = Math, COS = cos(PITCH), SIN = sin(PITCH), SOLID = .34;
export const unit = (x, z) => { const l = hypot(x, z) || 1; return [x / l, z / l]; };
// 有上下之分的圖（龍頭、鳳凰、獅子）：往左飛時左右翻面，不要整張倒過來
export const heading = (dx, dz) => dx >= 0 ? { rot: atan2(-dz * TILT, dx), wide: 1 } : { rot: atan2(dz * TILT, -dx), wide: -1 };

// 一道刀光，跟著出手方向掃過去。reach 是刀尖多遠
export function slash(k, code, x, z, dx, dz, { reach = 2.6, h = 1.1, near = 1.8, flip = false, arc = 1, life = .24, color = [1.4, 1.25, 1.15], alpha = .95, out = .36, ...more } = {}) {
  const s = flip ? -1 : 1;
  k.face(code, x + dx * reach * out, z + dz * reach * out, { h, near, size: [reach * .92, reach * 1.18], rot: k.aim(dx, dz) - s * arc * .5, spin: s * arc / life, color, alpha, life, fadeOut: .62, ...more });
}
// 從一點拉到另一點的一條：閃電、彈道、衝刺的殘光。thick 是粗細
export function line(k, code, x0, z0, x1, z1, { h = 1.1, h1 = h, near = 1.2, thick = 1.4, fill = .9, ...more } = {}) {
  const a = k.at(x0, z0, h, near), b = k.at(x1, z1, h1, near), sx = b.x - a.x, sy = (b.y - a.y) * COS - (b.z - a.z) * SIN, long = hypot(sx, sy) || .1;
  k.vfx.add({ look: code, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, rot: atan2(sy, sx), size: [thick, thick], wide: long / fill / thick, glow: isSheet(code) ? SOLID : 1, life: .22, fadeOut: .7, ...more });
}
// 面向鏡頭、沿著地面方向飛出去的一張圖
export function fly(k, code, x, z, dx, dz, { h = 1.2, near = 1.4, size = [2, 3], speed = 10, ...more } = {}) {
  const p = k.at(x, z, h, near), turn = heading(dx, dz);
  k.vfx.add({ look: code, x: p.x, y: p.y, z: p.z, vx: dx * speed, vz: dz * speed, size, glow: SOLID, life: .3, fadeOut: .5, ...turn, ...more });
}
// 這一格才存在的圖，用來畫一直跟著人走或停在場上的東西
export const stay = {
  face(k, code, x, z, { h = 1.1, near = 1.2, size = 2, ...more } = {}) { const p = k.at(x, z, h, near); k.vfx.once({ look: code, x: p.x, y: p.y, z: p.z, size: size * p.k, color: [1, 1, 1], glow: isSheet(code) ? SOLID : 1, over: k.front && near > 0, ...more }); },
  flat(k, code, x, z, { y = .07, r = 2, round = true, ...more } = {}) { k.vfx.once({ look: code, x, y: footing(x, z) + y, z, size: round ? r * ROUND : r * 2, wide: round ? .5 : 1, mode: MODE.flat, color: [1, 1, 1], glow: isSheet(code) ? SOLID : 1, ...more }); },
  stand(k, code, x, z, { size = 3, forward = .1, lift = 0, ...more } = {}) { k.vfx.once({ look: code, x, y: footing(x, z) + lift, z: z + forward, size, mode: MODE.rise, color: [1, 1, 1], glow: isSheet(code) ? SOLID : 1, ...more }); },
};
// 敵人扇形的招：貼著地面推出去，剛好填滿剛才的紅圈。wide：左右各張開幾弧度；code：一張由左往右開口的圖（APEX、MOUTH：開口的起點和最寬處在圖的哪裡）
const APEX = .22, MOUTH = .93, SWEEP = .44, FLAME = [1.15, .09, .07];
export function fan(k, { x, z, dx, dz, r }, wide, { code = null, color = [1, 1, 1] } = {}) {
  const y = footing(x, z) + .03, turn = atan2(dz, dx), long = MOUTH - APEX;
  for (const [delay, alpha] of [[0, 1], [.1, .65]]) {
    k.play(SWEEP, p => k.marks.put(MARK.wave, x, y, z, r, 0, turn, FLAME, alpha, p, true, Math.round(wide * 100)), delay);
    if (code) k.play(SWEEP, p => { const w = r * (.3 + .7 * p * (2 - p)) / long, mid = w * (.5 - APEX); stay.flat(k, code, x + dx * mid, z + dz * mid, { round: false, r: w / 2, rot: turn, color, alpha: alpha * min(1, (1 - p) * 2.4) }); }, delay);
  }
  for (let i = 0; i < 9; i++) { const a = turn + spread(-wide, wide) * .9, d = r * spread(.3, 1); k.dust(x + cos(a) * d, z + sin(a) * d, 1, { r: .5, speed: 3, up: 1.6, size: [.7, 2] }); }
}
// 從天上落下來、插到地上頓一下：t 是第幾秒。回傳現在離地多高、壓多扁、多濃、落地了沒
export function drop(t, { time = .17, high = 6.5 } = {}) { const fall = max(0, min(1, t / time)), hit = t - time; return { lift: (1 - fall * fall) * high, squash: hit > 0 ? .16 * Math.exp(-hit * 13) * cos(hit * 28) : -.08, seen: max(0, min(1, t * 14)), landed: hit > 0 }; }
// 場上持續的東西：剛出現和快消失時淡入淡出
export const fade = (q, inn = .25, out = .4) => max(0, min(1, q.t / inn, (q.life - q.t) / out));
// 每隔一小段時間做一次
export function every(q, key, gap, dt, run) { q[key] = (q[key] ?? 0) - dt; if (q[key] > 0) return; q[key] = gap; run(); }
// 往上飄的小光點
export function motes(k, x, z, n, { r = 1, color = [1, .9, .6], size = [.1, .42], up = [1, 3], life = [.4, .9], look: code = FX.twinkle, h = .2, delay = .2 } = {}) {
  for (let i = 0; i < n; i++) { const a = random() * TAU, d = Math.sqrt(random()) * r; k.vfx.add({ look: code, x: x + cos(a) * d, y: footing(x, z) + h + random() * .6, z: z + sin(a) * d, vy: spread(...up), size: [spread(...size), .06], color, life: spread(...life), delay: random() * delay, fadeIn: .15 }); }
}
// 記在人身上、慢慢靠過去的數字：key 是名字，goal 要到多少，speed 多快
export const ease = (a, key, goal, dt, speed = 8) => { const soft = a.soft ??= {}, now = soft[key] ?? 0; return soft[key] = now + (goal - now) * (1 - Math.exp(-dt * speed)); };
export const wears = (u, id) => u.buffs.some(b => b.id === id), stacksOf = (u, id) => u.buffs.find(b => b.id === id)?.stacks ?? 0; // 身上有沒有這個狀態、疊幾層
// 飄在身邊的兵器現在指著哪裡：跟著人的方向慢慢轉
export function pointing(a, dt, speed = 16) { const x = ease(a, 'aimX', a.u.fx, dt, speed), z = ease(a, 'aimZ', a.u.fz, dt, speed); return unit(x, z); }
// 出手時往後頓的那一下，從 1 慢慢回到 0。出手的時候把 a.kicked 設成 0
export const kick = (a, dt, fast = 11) => { a.kicked = (a.kicked ?? 9) + dt; return Math.exp(-a.kicked * fast); };
// 一張圖沿著弧線飛到某個人身上。他在走，所以落點跟著走
export function chase(k, code, x, z, h, me, { life = spread(.32, .44), side = spread(-1.7, 1.7), size = 1.3, color = [1, 1, 1], alpha = 1 } = {}) {
  const spot = p => { const go = p * p * (3 - 2 * p), dx = me.x - x, dz = me.z - z, l = hypot(dx, dz) || 1, bow = sin(min(1, p) * PI) * side; return k.at(x + dx * go - dz / l * bow, z + dz * go + dx / l * bow, h + (me.size * .5 + me.lift - h) * go, 1.7); };
  k.play(life, p => { const a = spot(p), b = spot(p + .06); k.vfx.once({ look: code, x: a.x, y: a.y, z: a.z, rot: atan2((b.y - a.y) * COS - (b.z - a.z) * SIN, b.x - a.x), size: size * (1.1 - p * .4) * a.k, color, alpha: alpha * min(1, p * 9, (1 - p) * 8), glow: SOLID }); });
}
// 一瞬間來很多下的時候，只有前幾下畫全套：name 是哪一種，most 幾下，gap 幾秒內算同一瞬間
export function few(k, name, most, gap = .1) { const all = k.counts ??= {}, { time } = k.view, c = all[name]; if (!c || time - c.at > gap) { all[name] = { at: time, n: 1 }; return true; } return ++c.n <= most; }
// 吸血：血珠從砍到的人身上飛回來。吸得越多，血珠越大
const SIP = { most: 4, gap: .12, base: 1, grow: 2.6 };
export function sip(k, x, z, h, me) { if (few(k, 'sip' + me.u.id, SIP.most, SIP.gap)) chase(k, look('style', 7), x, z, h, me, { size: (SIP.base + me.u.s.steal * SIP.grow) * spread(.9, 1.15), color: [1.7, 1.25, 1.2] }); }
// 跑過去留下的一串煙
export const wisps = (color, { every: gap = .02, left = .3, size = [1.3, .3], h = [.4, 1.5], dust = true } = {}) => ({ t: 0, every: gap, left, run(k, me) {
  k.lick(me.x + spread(-.35, .35), footing(me.x, me.z) + me.lift + spread(...h), me.z + spread(-.3, .3), { size, color, alpha: .75, life: spread(.2, .4), fadeOut: .75 });
  if (dust && random() < .5) k.dust(me.x, me.z, 1, { r: .3, size: [.5, 1.3], alpha: .32 });
} });
export { FX, FX2, MODE, PI };
