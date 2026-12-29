// 機台：1990 年代日本坐式機台的比例（寬 75、深 92、高 160 公分，29 吋 4:3 映像管）。
// 原點在機台正下方、靠牆那一側；x 向右、y 向上、z 朝玩家。
import { Geo, fillet, ring, lerpRing, mix, smooth, tube } from './geo.js';
import PANELS from './panel.json' with { type: 'json' };

export const M = { shell: 0, bezel: 1, deck: 2, chrome: 3, rubber: 4, groove: 5, steel: 6, stick: 7, b1: 8, b2: 9, b3: 10, start: 11, acrylic: 12, screen: 13, marquee: 14, cards: 15, sticker: 16, lampRim: 17, hole: 18, white: 19, tape: 26 };

// ── 尺寸 ──
const TILT = 20 * Math.PI / 180, TAN = Math.tan(TILT), COS = Math.cos(TILT), SIN = Math.sin(TILT);
export const CAB = {
  w: .75, d: .93, h: 1.6, pitch: 1.0, back: .05,
  face: { y: .862, z: .632 },                          // 螢幕那片斜面的起點
  window: { w: .63, h: .574, r: .058, s: .012 },        // 黑框的外緣；s 是離斜面起點多遠
  tube: { w: .548, h: .411, r: .03, bulge: .021, up: .328, depth: .036 }, // 映像管：up 是中心離窗底多高
  marquee: { w: .56, h: .092, r: .022 }
};
const faceZ = y => CAB.face.z - (y - CAB.face.y) * TAN;
// 斜面座標：x 左右、s 沿斜面往上、d 往外凸 → 空間
export const onFace = (x, s, d = 0) => [x, CAB.face.y + s * COS + d * SIN, CAB.face.z - s * SIN + d * COS];
export const faceNormal = [0, SIN, COS], faceUp = [0, COS, -SIN];
export const glassD = (x, y) => { const T = CAB.tube; return -T.depth - T.bulge * .15 + T.bulge * (1 - (x / (T.w / 2)) ** 2 * .56 - (y / (T.h / 2)) ** 2 * .44); };
// 機身上的細縫（門縫、側面接縫、散熱孔）由網頁的著色器畫，遠看才不會變虛線
export const CUTS = { gap: .0034, doors: [[-.082, .262, .372, .336, .016], [.196, .335, .15, .19, .012], [.196, .165, .15, .132, .012]], seam: { y0: .80, y1: 1.545, off: .115, amp: .018, w: .003 }, side: [[1.18, 1.27, .30], [.14, .24, .36]], front: { x: -.205, y0: .125, y1: .175, n: 7, step: .011 }, slope: [CAB.face.y, CAB.face.z, TAN] };
// 貼紙與紙膠帶（marks.webp 的第 2i、2i+1 格）：正面的 x、y、邊長、轉幾度
export const MARKS = [[[-.282, .826, .062, -9]], [[.10, .823, .150, 1.6], [-.285, .824, .066, 7]], [[.283, .826, .064, 11]], [[-.284, .828, .064, 8]], [[.285, .824, .060, -14], [-.14, .823, .150, -1.4]], [null, [.286, .826, .064, 6]], [[.284, .825, .066, -6], [-.15, .822, .150, 1.2]], [[-.284, .826, .062, -12]]];
export const TUBE = { s: CAB.window.s + CAB.tube.up, center: onFace(0, CAB.window.s + CAB.tube.up, -CAB.tube.depth) };

// ── 水平切面放樣：一圈 U 形輪廓（左側 → 左前角 → 正面 → 右前角 → 右側）──
function outline({ y, hw, zf, zb = CAB.back, rc, bow = 0, tilt = 0, zr = 0, hb = 9 }, sides, corner, fronts) {
  const out = [], push = (x, z) => { const k = bow * (x / hw) ** 2, zz = zb + (z - zb) * (1 - k / (zf - zb)); out.push([x, y + tilt * (zr - zz), zz]); };
  const wide = z => mix(Math.min(hw, hb), hw, smooth(.30, .60, z)); // 控制台往後收進機身
  for (let i = 0; i < sides; i++) { const z = mix(zb, zf - rc, i / sides); push(-wide(z), z); }
  for (let i = 0; i <= corner; i++) { const a = Math.PI - i / corner * Math.PI / 2; push(-hw + rc + Math.cos(a) * rc, zf - rc + Math.sin(a) * rc); }
  for (const x of fronts) push(x * (hw - rc), zf);
  for (let i = 0; i <= corner; i++) { const a = Math.PI / 2 - i / corner * Math.PI / 2; push(hw - rc + Math.cos(a) * rc, zf - rc + Math.sin(a) * rc); }
  for (let i = 1; i <= sides; i++) { const z = mix(zf - rc, zb, i / sides); push(wide(z), z); }
  return out;
}
const steps = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const FRONTS = [-.8, -.6, -.4, -.2, 0, .2, .4, .6, .8];

// 一段放樣拆成左、正、右三張圖表，攤平才不會變形
function loft(g, sections, { mat, sides = 2, corner = 8, fronts = FRONTS, cut = null, density = 1, smoothTag = 'shell', last = null }) {
  const rows = sections.map(s => outline(s, sides, corner, fronts)), n = rows[0].length - 1, a = sides + corner, b = a + fronts.length + 1, mid = [0, .8, .4];
  const G = (j, i) => rows[Math.min(rows.length - 1, Math.max(0, j))][Math.min(n, Math.max(0, i))], d = (p, q) => p.map((v, k) => v - q[k]);
  let vote = 0; const N = rows.map((row, j) => row.map((p, i) => { const u = d(G(j, i + 1), G(j, i - 1)), v = d(G(j + 1, i), G(j - 1, i)), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1; vote += Math.sign(m.reduce((a, x, k) => a + x * (p[k] - mid[k]), 0)); return m.map(x => x / l); })).map((row, j) => row.map(m => last && j === rows.length - 1 ? last : m.map(x => x * Math.sign(vote))));
  const part = (from, to, j0, j1) => g.grid(to - from, j1 - j0, (s, t) => rows[j0 + Math.round(t * (j1 - j0))][from + Math.round(s * (to - from))],
    { mat, density, tag: smoothTag, normal: (s, t) => N[j0 + Math.round(t * (j1 - j0))][from + Math.round(s * (to - from))], uv: (s, t, p) => [p[0], p[1]] });
  part(0, a, 0, rows.length - 1); part(b, n, 0, rows.length - 1);
  if (!cut) part(a, b, 0, rows.length - 1); else { if (cut[0] > 0) part(a, b, 0, cut[0]); if (cut[1] < rows.length - 1) part(a, b, cut[1], rows.length - 1); }
  return { rows, a, b };
}

// ── 小零件 ──
const dome = (r, h, n = 6) => steps(n, t => [r * Math.cos(t * Math.PI / 2), h * Math.sin(t * Math.PI / 2)]);
function placeOn(origin, normal, up = [0, 0, -1]) { // 局部 y 軸 → normal
  const n = normal, d = up[0] * n[0] + up[1] * n[1] + up[2] * n[2]; let f = up.map((v, i) => v - n[i] * d); const l = Math.hypot(...f); f = f.map(v => v / l);
  const r = [n[1] * f[2] - n[2] * f[1], n[2] * f[0] - n[0] * f[2], n[0] * f[1] - n[1] * f[0]]; // 右手
  const turn = v => [0, 1, 2].map(k => r[k] * v[0] + n[k] * v[1] - f[k] * v[2]);
  return { turn, place: p => { const q = turn(p); return [origin[0] + q[0], origin[1] + q[1], origin[2] + q[2]]; } };
}
function screw(g, o, n, r = .0042) {
  const at = placeOn(o, n); g.lathe([[r, 0], [r, .0008], [r * .8, .0018], [0, .0022]], 10, { mat: M.steel, ...at, density: .3 });
  g.lathe([[r * .5, .0021], [0, .0024]], 6, { mat: M.groove, ...at, density: .2 });
}
// 圓角薄板：外圈一道暗縫、板邊小倒角、板面
function plate(g, frame, w, h, r, { mat = M.shell, raise = .003, gap = .003, density = 1, uv, holes = [], bevel = .0022, seat = 0, seg = 5 }) {
  const { P, n } = frame, o = { corner: seg, side: Math.max(1, Math.round(Math.max(w, h) / .05)) }, A = ring(w / 2 + gap, h / 2 + gap, r + gap, o), B = ring(w / 2, h / 2, r, o), C = ring(w / 2 - bevel, h / 2 - bevel, Math.max(.0005, r - bevel), o), m = A.length - 1;
  const strip = (R0, d0, R1, d1, material, k = 1) => g.grid(m, k, (s, t) => { const i = Math.round(s * m), p = [mix(R0[i][0], R1[i][0], t), mix(R0[i][1], R1[i][1], t)]; return P(p[0], p[1], mix(d0, d1, t)); }, { mat: material, density: density * .6, tag: 'plate', wrap: true, out: p => n });
  if (gap) strip(A, seat + .0004, B, seat + .0004, M.groove); strip(B, seat, B, raise - bevel, mat); strip(B, raise - bevel, C, raise, mat, 2);
  g.flat(C.slice(0, -1), holes, (x, y) => P(x, y, raise), n, { mat, density, uv: uv ?? (p => p) });
}
const lockAt = (g, o, n) => { const at = placeOn(o, n); g.lathe([[.0105, 0], [.0105, .002], [.0092, .0034], [.0078, .0034], [.0078, .0012]], 18, { mat: M.chrome, ...at, density: .4 }); g.lathe([[.0078, .0014], [0, .0014]], 14, { mat: M.steel, ...at, density: .3 }); g.lathe([[.0016, .0016], [0, .0016]], 6, { mat: M.groove, ...at, density: .2 }); };

// ── 機台 ──
export function buildCab() {
  const g = new Geo();

  // 下半身連控制台：由下往上，先是直的門面，凹弧往外翻，再收成圓唇
  const low = [], base = { zb: CAB.back, hb: .3555 }, top = { zb: CAB.back }, tiltDeck = Math.tan(5.5 * Math.PI / 180);
  const LIP = { hw: .384, zf: .905, rc: .085, bow: .03 }, FOOT = { hw: .3555, zf: .668, rc: .05, bow: .004 };
  const between = t => ({ hw: mix(FOOT.hw, LIP.hw, t), zf: mix(FOOT.zf, LIP.zf, t), rc: mix(FOOT.rc, LIP.rc, t), bow: mix(FOOT.bow, LIP.bow, t) });
  low.push({ ...base, ...FOOT, y: .062, zf: FOOT.zf - .016 });
  for (let i = 1; i <= 4; i++) low.push({ ...base, ...FOOT, y: mix(.062, .47, i / 4), zf: FOOT.zf - .016 * (1 - i / 4) });
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 2 * .93; low.push({ ...base, ...between((1 - Math.cos(a)) * .87), y: .47 + .152 * Math.sin(a) }); }
  const under = low.at(-1), y0 = .663;
  for (let i = 1; i <= 8; i++) { const k = i / 8, c = Math.sin(k * Math.PI / 2); low.push({ ...base, hw: mix(under.hw, LIP.hw, c), zf: mix(under.zf, LIP.zf, c), rc: mix(under.rc, LIP.rc, k), bow: mix(under.bow, LIP.bow, k), y: mix(under.y, y0, 1 - Math.cos(k * Math.PI / 2)) }); }
  const topY = .742, r2 = .02; // 唇的上緣
  for (let i = 0; i <= 2; i++) low.push({ ...base, ...LIP, y: mix(y0, topY - r2, (i + 1) / 3), tilt: tiltDeck * smooth(0, 2, i + .4), zr: LIP.zf });
  for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2, k = r2 * (1 - Math.cos(a)); low.push({ ...base, ...LIP, hw: LIP.hw - k, zf: LIP.zf - k, rc: LIP.rc - k, y: topY - r2 + r2 * Math.sin(a), tilt: tiltDeck, zr: LIP.zf }); }
  const deckN = (() => { const l = Math.hypot(1, tiltDeck); return [0, 1 / l, tiltDeck / l]; })(), lower = loft(g, low, { mat: M.shell, sides: 14, corner: 10, last: deckN });
  const rim = lower.rows.at(-1), deckY = z => topY + tiltDeck * (LIP.zf - z);
  // 檯面：只做到上半身底下
  const cutZ = .3, deckEdge = rim.filter(p => p[2] >= cutZ).map(p => [p[0], p[2]]);
  g.flat([[deckEdge[0][0], cutZ], ...deckEdge, [deckEdge.at(-1)[0], cutZ]], [], (x, z) => [x, deckY(z), z], deckN, { mat: M.shell, tag: 'shell', uv: p => p });

  // 腳座：黑色踢腳，縮進去一點
  { const f = [{ ...base, ...FOOT, hw: FOOT.hw - .012, zf: FOOT.zf - .03, rc: .04, y: 0 }, { ...base, ...FOOT, hw: FOOT.hw - .012, zf: FOOT.zf - .03, rc: .04, y: .066 }]; loft(g, f, { mat: M.rubber, sides: 1, corner: 4, fronts: [0], density: .4, smoothTag: 'foot' }); }

  // 上半身：底部外翻接檯面 → 斜面 → 上緣燈箱 → 圓頂
  const up = [], topH = CAB.h, winS0 = CAB.window.s, winS1 = winS0 + CAB.window.h, yOf = s => CAB.face.y + s * COS;
  const RC = .034, taper = y => .3565 - .006 * smooth(.95, 1.55, y);
  for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2, k = 1 - Math.sin(a), yy = mix(.758, .85, 1 - Math.cos(a)); up.push({ ...top, y: yy, hb: taper(yy), hw: taper(yy) + .019 * k, zf: faceZ(yy) + .062 * k, rc: RC + .045 * k, bow: .012 * k }); }
  const j0 = up.length; up.push({ ...top, y: yOf(winS0), hw: taper(.9), zf: faceZ(yOf(winS0)), rc: RC });
  for (let i = 1; i <= 5; i++) { const y = yOf(mix(winS0, winS1, i / 5)); up.push({ ...top, y, hw: taper(y), zf: faceZ(y), rc: RC }); }
  const j1 = up.length - 1, hood = y => .024 * smooth(yOf(winS1) + .002, yOf(winS1) + .03, y), r3 = .05;
  for (let i = 1; i <= 6; i++) { const y = mix(yOf(winS1), yOf(winS1) + .032, i / 6); up.push({ ...top, y, hw: taper(y), zf: faceZ(y) + hood(y), rc: RC }); }
  up.push({ ...top, y: topH - r3, hw: taper(topH - r3), zf: faceZ(topH - r3) + hood(9), rc: RC });
  for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2, k = r3 * (1 - Math.cos(a)), y = topH - r3 + r3 * Math.sin(a); up.push({ ...top, y, hw: taper(y) - k, zf: faceZ(y) + hood(9) - k, rc: RC - k * .35 }); }
  const upper = loft(g, up, { mat: M.shell, sides: 12, corner: 10, cut: [j0, j1], last: [0, 1, 0] });
  { const t = upper.rows.at(-1); g.flat(t.map(p => [p[0], p[2]]), [], (x, z) => [x, topH, z], [0, 1, 0], { mat: M.shell, tag: 'shell', density: .5 }); }
  g.quad([CAB.w / 2 - .03, .06, CAB.back + .001], [-(CAB.w - .06), 0, 0], [0, topH - .1, 0], { mat: M.rubber, density: .2 });

  // 斜面開窗：外框的左右兩邊要跟放樣的格點對齊
  const L = [], Rr = []; for (let j = j0; j <= j1; j++) { const row = upper.rows[j], s = (row[upper.a][1] - CAB.face.y) / COS; L.push([row[upper.a][0], s]); Rr.push([row[upper.b][0], s]); }
  const fx = j => { const row = upper.rows[j]; return Array.from({ length: upper.b - upper.a - 1 }, (_, i) => [row[upper.a + 1 + i][0], (row[upper.a][1] - CAB.face.y) / COS]); };
  const W = CAB.window, wc = W.s + W.h / 2, RO = { corner: 10, side: 8 }, hole = ring(W.w / 2 - .0002, W.h / 2 - .0002 - .006, W.r, { ...RO, cy: wc });
  g.flat([...fx(j0), ...Rr, ...fx(j1).reverse(), ...L.reverse()], [hole.slice(0, -1)], (x, s) => onFace(x, s), faceNormal, { mat: M.shell, tag: 'shell', uv: p => p });

  // 窗緣小圓角往內收，再接黑框漏斗
  const T = CAB.tube, tc = W.s + T.up, edge = (d, i) => ring(W.w / 2 - i, W.h / 2 - .006 - i, W.r - i * .5, { ...RO, cy: wc });
  const LR = .0042, onto = f => { const m = hole.length - 1; return (s, t) => f(Math.round(s * m), t); }, band = { density: 1, wrap: true, tag: 'bezel', uv: (s, t, p) => [p[0], (p[1] - CAB.face.y) / COS] };
  { const rim = steps(6, t => edge(0, LR * Math.sin(t * Math.PI / 2))); g.grid(hole.length - 1, 6, onto((i, t) => { const e = rim[Math.round(t * 6)][i]; return onFace(e[0], e[1], -LR * (1 - Math.cos(t * Math.PI / 2))); }), { ...band, mat: M.shell, out: () => faceNormal }); }
  const outer = edge(0, LR - .0006), shoulder = edge(0, .012), inR = ring(T.w / 2 + .004, T.h / 2 + .004, T.r + .006, { ...RO, cy: tc }), thR = ring(T.w / 2 - .004, T.h / 2 - .004, T.r, { ...RO, cy: tc });
  // 黑框一體成形：外緣 → 肩 → 漏斗 → 收進管面
  { const dip = i => glassD(inR[i][0], inR[i][1] - tc) + .009, A = 3, B = 12, C = 4, lerp = (P, Q, i, u) => [mix(P[i][0], Q[i][0], u), mix(P[i][1], Q[i][1], u)];
    g.grid(hole.length - 1, A + B + C, onto((i, t) => { const k = Math.round(t * (A + B + C)); let p, d;
      if (k <= A) { const u = k / A; p = lerp(outer, shoulder, i, 1 - Math.cos(u * Math.PI / 2)); d = mix(-LR - .0016, -.0034, Math.sin(u * Math.PI / 2)); }
      else if (k <= A + B) { const u = (k - A) / B; p = lerp(shoulder, inR, i, u); d = mix(-.0034, dip(i), 1 - Math.cos(u * Math.PI / 2)); }
      else { const a = (k - A - B) / C * Math.PI / 2; p = lerp(inR, thR, i, 1 - Math.cos(a)); d = mix(dip(i), glassD(thR[i][0], thR[i][1] - tc) - .001, Math.sin(a)); }
      return onFace(p[0], p[1], d); }), { ...band, mat: M.bezel, out: () => faceNormal }); }

  // 映像管玻璃：微凸，四角圓。圖表的 uv 是 0–1 的畫面座標
  g.grid(20, 16, (s, t) => { const x = (s - .5) * T.w, y = (t - .5) * T.h; return onFace(x, tc + y, glassD(x, y)); }, { mat: M.screen, density: .35, uv: (s, t) => [s, t], out: () => faceNormal, tag: 'screen' });

  // 上緣燈箱：黃邊壓條 + 透光片
  { const q = CAB.marquee, sc = (topH - r3 - .005 + yOf(winS1) + .032) / 2, s0 = (sc - CAB.face.y) / COS, off = .024, P = (x, y, d) => onFace(x, s0 + y, off * COS + d);
    plate(g, { P: (x, y, d) => onFace(x, s0 + .004 + y, off * COS + d), n: faceNormal }, q.w + .016, q.h + .016, q.r + .008, { mat: M.lampRim, raise: .0035, gap: .0025, density: .6, seg: 14, holes: [ring(q.w / 2, q.h / 2, q.r, { corner: 14, side: 1 }).slice(0, -1)] });
    const rr = ring(q.w / 2, q.h / 2, q.r, { corner: 14, side: 1 }).slice(0, -1); g.flat(rr, [], (x, y) => onFace(x, s0 + .004 + y, off * COS + .0022), faceNormal, { mat: M.marquee, density: .8, tag: 'marquee', uv: p => [p[0] / q.w + .5, p[1] / q.h + .5] }); }

  // 說明卡：黑框下緣前面一條壓克力夾三張卡
  { const cy = W.s + .058, dz = .0065, w = .535, h = .086, P = (x, y, d) => onFace(x, cy + y, dz + d - (.0) );
    plate(g, { P, n: faceNormal }, w, h, .004, { mat: M.acrylic, raise: .002, gap: 0, density: .7, seat: -.012 });
    for (let i = 0; i < 3; i++) { const cw = .146, ch = .072, x = (i - 1) * .1665; g.quad(P(x - cw / 2, -ch / 2, .0026), [cw, 0, 0], faceUp.map(v => v * ch), { mat: M.cards, density: 1, tag: 'cards', uv: (s, t) => [(i + s) / 3, t] }); }
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) screw(g, P(x * (w / 2 - .009), y * (h / 2 - .009), .002), faceNormal, .0048); }

  // 控制面板：黑底點紋的薄板，四角螺絲
  const zc = .772, dp = (x, v, d = 0) => { const z = zc - v * Math.cos(Math.atan(tiltDeck)); return [x + deckN[0] * d, deckY(z) + deckN[1] * d, z + deckN[2] * d]; }, DECK = { P: dp, n: deckN };
  const pan = fillet([[-.336, -.098, .05], [0, -.121, .9], [.336, -.098, .05], [.322, .078, .03], [-.322, .078, .03]], { seg: 14 }); panel(g, pan, DECK);
  for (const [x, v] of [[-.302, -.083], [.302, -.083], [-.296, .062], [.296, .062]]) screw(g, dp(x, v, .0016), deckN, .0045);

  // 下半身的門、投幣箱、通風孔、鎖
  { const y1 = .062, y2 = .47, zA = FOOT.zf - .016, zB = FOOT.zf, n = (() => { const v = [0, -(zB - zA), y2 - y1], l = Math.hypot(...v); return v.map(q => q / l); })();
    const P = (x, y, d) => [x + 0, y + n[1] * d, mix(zA, zB, (y - y1) / (y2 - y1)) - FOOT.bow * (x / FOOT.hw) ** 2 + n[2] * d], at = (cx, cy) => ({ P: (x, y, d) => P(cx + x, cy + y, d), n });
    plate(g, at(-.082, .262), .372, .336, .016, { raise: .0042, gap: 0 }); lockAt(g, P(.078, .385, .0042), n); lockAt(g, P(-.24, .142, .0042), n);
    plate(g, at(.196, .335), .15, .19, .012, { raise: .0042, gap: 0 }); lockAt(g, P(.243, .392, .0042), n);
    plate(g, at(.176, .298), .058, .056, .006, { mat: M.steel, raise: .0068, gap: .0014, seat: .0042, bevel: .0014 }); g.quad(P(.161, .282, .0072), [.03, 0, 0], [0, 1, 2].map(i => P(0, .306, 0)[i] - P(0, .282, 0)[i]), { mat: M.hole, density: .3 });
    // 投幣口：金屬片、投幣縫、退幣鈕；上面貼著「免費」
    { const c = (x, y, d) => P(.176 + x, .381 + y, .0042 + d); plate(g, { P: c, n }, .058, .078, .005, { mat: M.steel, raise: .0036, gap: .0014, bevel: .0014, holes: [ring(.0022, .014, .0018, { corner: 3, side: 1, cy: .016 }).slice(0, -1)] });
      g.quad(c(-.003, .001, .0006), [.006, 0, 0], [0, 1, 2].map(i => P(0, .032, 0)[i] - P(0, 0, 0)[i]), { mat: M.hole, density: .2 }); plate(g, { P: (x, y, d) => c(x, y - .019, d), n }, .023, .017, .003, { mat: M.chrome, raise: .0085, gap: .0012, bevel: .0016, seat: .0036, density: .5 });
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) screw(g, c(x * .0238, y * .0335, .0036), n, .003);
      g.quad(P(.158, .4355, .0005), [.076, 0, 0], [0, 1, 2].map(i => P(0, .4355 + .032, 0)[i] - P(0, .4355, 0)[i]), { mat: M.sticker, density: 1, uv: (s, t) => [s, t], tag: 'sticker' }); }
    plate(g, at(.196, .165), .15, .132, .012, { raise: .0042, gap: 0 }); lockAt(g, P(.196, .195, .0042), n);
    for (const [x, y] of [[-.262, .418], [.26, .418], [-.262, .1], [.26, .1]]) screw(g, P(x, y, .0042), n); }
  sideDetails(g, up, low);
  // 每台照自己的玩法裝控制零件（panel.json）：搖桿、按鈕、軌跡球、方鍵。調整中的那台少一根搖桿、少兩顆按鈕，螺絲起子和拆下來的按鈕還擱在上面
  g.panels = PANELS.map(list => { const q = new Geo(), o = (x, v) => dp(x, v, .0016); for (const [kind, x, v, m, a] of list) PARTS[kind](q, o(x, v), deckN, M[m], m, DECK, x, v, a); return q; });
  return g;
}

function panel(g, line, { P, n }) {
  const pts = line.slice(), c = [0, -.01], inset = (d) => pts.map(p => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]); return [p[0] - (p[0] - c[0]) / l * d, p[1] - (p[1] - c[1]) / l * d]; }), close = l => [...l, l[0]];
  const A = close(inset(-.0022)), B = close(pts), C = close(inset(.0012)), m = A.length - 1;
  const strip = (R0, d0, R1, d1, mat) => g.grid(m, 1, (s, t) => { const i = Math.round(s * m); return P(mix(R0[i][0], R1[i][0], t), mix(R0[i][1], R1[i][1], t), mix(d0, d1, t)); }, { mat, density: .5, wrap: true, tag: 'panel', normal: () => n });
  strip(A, .0004, B, .0004, M.groove); strip(B, .0002, C, .0016, M.deck);
  g.flat(C.slice(0, -1), [], (x, y) => P(x, y, .0016), n, { mat: M.deck, density: 1.7, tag: 'deck', uv: p => p });
}
function stick(g, o, n) {
  const at = placeOn(o, n), ball = .0175, h = .057;
  g.lathe([[.0215, 0], [.0215, .0008], [.0195, .0024], [.0085, .003], [.0062, .004]], 24, { mat: M.rubber, ...at, density: .6, tag: 'stick' });
  g.lathe([[.0052, .003], [.0052, h - ball * .9]], 14, { mat: M.chrome, ...at, density: .4 });
  g.lathe(steps(14, t => { const a = -Math.PI / 2 * .93 + t * Math.PI * .965; return [Math.max(0, ball * Math.cos(a)), h + ball * Math.sin(a)]; }), 26, { mat: M.stick, ...at, density: 1.5 });
}
// 一種零件一個做法：位置、朝向、顏色
const PARTS = {
  stick: (g, o, n) => stick(g, o, n),
  button: (g, o, n, mat) => button(g, o, n, .0166, mat),
  start: (g, o, n) => button(g, o, n, .0125, M.start),
  big: (g, o, n, mat) => { const at = placeOn(o, n); // 六公分的大鈕：外圈矮、按鍵高，頂上微凸
    g.lathe([[.0335, 0], [.0335, .0018], [.032, .0042], [.0295, .0054], [.0275, .005], [.0262, .003]], 36, { mat, ...at, density: .7 }); g.lathe([[.0262, .003], [.0252, .002]], 36, { mat: M.groove, ...at, density: .3 });
    g.lathe([[.0252, .002], [.0252, .0098], [.0246, .0118], [.0232, .0131], [.018, .0144], [.010, .0151], [0, .0154]], 36, { mat, ...at, density: .8 }); },
  mount: (g, o, n, mat, name, F, x, v, w) => { plate(g, { P: (a, b, d) => F.P(x + a, v + b, d + .0016), n }, w, .050, .0045, { mat: M.steel, raise: .0030, gap: .0014, bevel: .0010 }); for (const k of [-1, 1]) screw(g, F.P(x + k * (w / 2 - .0060), v, .0046), n, .0032); },   // 方鍵的鐵座
  key: (g, o, n, mat, name, F, x, v) => { const f = { P: (a, b, d) => F.P(x + a, v + b, d + .0016), n }, q = f.P(-.0188, -.0188, .0031); g.quad(q, f.P(.0188, -.0188, .0031).map((t, i) => t - q[i]), f.P(-.0188, .0188, .0031).map((t, i) => t - q[i]), { mat: M.hole, density: .3 }); plate(g, f, .0335, .0335, .005, { mat, raise: .0108, gap: 0, bevel: .0022, seat: .0031, density: .9 }); },
  ball: (g, o, n) => { const at = placeOn(o, n), R = .0385, h = -.0105, a0 = Math.asin(-h / R) - .02; // 三吋軌跡球：圓環壓住，露出上半顆
    g.lathe([[.0545, 0], [.0545, .0016], [.0525, .0036], [.0480, .0046], [.0425, .0046], [.0398, .0034], [.0388, .0008]], 44, { mat: M.chrome, ...at, density: .7 }); g.lathe([[.0388, .0008], [.0368, -.0004]], 44, { mat: M.groove, ...at, density: .3 });
    g.lathe(steps(16, t => { const a = a0 + (Math.PI / 2 - a0) * t; return [t === 1 ? 0 : R * Math.cos(a), h + R * Math.sin(a)]; }), 44, { mat: M.stick, ...at, density: 1.1 }); },
  loose: (g, o, n, mat, m, F, x, v, deg) => { const [c, d] = lying(F, x, v, deg, 13, .0168), at = placeOn(c, d, n); button(g, c, d, .0166, mat); // 拆下來的按鈕：側躺，看得到後面的螺牙和接點
    g.lathe([[.0166, 0], [.0125, -.0012], [.0118, -.002], [.0118, -.0205], [.0100, -.0215], [0, -.0215]], 22, { mat, ...at, density: .6 }); g.lathe([[.0150, -.0085], [.0150, -.0130], [.0118, -.0132]], 6, { mat, ...at, density: .5 }); for (const k of [-1, 1]) g.quad(at.place([k * .005 - .0014, -.0215, 0]), at.turn([.0028, 0, 0]), at.turn([0, -.0075, 0]), { mat: M.steel, density: .4 }); },
  driver: (g, o, n, mat, m, F, x, v, deg) => { const [c, d] = lying(F, x, v, deg, -3.6, .0137), at = placeOn(c, d, n); // 螺絲起子
    g.lathe([[0, 0], [.0088, .0008], [.0122, .0052], [.0135, .016], [.0128, .034], [.0118, .050], [.0132, .066], [.0110, .078], [.0062, .083], [.0052, .086]], 20, { mat: M.lampRim, ...at, density: .9 }); g.lathe([[.0030, .085], [.0030, .158], [.0024, .166], [.0008, .170], [0, .170]], 12, { mat: M.chrome, ...at, density: .5 }); },
  patch: (g, o, n, mat, m, F, x, v, deg) => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), P = (a, b) => F.P(x + a * c - b * s, v + a * s + b * c, .0030), q = P(-.031, -.0095); g.quad(q, P(.031, -.0095).map((t, i) => t - q[i]), P(-.031, .0095).map((t, i) => t - q[i]), { mat: M.tape, density: 1 }); },
  hole: (g, o, n, mat, wire) => { const at = placeOn(o, n), r = .0135; // 拆掉零件留下的洞
    g.lathe([[r + .0030, 0], [r + .0024, .0006], [r + .0012, .0006]], 28, { mat: M.steel, ...at, density: .4 }); g.lathe([[r + .0012, .0004], [0, .0004]], 28, { mat: M.hole, ...at, density: .4 });
    if (wire === 'wire') for (const [m, pts] of [[17, [[-.002, -.002, 0], [-.006, .016, .004], [-.016, .026, .012], [-.030, .019, .020], [-.040, .008, .026]]], [41, [[.003, -.002, 0], [.006, .020, .006], [.003, .034, .016], [-.010, .030, .028], [-.022, .013, .034]]]]) tube(g, pts.map(p => at.place(p)), .0011, { mat: m, density: [.6, .3] }); }
};
// 躺在檯面上的東西：往 deg 度的方向躺（0 是右、90 是往螢幕），前端翹 up 度；h 是軸心離檯面多高
function lying(F, x, v, deg, up, h) { const o = F.P(x, v, .0016), c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), e = 1e-3, q = F.P(x + c * e, v + s * e, .0016), k = Math.tan(up * Math.PI / 180), d = q.map((t, i) => (t - o[i]) / e + F.n[i] * k), l = Math.hypot(...d); return [o.map((t, i) => t + F.n[i] * h), d.map(t => t / l)]; }
function button(g, o, n, r, mat) {
  const at = placeOn(o, n), q = r * .735;
  g.lathe([[r, 0], [r, .0012], [r * .95, .0028], [r * .88, .0035], [r * .82, .0033], [r * .775, .0022]], 24, { mat, ...at, density: .7 });
  g.lathe([[r * .775, .0022], [q, .0018]], 24, { mat: M.groove, ...at, density: .3 });
  g.lathe([[q, .0016], [q, .0058], [q * .96, .0068], [q * .88, .0073], [q * .5, .0071], [0, .007]], 24, { mat, ...at, density: .7 });
}
// 側面的螺絲
function sideDetails(g, up, low) {
  const hwAt = y => { const s = [...low.slice(0, 5), ...up]; for (let i = 1; i < s.length; i++) if (y <= s[i].y) return mix(s[i - 1].hw, s[i].hw, Math.max(0, (y - s[i - 1].y) / (s[i].y - s[i - 1].y))); return s.at(-1).hw; };
  for (const side of [-1, 1]) {
    for (const [y, z] of [[.86, .36], [1.10, .34], [1.44, .28], [.86, .09], [1.44, .09], [.12, .56], [.42, .56], [.12, .09], [.42, .09]]) screw(g, [side * (hwAt(y) + .0002), y, z], [side, 0, 0], .0055);
  }
}

// ── 椅子 ──
export function buildStool() {
  const g = new Geo(), at = {}, S = { vinyl: 20 };
  g.lathe([[.158, .388], [.170, .397], [.1725, .409], [.172, .422], [.166, .4395], [.150, .4505], [.12, .4565], [.06, .4595], [0, .46]], 48, { mat: S.vinyl, density: 1, tag: 'vinyl' });
  g.lathe([[.160, .386], [.170, .3865], [.1735, .3905], [.1735, .3935], [.170, .3965], [.166, .397]], 48, { mat: M.chrome, density: .5 });
  g.lathe([[.150, .356], [.1645, .357], [.1682, .3605], [.1682, .3705], [.1682, .381], [.1645, .3855], [.156, .386]], 48, { mat: M.chrome, density: .6 });
  g.lathe([[.0, .354], [.150, .356]], 32, { mat: M.steel, density: .4 });
  g.lathe([[.0385, .03], [.034, .048], [.031, .07], [.0305, .34], [.034, .35], [.05, .3535]], 24, { mat: M.steel, density: .6 });
  g.lathe([[.1585, 0], [.1595, .0012], [.1592, .0042], [.156, .0052]], 48, { mat: M.rubber, density: .7 }); // 橡膠墊圈
  g.lathe([[.156, .0052], [.1605, .0072], [.1585, .0112], [.13, .0145], [.09, .0205], [.055, .0265], [.0385, .031]], 48, { mat: M.steel, density: .7 });
  return g;
}
