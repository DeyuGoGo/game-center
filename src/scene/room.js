// 店面：磨石子地、薄荷綠漆牆、日光燈、招牌、鋁門。機台沿 x 排，靠著 z = 0 的牆。
import { Geo, ring, mix, fillet, tube } from './geo.js';
import { onFace, glassD, faceNormal, TUBE } from './cab.js';
import { CABS, LAST, cabX } from './layout.js'; import { SPARE } from '../games.js';

export const R = { panel: 22, tapeWhite: 23, tapeMint: 24, tapeGlass: 25, clockFace: 54, coin: 55, cup: 56, cable: 57, paper: 58, tape: 59, straw: 60, floor: 32, mint: 33, white: 34, line: 35, ceil: 36, beam: 37, pipe: 38, tube: 39, batten: 40, signFrame: 41, signFace: 42, alu: 43, glass: 44, street: 45, poster: 46, box: 47, skirt: 48, far: 49, rod: 50, cap: 51, brass: 52, clip: 53 };
export const ROOM = { x0: -3.2, x1: LAST + 3.6, d: 4.5, h: 2.86, dado: 1.86, beams: [2.1, LAST + .3], beamH: .26, beamW: .3 };
// 日光燈：垂直於牆，雙管。第一盞在門口鏡頭的背後，照亮第一台的正面
export const LAMPS = [-2.4, .6, 4.1, LAST + 1.5], TUBES = LAMPS.flatMap(x => [-.055, .055].map(o => ({ x: x + o, y: 2.655, z0: 1.12, z1: 2.32, r: .0135 }))).map((t, i) => ({ ...t, e: [1, .93, .97, 1, 1, .62, .95, 1][i] }));   // e：燈管新舊不一，多亮
export const SIGN = { c: [3.42, 2.19, 1.36], w: 2.05, h: .56, t: .15, yaw: -Math.PI / 2 + .52, red: -.158 }; // 面朝開場的鏡頭
export const DOOR = { z0: .95, z1: 3.25, h: 2.12, open: .62 };
export const STREET = { edge: ROOM.x1 + .16, far: ROOM.x1 + 14.16, z0: -10.4, z1: 9.3, top: 7.4 };   // 門外的地從哪到哪、對街房子在哪、左右多寬、多高
export const MOTO = { x: ROOM.x1 + 1.8, z: 1.95, w: 1.85, ratio: .716 };   // 停在店門口的機車：離門多遠、車頭停到哪、車長、圖的高寬比
export const POSTERS = Array.from({ length: CABS - 1 }, (_, i) => ({ x: i + .5 + [.02, -.03, .01, .04, -.02, .03, 0][i], y: 2.175 + [0, .02, -.015, .01, 0, -.02, .015][i], w: .4, h: .566, r: [.012, -.018, .008, .02, -.01, .006, -.014][i] }));

const cyl = (g, a, b, r, seg, opt) => { // 任意兩點間的圓管
  const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d), n = d.map(v => v / L), ref = Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
  let u = [ref[1] * n[2] - ref[2] * n[1], ref[2] * n[0] - ref[0] * n[2], ref[0] * n[1] - ref[1] * n[0]]; const lu = Math.hypot(...u); u = u.map(v => v / lu);
  const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const dir = s => { const t = s * Math.PI * 2; return [0, 1, 2].map(k => u[k] * Math.cos(t) + v[k] * Math.sin(t)); };
  g.grid(seg, opt.nv ?? 1, (s, t) => { const q = dir(s); return [0, 1, 2].map(k => a[k] + d[k] * t + q[k] * r); }, { density: [1.1, .3], ...opt, wrap: true, normal: s => dir(s) });
};
const elbow = (g, p, a, b, R0, r, opt) => { // 90 度彎管：從方向 a 轉到方向 b，p 是轉角點
  const c = [0, 1, 2].map(k => p[k] - a[k] * R0 + b[k] * R0);
  const at = t => { const q = t * Math.PI / 2; return { o: [0, 1, 2].map(k => c[k] - b[k] * R0 * Math.cos(q) + a[k] * R0 * Math.sin(q)), n: [0, 1, 2].map(k => -b[k] * Math.cos(q) + a[k] * Math.sin(q)) }; };
  const w = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dir = (s, t) => { const { n } = at(t), x = s * Math.PI * 2; return [0, 1, 2].map(k => n[k] * Math.cos(x) + w[k] * Math.sin(x)); };
  g.grid(10, 8, (s, t) => { const { o } = at(t), q = dir(s, t); return [0, 1, 2].map(k => o[k] + q[k] * r); }, { density: .3, ...opt, wrap: true, normal: (s, t) => dir(s, t) });
};

export function buildRoom() {
  const g = new Geo(), { x0, x1, d, h, dado } = ROOM, W = x1 - x0, xz = (s, t, p) => [p[0], p[2]], xy = (s, t, p) => [p[0], p[1]], zy = (s, t, p) => [p[2], p[1]];
  // 地板多切幾格，照明內插比較準
  g.quad([x0, 0, d], [W, 0, 0], [0, 0, -d], { mat: R.floor, density: 1, uv: xz, tag: 'floor' });
  // 靠機台的牆：下綠上白，中間一道深綠線
  g.quad([x0, 0, 0], [W, 0, 0], [0, dado, 0], { mat: R.mint, density: 1, uv: xy, tag: 'wall' });
  g.quad([x0, dado, 0], [W, 0, 0], [0, .022, 0], { mat: R.line, density: .6, uv: xy });
  g.quad([x0, dado + .022, 0], [W, 0, 0], [0, h - dado - .022, 0], { mat: R.white, density: .9, uv: xy, tag: 'wall' });
  g.box([x0, 0, 0], [W, .09, .012], { mat: R.skirt, faces: 'YZ', density: .4 });
  // 鏡頭背後的牆與左牆：只出現在反射裡
  g.quad([x1, 0, d], [-W, 0, 0], [0, dado, 0], { mat: R.mint, density: .3, uv: xy }); g.quad([x1, dado, d], [-W, 0, 0], [0, h - dado, 0], { mat: R.white, density: .3, uv: xy });
  g.quad([x0, 0, d], [0, 0, -d], [0, dado, 0], { mat: R.mint, density: .35, uv: zy }); g.quad([x0, dado, d], [0, 0, -d], [0, h - dado, 0], { mat: R.white, density: .35, uv: zy });
  // 天花板與樑
  g.quad([x0, h, 0], [W, 0, 0], [0, 0, d], { mat: R.ceil, density: .55, uv: xz, tag: 'ceil' });
  for (const b of ROOM.beams) g.box([b - ROOM.beamW / 2, h - ROOM.beamH, 0], [ROOM.beamW, ROOM.beamH, d], { mat: R.beam, faces: 'xXy', density: .7 });

  // 盡頭的牆開一道門
  { const D = DOOR, wall = (z, y, w, hh, mat) => g.quad([x1, y, z], [0, 0, w], [0, hh, 0], { mat, density: .6, uv: zy });
    for (const [a, b] of [[0, D.z0], [D.z1, d]]) { wall(a, 0, b - a, dado, R.mint); wall(a, dado, b - a, .022, R.line); wall(a, dado + .022, b - a, h - dado - .022, R.white); }
    wall(D.z0, D.h, D.z1 - D.z0, h - D.h, R.white); door(g, D); }

  tubes(g); sign(g); pipes(g); posters(g); clock(g); cables(g); props(g);
  return g;
}

function door(g, D) {
  const x = ROOM.x1, f = .045, bar = (z, y, w, h, dx = 0, t = .04) => g.box([x + dx, y, z], [t, h, w], { mat: R.alu, faces: 'xyYzZ', density: .5 });
  // 門洞厚度
  g.quad([x, D.h, D.z1], [.16, 0, 0], [0, 0, D.z0 - D.z1], { mat: R.beam, density: .4, flip: false }); g.quad([x + .16, 0, D.z0], [-.16, 0, 0], [0, D.h, 0], { mat: R.beam, density: .4, flip: true }); g.quad([x, 0, D.z1], [.16, 0, 0], [0, D.h, 0], { mat: R.beam, density: .4, flip: true });
  // 上面一排氣窗
  const ty = 1.98 - f, W = D.z1 - D.z0; bar(D.z0, D.h - f, W, f); bar(D.z0, ty, W, f); bar(D.z0, 0, f, D.h); bar(D.z1 - f, 0, f, D.h);
  for (let i = 1; i < 4; i++) bar(D.z0 + W * i / 4 - f / 2, ty, f, D.h - ty);
  // 四片拉門：兩側固定，中間拉開
  const pw = W / 4, leaf = (z, dx) => { const s = .038; bar(z, .022, s, ty - .022, dx, .028); bar(z + pw - s, .022, s, ty - .022, dx, .028); bar(z, .022, pw, s + .02, dx, .028); bar(z, ty - s, pw, s, dx, .028); bar(z, .78, pw, s, dx, .028);
    g.quad([x + dx + .012, .06, z + s], [0, 0, pw - 2 * s], [0, .72, 0], { mat: R.panel, density: .4, uv: (s, t, p) => [p[2], p[1]] }); g.quad([x + dx + .014, .82, z + s], [0, 0, pw - 2 * s], [0, ty - .86, 0], { mat: R.glass, density: .3, uv: (s, t, p) => [p[2], p[1]] }); };
  leaf(D.z0, .02); leaf(D.z0 + pw * (1 - D.open), .055); leaf(D.z1 - pw, .02); leaf(D.z1 - pw * (2 - D.open), .055);
  for (let i = 0; i < 4; i++) g.quad([x + .02, ty + f, D.z0 + W * i / 4 + f / 2], [0, 0, W / 4 - f], [0, D.h - ty - 2 * f, 0], { mat: R.glass, density: .3, uv: (s, t, p) => [p[2], p[1]] });
  // 門檻：一整條鋁軌，兩道凸起，門片踩在上面
  g.box([x - .004, 0, D.z0], [.168, .013, W], { mat: R.alu, faces: 'xY', density: .5 }); for (const dx of [.030, .065]) g.box([x + dx, .013, D.z0], [.008, .011, W], { mat: R.alu, faces: 'xXY', density: .4 });
  // 門外：騎樓到對街的地面、對街的房子。顏色在網頁裡從同一張照片投影過去（materials.js 的 STREET）
  const { edge, far, z0, z1, top } = STREET; g.quad([edge, -.012, z0], [0, 0, z1 - z0], [far - edge, 0, 0], { mat: R.street, density: .01, uv: () => [0, 0], tag: 'street' }); g.quad([far, -.012, z0], [0, 0, z1 - z0], [0, top, 0], { mat: R.street, density: .01, uv: () => [0, 0], tag: 'street' });
}

function tubes(g) {
  const h = ROOM.h, xs = [...new Set(TUBES.map((t, i) => i >> 1))].map(i => (TUBES[i * 2].x + TUBES[i * 2 + 1].x) / 2);
  for (const t of TUBES) { cyl(g, [t.x, t.y, t.z0], [t.x, t.y, t.z1], t.r, 14, { mat: R.tube, density: .15 });
    for (const [a, b] of [[t.z0 - .004, t.z0 + .022], [t.z1 - .022, t.z1 + .004]]) cyl(g, [t.x, t.y, a], [t.x, t.y, b], t.r + .0006, 14, { mat: R.cap, density: .2 });
    for (const [a, b] of [[t.z0 - .03, t.z0 - .004], [t.z1 + .004, t.z1 + .03]]) g.box([t.x - .014, t.y - .02, Math.min(a, b)], [.028, .075, Math.abs(b - a)], { mat: R.batten, density: .3 }); }
  for (const x of xs) { // 燈座：白色鐵殼，梯形截面，兩根吊桿
    const y = 2.69, z0 = 1.09, z1 = 2.35, sec = [[-.075, y + .012], [-.045, y + .062], [.045, y + .062], [.075, y + .012], [.03, y - .002], [-.03, y - .002]];
    for (let i = 0; i < sec.length; i++) { const a = sec[i], b = sec[(i + 1) % sec.length]; g.quad([x + a[0], a[1], z0], [b[0] - a[0], b[1] - a[1], 0], [0, 0, z1 - z0], { mat: R.batten, density: .5, flip: true }); }
    for (const z of [z0, z1]) g.flat(sec, [], (u, v) => [x + u, v, z], [0, 0, z === z0 ? -1 : 1], { mat: R.batten, density: .3 });
    for (const z of [1.34, 2.1]) cyl(g, [x, y + .06, z], [x, h, z], .006, 8, { mat: R.rod, density: [1.1, .2] });
  }
}

// 多邊形切一刀，留上半或下半
const clip = (poly, y, up) => { const out = [], side = p => up ? p[1] >= y : p[1] <= y; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; if (side(a)) out.push(a); if (side(a) !== side(b)) { const t = (y - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, y]); } }); return out; };
export const signAt = () => { const { c, yaw } = SIGN, cs = Math.cos(yaw), sn = Math.sin(yaw); return (x, y, z) => [c[0] + x * cs + z * sn, c[1] + y, c[2] - x * sn + z * cs]; };
function sign(g) {
  const P = signAt(), S = SIGN, O = P(0, 0, 0), dir = v => { const q = P(...v); return q.map((a, i) => a - O[i]); }, f = .034, r = .035;
  const box = ring(S.w / 2, S.h / 2, r, { corner: 5, side: 1 }).slice(0, -1), hole = ring(S.w / 2 - f, S.h / 2 - f, .014, { corner: 4, side: 1 }).slice(0, -1);
  for (const s of [1, -1]) {
    g.flat(box, [hole], (x, y) => P(x * s, y, s * S.t / 2), dir([0, 0, s]), { mat: R.signFrame, density: .7 });
    for (const up of [1, 0]) g.flat(clip(hole, S.red, up), [], (x, y) => P(x * s, y, s * (S.t / 2 - .008)), dir([0, 0, s]), { mat: R.signFace, density: .4, uv: p => [p[0] / S.w + .5, p[1] / S.h + .5], tag: 'sign' });
    const loop = [...hole, hole[0]]; g.grid(loop.length - 1, 1, (a, t) => { const [x, y] = loop[Math.round(a * (loop.length - 1))]; return P(x * s, y, s * (S.t / 2 - .008 * t)); }, { mat: R.signFrame, density: .3, wrap: true, out: p => { const [x, y] = [0, 0]; return O.map((v, i) => v - p[i]); } });
  }
  const loop = [...box, box[0]]; g.grid(loop.length - 1, 1, (a, t) => { const [x, y] = loop[Math.round(a * (loop.length - 1))]; return P(x, y, (t - .5) * S.t); }, { mat: R.signFrame, density: .6, wrap: true, out: p => p.map((v, i) => v - O[i]) });
  for (const x of [-.72, .72]) { cyl(g, P(x, S.h / 2, 0), P(x, ROOM.h - S.c[1], 0), .011, 10, { mat: R.rod, density: [1.1, .3] }); cyl(g, P(x, ROOM.h - S.c[1] - .012, 0), P(x, ROOM.h - S.c[1], 0), .04, 16, { mat: R.rod, density: .3 }); }
}

function pipes(g) {
  const h = ROOM.h, o = { mat: R.pipe }, r = .0095, z = .022;
  // 沿牆頂走的明管，兩處往下接電箱
  for (const [y, k] of [[h - .1, 0], [h - .135, 1]]) cyl(g, [ROOM.x0, y, z], [ROOM.x1, y, z], r, 10, { ...o, nv: 1 });
  for (const x of [3.06, LAST + .52]) { cyl(g, [x, h - .1, z], [x, 2.36, z], r, 10, o); cyl(g, [x + .05, h - .135, z], [x + .05, 2.36, z], r, 10, o); g.box([x - .075, 2.1, 0], [.2, .27, .095], { mat: R.box, faces: 'xXyYZ', density: .7, uv: (s, t) => [s, t] }); }
  for (let x = ROOM.x0 + .4; x < ROOM.x1; x += 1.15) g.box([x, h - .152, 0], [.018, .07, .034], { mat: R.clip, faces: 'xXyYZ', density: .3 });
  // 天花板上接日光燈的管：接進出線盒，吊桿從盒子中間穿下來；另一根吊桿只有一片蓋
  const ring = r => Array.from({ length: 24 }, (_, i) => [Math.cos(i / 12 * Math.PI) * r, Math.sin(i / 12 * Math.PI) * r]);
  for (const x of LAMPS) { cyl(g, [x, h - .013, .03], [x, h - .013, 1.305], .0085, 8, o);
    for (const [z, r, d] of [[1.34, .04, .026], [2.1, .024, .007]]) { cyl(g, [x, h - d, z], [x, h, z], r, 24, { ...o, density: .8 }); g.flat(ring(r), [], (u, v) => [x + u, h - d, z + v], [0, -1, 0], { ...o, density: .8 }); } }
}

// 膠帶：一小條，中心 (u, v)、角度 a。P 把紙上的位置換成店裡的位置，uv 記的是紙的座標，網頁裡用來看透底下的圖
function tape(g, P, i, [w, h], [u0, v0, a, L = .066, B = .019], mat, out, cell = v => v) {
  const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), at = (p, q) => { const x = (p - .5) * L, y = (q - .5) * B; return [u0 + x * c - y * s, v0 + x * s + y * c]; };
  g.grid(5, 1, (p, q) => P(...at(p, q)), { mat, density: .6, uv: (p, q) => { const [u, v] = at(p, q); return [(i * 2 + 1 + u / w) / 16, cell(v / h + .5)]; }, out: () => out });
}
const HUNG = [[[-1, 1, 42], [1, 1, -46]], [[-.62, 1.02, 88], [.60, 1.02, 93]], [[-1, 1, 38], [1, 1, -41], [-1, -1, -45]], [[-1, 1, 47], [.7, 1.02, 86]], [[-.66, 1.02, 95], [1, 1, -39]], [[-1, 1, 44], [1, 1, -48], [1, -1, 40]], [[-1, 1, 36], [1, 1, -44]]];   // 每張海報貼在哪幾個角、幾度
function posters(g) {
  POSTERS.forEach((p, i) => { const c = Math.cos(p.r), s = Math.sin(p.r), P = (u, v, d) => [p.x + u * c - v * s, p.y + u * s + v * c, .0025 + d];
    // 紙的下緣微微翹起
    g.grid(6, 10, (a, b) => { const u = (a - .5) * p.w, v = (b - .5) * p.h, lift = .012 * Math.max(0, 1 - b * 3.2) ** 2 * (.6 + .4 * Math.sin(a * 5 + i)); return P(u, v, lift); }, { mat: R.poster, density: .5, tag: 'poster', uv: (a, b) => [(i + a) / 8, b], out: () => [0, 0, 1] });
    for (const [x, y, a] of HUNG[i]) tape(g, (u, v) => P(u, v, .0014 + (y < 0 ? .012 : 0)), i, [p.w, p.h], [x * (p.w / 2 - .008), y * (p.h / 2 - .008), a], R.tapeWhite, [0, 0, 1]); });
  // 最後一台還沒有遊戲：螢幕上貼一張手寫的「調整中」
  if (SPARE) { const w = .27, c = Math.cos(-.055), q = Math.sin(-.055), note = (u, v, d) => { const x = u * c - v * q - .012, y = u * q + v * c + .006; return onFace(cabX(CABS - 1) + x, TUBE.s + y, glassD(x, y) + .0022 + d); };
  for (const [x, y, a] of [[-.60, 1.0, 84], [.58, 1.0, 97]]) tape(g, (u, v) => note(u, v, .0014), 7, [w, w], [x * w / 2, y * w / 2, a, .075, .024], R.tapeGlass, faceNormal, v => 1 - (1 - v) * 512 / 724);
  g.grid(10, 10, (a, b) => { const u = (a - .5) * w, v = (b - .5) * w, x = u * c - v * q - .012, y = u * q + v * c + .006, lift = .014 * Math.max(0, a * 1.7 - b * 1.5 - .75) ** 2 + .004 * Math.max(0, 1 - a * 2 - b * 2) ** 2; return onFace(cabX(CABS - 1) + x, TUBE.s + y, glassD(x, y) + .0022 + lift); },
    { mat: R.poster, density: 1, tag: 'poster', uv: (a, b) => [(7 + a) / 8, 1 - (1 - b) * 512 / 724], out: () => faceNormal }); }
  // 門邊的牆上貼一張「請勿拍打機台」
  for (const [x, y, a] of [[-1, 1, 43], [1, 1, -47], [-1, -1, -40], [1, -1, 45]]) tape(g, (u, v) => { const r = .022; return [ROOM.x1 - .0045 - (y < 0 ? .010 : 0), 1.40 + u * r + v, .50 + u - v * r]; }, 7, [.62, .257], [x * .302, y * .120, a], R.tapeMint, [-1, 0, 0], v => v * 212 / 724);
  g.grid(8, 5, (a, b) => { const u = (a - .5) * .62, v = (b - .5) * .257, r = .022; return [ROOM.x1 - .003 - .010 * Math.max(0, 1 - b * 2.4) ** 2 * (.5 + .5 * Math.sin(a * 4 + 1)), 1.40 + u * r + v, .50 + u - v * r]; },
    { mat: R.poster, density: 1, tag: 'poster', uv: (a, b) => [(7 + a) / 8, b * 212 / 724], out: () => [-1, 0, 0] });
}

// 時鐘：指針在網頁裡依現在時間畫
export const CLOCK = { x: -.62, y: 2.2, r: .15 };
function clock(g) {
  const { x, y, r } = CLOCK, place = p => [x + p[0], y - p[2], p[1]], turn = n => [n[0], -n[2], n[1]];
  g.lathe([[r + .012, 0], [r + .012, .022], [r + .009, .029], [r + .002, .031], [r - .004, .027], [r - .005, .018]], 48, { mat: R.clip, place, turn, density: .8 });
  g.lathe([[r - .004, .018], [0, .018]], 48, { mat: R.clockFace, place, turn, density: .8, uv: (s, t) => { const a = s * Math.PI * 2, q = 1 - t; return [.5 + Math.cos(a) * q * .5, .5 - Math.sin(a) * q * .5]; } });
}
// 垂下來的電線：從牆上明管接到機台後面
function cables(g) {
  const run = (pts, r) => tube(g, pts, r, { mat: R.cable, density: [1.1, .35] });
  run([[3.04, 2.12, .02], [3.05, 1.93, .014], [3.14, 1.74, .012], [3.33, 1.60, .013], [3.45, 1.36, .013], [3.49, .95, .012], [3.50, .5, .014], [3.47, .25, .02], [3.36, .12, .05]], .0042);
  run([[3.08, 2.12, .02], [3.10, 1.95, .015], [3.21, 1.79, .013], [3.40, 1.63, .014], [3.50, 1.34, .013], [3.53, .9, .012], [3.54, .4, .016], [3.61, .18, .03]], .0042);
  run([[.50, 2.12, .02], [.485, 1.85, .014], [.50, 1.5, .012], [.47, 1.1, .014], [.45, .6, .012], [.42, .2, .04]].map(([x, y, z]) => [LAST + x, y, z]), .0042);
}
// 檯面上的東西：排隊用的十元硬幣、喝到一半的紅茶
const onDeck = (cab, x, z) => [cab + x, .742 + Math.tan(5.5 * Math.PI / 180) * (.905 - z), z];
export const PROPS = { coins: [[0, -.146, .716, 4], [0, -.109, .7225, 1], [3, -.045, .726, 2]], cup: [4, .328, .800] };
function props(g) {
  const tl = 5.5 * Math.PI / 180, ct = Math.cos(tl), st = Math.sin(tl), put = (o, dy = 0) => ({ place: p => [o[0] + p[0], o[1] + (p[1] + dy) * ct - p[2] * st, o[2] + (p[1] + dy) * st + p[2] * ct], turn: n => [n[0], n[1] * ct - n[2] * st, n[1] * st + n[2] * ct] });
  for (const [cab, x, z, n] of PROPS.coins) for (let i = 0; i < n; i++) { const o = onDeck(cab, x + Math.sin(i * 2.3 + x * 40) * .0012, z + Math.cos(i * 3.1) * .0012); g.lathe([[.0126, 0], [.0130, .0004], [.0130, .0016], [.0126, .0020], [.0112, .0019], [.0108, .0016], [0, .0016]], 28, { mat: R.coin, ...put(o, .0002 + i * .0021), density: .9 }); }
  const [c, x, z] = PROPS.cup, o = onDeck(c, x, z); // 塑膠杯本身近乎透明，直接做成裝著紅茶的樣子
  g.lathe([[0, .001], [.027, .001], [.0285, .004], [.0375, .088], [.0385, .094]], 32, { mat: R.cup, ...put(o), density: .8, uv: (s, t) => [s, t] }); g.lathe([[.0385, .094], [.0405, .0955], [.0405, .099], [.0385, .1005], [.034, .1006], [0, .1004]], 32, { mat: R.tape, ...put(o), density: .8 });
  cyl(g, [o[0] + .004, o[1] + .098, o[2] + .010], [o[0] + .026, o[1] + .172, o[2] + .004], .0032, 10, { mat: R.straw, density: [1.2, .5] });
}
