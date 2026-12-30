// 鏡頭路線。p = 0 是門口，1 起是站在每一台前面。
// 回傳：位置、看向、畫面四邊（離鏡頭一公尺處的上下左右），這樣可以讓機台偏一邊又不變形。
import { CABS, LAST, cabX } from './scene/layout.js'; import { CAB, TUBE, faceNormal } from './scene/cab.js'; import { SPARE } from './games.js';
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = t => t * t * (3 - 2 * t);
const blend = (A, B, t) => ({ pos: A.pos.map((v, i) => mix(v, B.pos[i], t)), look: A.look.map((v, i) => mix(v, B.look[i], t)), box: A.box.map((v, i) => mix(v, B.box[i], t)) });

// 開場兩種構圖：橫的、直的。ax、ay 是裁切時靠哪邊（跟靜態圖的 object-position 一致）
export const OPEN = { wide: { pos: [-1.9, 1.05, 3.2], look: [3, 1.12, .2], fov: 44.4, ratio: 1.5, ax: 1, ay: .5 }, tall: { pos: [-2.7, 1.15, 3.0], look: [2.16, 1.16, 1.1], fov: 63, ratio: .5, ax: .5, ay: .5 } };
const YAW = [-7, 6, -9, 8, -6, 7, -8, 9].map(v => v * Math.PI / 180);   // 站在每一台前面時偏左偏右幾度
export const tall = a => a < 1.2;   // 機台在上、文字在下的版面（style.css 用同一個門檻）
// 橫的畫面走到最後一台「調整中」：轉過去看門外的街
const END = { pos: [LAST - 1.25, 1.3, 2.5], look: [LAST + 1.55, 1.05, .85], T: .4877, left: -.78 };
export function opening(a) {
  const O = OPEN[a < .8 ? 'tall' : 'wide'], T = Math.tan(O.fov * Math.PI / 360), R = T * O.ratio, w = Math.min(R * 2, T * 2 * a), h = w / a, l = -R + (R * 2 - w) * O.ax, t = T - (T * 2 - h) * (a >= 2 ? .22 : O.ay);   // 很扁的畫面往上靠，招牌才不會被切掉
  return { pos: O.pos, look: O.look, box: [t, t - h, l, l + w] };
}
const spot = a => clamp(.46 / (WIDE * a), .24, .36), WIDE = 1.07;   // 橫的畫面：機台中心擺在左邊幾成、畫面高幾公尺
export const textFrom = a => spot(a) + .375 / (WIDE * a);              // 機台右緣，過了這裡就是文字
export function front(i, a) {
  if (SPARE && i === CABS - 1 && !tall(a)) { const T = END.T * clamp(1.75 / a, .72, 1); return { pos: END.pos, look: END.look, box: [T, -T, END.left, END.left + T * 2 * a] }; }
  const T = .3, x = cabX(i), eye = 1.30, aim = 1.12, plane = .42; let H, at, mid;
  if (tall(a)) { H = Math.max(1.86, .88 / a); at = .5; mid = 1.56 + H * .105 - H / 2; } else { H = WIDE; at = spot(a); mid = 1.135; }
  const d = H / 2 / T, W = T * 2 * a, yaw = YAW[i] * (tall(a) ? .6 : 1), sy = (mid - aim) / d, l = -W * at;
  return { pos: [x + Math.sin(yaw) * d, eye, plane + Math.cos(yaw) * d], look: [x, aim, plane], box: [T + sy, sy - T, l, l + W] };
}
export function pose(p, a) {
  p = clamp(p, 0, CABS); if (p < 1) return blend(opening(a), front(0, a), ease(p));
  const i = Math.min(Math.floor(p), CABS - 1), f = p - i, q = blend(front(i - 1, a), front(Math.min(i, CABS - 1), a), ease(ease(f))); q.pos[2] += Math.sin(Math.PI * f) ** 2 * (tall(a) ? .12 : .34); return q;
}
// 開始玩：整個人鑽進螢幕
export function dive(from, i, a, t) {
  const c = [cabX(i), TUBE.center[1], TUBE.center[2]], T = .3, d = Math.min(CAB.tube.w / 2 / (T * a), CAB.tube.h / 2 / T) * .88, to = { pos: c.map((v, k) => v + faceNormal[k] * d), look: c, box: [T, -T, -T * a, T * a] };
  const k = Math.min(1, t / .86); return blend(from, to, k < .7 ? .642 * (k / .7) ** 2.6 : 1 - .358 * ((1 - k) / .3) ** 2);   // 先慢後快，貼上去時收住
}
