// 蜜拉的頭髮：齊瀏海、桃紅挑染、兩條長馬尾，加上髮圈與小兔夾。座標以頭部中心為原點。
import * as THREE from 'three';
import { HEAD } from './face.js';
import { ellipsoid, mix, smooth, tube } from './rig.js';
import { lock, scalp, scalpPoint, around, paintedScalp } from './hair.js';

const [JET, SOFT, ASH] = ['#30282d', '#43393f', '#6d6069'];
const [ROSE, BERRY, BLUSH] = ['#fb5aa6', '#d23a84', '#ff93c6'];
const DARK = [JET, JET, SOFT, '#3a3137', SOFT]; const STREAK = [BERRY, ROSE, ROSE, BLUSH];
export const TONE = { light: '#5a4b56', mid: '#30282d', line: '#110d11' };
export const GLOSS = '#54465a';

/* ---------- 馬尾 ---------- */
export const TAIL_BONES = 6;
const TIE = [106, 37];
export const tailPoints = (k) => { const t = scalpPoint(k * TIE[0], TIE[1], 1.07); return [t, [k * 0.15, 0.104, -0.06], [k * 0.207, 0.03, -0.09], [k * 0.238, -0.075, -0.106], [k * 0.256, -0.19, -0.112], [k * 0.262, -0.305, -0.11]]; };
export const TAIL_TIP = [0.0, -0.195, 0.004];
// 後腦從中線分開，左右各自往髮圈梳；最下面幾縷從後頸往上提。
export const FLOWS = [-1, 1].flatMap((k) => Array.from({ length: 17 }, (_, i) => [[k * (i < 4 ? 12 + i * 5 : 176 - (i - 4) * 1.4), i < 4 ? 78 - i * 4 : 82 - (i - 4) * 10.4], [k * TIE[0], TIE[1]], [0, i < 9 ? 0.06 - i * 0.012 : -0.05 - (i - 9) * 0.012, 0]]));

// 肩膀以下，靠身體的頭髮只能待在手臂後面，才不會從袖子穿出來。
const behindArm = ([x, y, z]) => [x, y, Math.min(z, mix(0.12, -0.082 + Math.max(0, Math.abs(x) - 0.255) * 2.4, smooth(-y, 0.12, 0.22)))];
// 一條馬尾：根部束緊、中段蓬開，越往下越散，尾端大波浪往外翹；靠身體的內層是桃紅。
function tailLocks(k) {
  const points = tailPoints(k); const spine = new THREE.CatmullRomCurve3([...points, points[5].map((v, i) => v + TAIL_TIP[i])].map((p) => new THREE.Vector3(...p)));
  return Array.from({ length: 27 }, (_, i) => {
    const a = i * 2.4 + (k > 0 ? 0 : 0.9); const wisp = i > 19; const ring = !i ? 0 : i < 8 ? 0.55 : wisp ? 1.32 : 1;
    const [ox, oz] = [Math.cos(a), Math.sin(a)]; const inner = ox * k < -0.25; const near = inner ? 0.5 : 1;
    const len = (wisp ? 0.98 : 1) - ((i * 5) % 7) * 0.052; const turn = i % 2 ? 1 : -1;
    const pts = [0, 0.07, 0.18, 0.31, 0.45, 0.58, 0.7, 0.8, 0.88, 0.94, 1].map((t) => {
      const p = spine.getPoint(t * len); const puff = 0.072 * ring * Math.sin(Math.min(1, t * 2.1) * Math.PI * 0.5) * (1 + 0.28 * t);
      const wave = Math.sin(a * 1.7 + t * 8.2) * 0.046 * smooth(t, 0.16, 0.75); const flip = Math.max(0, (t - 0.66) / 0.34) ** 1.9 * (wisp ? 0.088 : 0.062);
      return behindArm([p.x + ox * near * puff + (inner ? k * 0.4 : ox) * flip - oz * wave * near, p.y + flip * 0.85, p.z + oz * (puff + flip * 0.7) + ox * wave * turn]);
    });
    const pink = i && !wisp && (inner ? i % 5 !== 2 : i % 7 === 3);
    const stops = pink ? [BERRY, ROSE, ROSE, ROSE, BLUSH, ROSE, BERRY] : i % 3 ? [JET, SOFT, JET, SOFT, SOFT, ASH, '#85757f'] : [JET, JET, SOFT, JET, SOFT, SOFT, ASH];
    return { g: lock(pts, wisp ? 0.0075 : i ? 0.023 : 0.034, wisp ? 0.0055 : i ? 0.014 : 0.026, stops, { N: 36, M: 8, root: 0.4, center: [k * 0.13, 0, -0.07], round: 0.32, tip: wisp ? 1.7 : 2.6, groove: pink ? 0.12 : 0.3 }), len };
  });
}

/* ---------- 瀏海與側髮 ---------- */
const CROWN = [0.004, 0.118, -0.018];
// 一片瀏海：從髮旋貼著額頭直直往下，尾端切平。
const drop = (az, end, w, lift, colors, { lean = 0, tip = 9, ...o } = {}) => lock([
  [CROWN[0], CROWN[1] + lift * 0.4, CROWN[2]], scalpPoint(az * 0.8, 58, 1.035 + lift * 4), scalpPoint(az, 27, 1.07 + lift * 8), around(az + lean * 0.4, 0.1175 + lift, 0.03), around(az + lean * 0.8, 0.1155 + lift, 0.03 + (end - 0.03) * 0.6), around(az + lean, 0.1135 + lift, end),
], 0.0165 * w, w < 0.5 ? 0.003 : 0.0056, colors, { N: 34, M: 8, root: 0.66, tip, groove: 0.26, round: 0.55, ...o });
export const bangs = () => [
  // [角度, 尾端高度, 寬度, 浮起]：主片切齊在眉毛下緣，邊緣兩片斜斜收長。
  [-57, -0.05, 1.1, 0.001, 2], [-45, -0.026, 1.1, 0.003, 2], [-33, -0.011, 1.12, 0.0015, 1], [-21, -0.018, 1.1, 0.0045, 1], [-9, -0.008, 1.12, 0.002, 1], [3, -0.017, 1.1, 0.005, -1], [15, -0.007, 1.12, 0.002, -1], [27, -0.016, 1.1, 0.004, -1], [38, -0.012, 1.1, 0.0015, -2], [48, -0.03, 1.05, 0.003, -2], [58, -0.054, 1.05, 0.001, -2],
].map(([az, end, w, lift, lean], i) => drop(az, end, w, lift, i % 2 ? [JET, SOFT, SOFT, SOFT, ASH] : DARK, { lean, tip: 5 })).concat([
  [-39, -0.028, 0.34, 0.0062, 3], [-27, -0.02, 0.24, 0.0066, -3], [-14, -0.027, 0.3, 0.0075, 3], [9, -0.024, 0.26, 0.0078, -3], [21, -0.021, 0.3, 0.007, 2], [43, -0.034, 0.32, 0.006, -3],
].map(([az, end, w, lift, lean]) => drop(az, end, w, lift, DARK, { lean, tip: 2.4 })), [
  drop(29, -0.027, 0.44, 0.0076, STREAK, { lean: 4, tip: 3, groove: 0.1 }), drop(34, -0.01, 0.2, 0.0084, STREAK, { lean: 4, tip: 2.4, groove: 0.1 }), drop(-34, -0.02, 0.26, 0.0072, STREAK, { lean: -2, tip: 2.4, groove: 0.1 }),
]);
const under = () => [-44, -30, -16, -2, 12, 26, 40].map((az) => drop(az, 0.002, 1.1, -0.003, ['#1d1822', '#1d1822', '#241e2a']));
// 鬢角：貼著臉頰到下巴，尾端微微往內收。
const side = (k, az, end, curl, w, lift, colors) => lock([
  CROWN, scalpPoint(k * az * 0.85, 58, 1.035 + lift * 4), scalpPoint(k * az, 27, 1.075 + lift * 8), around(k * az, 0.1185 + lift, -0.012), around(k * (az - 1), 0.1165 + lift, end * 0.5), around(k * (az + curl * 0.4), 0.111 + lift, end * 0.8), around(k * (az + curl), 0.106 + lift, end),
], 0.017 * w, w < 0.5 ? 0.0036 : 0.0075, colors, { N: 32, M: 8, root: 0.6, tip: 2.6, groove: 0.26 });
const sides = () => [1, -1].flatMap((k) => [
  [66, -0.135, -8, 1.0, 0.001, DARK], [76, -0.105, 6, 0.95, 0.0, DARK], [60, -0.088, -7, 0.4, 0.004, DARK], [71, -0.165, -5, 0.3, 0.005, DARK], [72, k > 0 ? -0.118 : -0.1, 3, k > 0 ? 0.5 : 0.3, 0.0055, STREAK],
].map((v) => [k > 0 ? 'L' : 'R', side(k, ...v)]));
// 往髮圈梳上去的耳上頭髮，和頭頂一根翹起來的呆毛。
const swept = () => [1, -1].flatMap((k) => [[[58, 52], [78, 47], [96, 41]], [[72, 24], [86, 28], [100, 33]], [[92, 2], [98, 16], [104, 30]]].map((l) => lock(l.map(([a, e], i) => scalpPoint(k * a, e, 1.012 + i * 0.02)), 0.02, 0.006, [JET, SOFT, JET], { N: 18, M: 8, root: 0.45, round: 0.85, tip: 8, groove: 0.26 })));
const wisps = () => [lock([[0.0, 0.122, -0.012], [-0.012, 0.15, 0.0], [-0.04, 0.163, 0.018], [-0.066, 0.15, 0.034]], 0.0062, 0.0036, DARK, { N: 20, root: 0.5, tip: 1.6 }), ...[1, -1].map((k) => lock([scalpPoint(k * 172, -34, 1.0), [k * 0.02, -0.098, -0.088], [k * 0.03, -0.122, -0.082]], 0.006, 0.003, DARK, { N: 14, tip: 1.7 }))];

/* ---------- 髮圈與小兔夾 ---------- */
function scrunchie(add, place, k) {
  const at = tailPoints(k)[0]; const put = (g) => place(g.rotateZ(-k * 1.02).translate(at[0] + k * 0.006, at[1] + 0.004, at[2] - 0.004));
  // 一圈蓬蓬的布：八個鼓起的小包繞一圈
  for (let i = 0; i < 9; i += 1) { const a = (i / 9) * Math.PI * 2; add(put(ellipsoid(0.0135, 0.0125 + (i % 2) * 0.003, 0.0135, [Math.cos(a) * 0.024, (i % 2) * 0.004, Math.sin(a) * 0.024], 12, 10)), i % 2 ? ROSE : '#e02f7b', 'head'); }
  // 布結往外前方翹兩片，兔子夾在前面
  [[0.5, 0.017], [-0.55, 0.015]].forEach(([tilt, r]) => add(place(ellipsoid(r * 0.72, r * 1.35, r * 0.6, [0, r * 1.2, 0], 12, 10).rotateZ(-k * tilt).translate(at[0] + k * 0.012, at[1] + 0.016, at[2] + 0.03)), ROSE, 'head'));
  const face = (g) => place(g.rotateY(k * 0.75).translate(at[0] + k * 0.03, at[1] - 0.006, at[2] + 0.041));
  add(face(ellipsoid(0.0165, 0.0145, 0.0088, [0, 0, 0], 18, 14)), '#fdfbff', 'head');
  [-1, 1].forEach((s) => { add(face(ellipsoid(0.0044, 0.0118, 0.0042, [s * 0.0075, 0.0215, -0.001], 10, 8)), '#fdfbff', 'head'); add(face(ellipsoid(0.0021, 0.0072, 0.0018, [s * 0.0075, 0.022, 0.0028], 8, 6)), BLUSH, 'head'); add(face(ellipsoid(0.0019, 0.0025, 0.0014, [s * 0.0058, 0.001, 0.0082], 8, 6)), '#1d1722', 'head'); add(face(ellipsoid(0.0024, 0.0015, 0.001, [s * 0.0098, -0.0036, 0.0068], 8, 6)), '#ff9cc4', 'head'); });
  add(face(tube([[-0.0024, -0.003, 0.0088], [0, -0.0046, 0.009], [0.0024, -0.003, 0.0088]], 0.0007, 5, 6)), '#1d1722', 'head');
}

export function addHair({ add }, place) {
  add(place(paintedScalp()), null, 'head', 'cap');
  add(place(scalp(JET, 40, 1.004)), null, 'head', 'capLine');
  [...bangs(), ...under(), ...swept(), ...wisps()].forEach((g) => add(place(g), null, 'head', 'hair'));
  sides().forEach(([s, g]) => add(place(g), null, (x, y) => { const w = smooth(HEAD[1] - y, 0.0, 0.1); return [['head', 1 - w], [`lock${s}`, w]]; }, 'hair'));
  [['L', 1], ['R', -1]].forEach(([s, k]) => {
    tailLocks(k).forEach(({ g, len }) => {
      const ts = g.userData.t; const last = TAIL_BONES - 1;
      add(place(g), null, (x, y, z, i) => { const f = Math.min(last, ts[i] * len * TAIL_BONES); const n = Math.floor(f); return [[`tail${s}${n}`, 1 - (f - n)], [`tail${s}${Math.min(last, n + 1)}`, f - n]]; }, 'hair');
    });
    scrunchie(add, place, k);
  });
}
