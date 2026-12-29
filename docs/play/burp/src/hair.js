// 髮束與髮型。座標以頭部中心為原點，單位公尺。
import * as THREE from 'three';
import { canvasTexture } from './kit.js';
import { figureMaterial } from './toon.js';

const RAD = Math.PI / 180;
const WIDE = 0.096; // 頭的半寬；頭要比高度窄，才不會像顆球
const STRIPS = 8;
const mixed = THREE.MathUtils.lerp;
// 頭髮表面上的點：az 從正面往她的左手邊量，el 是仰角。
export const scalpPoint = (az, el, lift = 1) => [Math.sin(az * RAD) * Math.cos(el * RAD) * WIDE * lift, Math.sin(el * RAD) * 0.13 * lift, (Math.cos(az * RAD) * Math.cos(el * RAD) * 0.116 - 0.006) * lift];
export const around = (az, r, y) => [Math.sin(az * RAD) * r * 0.855, y, Math.cos(az * RAD) * r - 0.004];

// 扁平、尾端收尖的髮束；userData.t 記錄每個頂點在髮束上的位置，馬尾綁骨架時要用。
export function lock(points, width, thick, stops, { N = 12, M = 6, root = 0.6, shine = -1, center = [0, 0, 0], round = 0.55, tip = 1.9, groove = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const colors = stops.map((c) => new THREE.Color(c));
  const pos = []; const col = []; const idx = []; const ts = []; const uv = []; const strip = Math.floor(Math.abs(Math.sin(points[0][0] * 91 + points.at(-1)[0] * 517 + points.at(-1)[1] * 233)) * STRIPS);
  const [T, O, B, P, C] = Array.from({ length: 5 }, (_, i) => (i < 4 ? new THREE.Vector3() : new THREE.Color()));
  for (let i = 0; i <= N; i += 1) {
    const t = i / N;
    curve.getPoint(t, P); curve.getTangent(t, T);
    O.set(P.x - center[0], (P.y - center[1]) * 0.35, P.z - center[2]).addScaledVector(T, -O.dot(T)).normalize();
    B.crossVectors(T, O).normalize();
    O.crossVectors(B, T).normalize();
    const r = (root + (1 - root) * Math.sin(Math.min(1, t * 1.9) * Math.PI * 0.5)) * Math.max(0.012, 1 - t ** tip) ** 0.8;
    const f = t * (colors.length - 1); const k = Math.min(colors.length - 2, Math.floor(f));
    C.copy(colors[k]).lerp(colors[k + 1], f - k);
    const band = Math.abs(t - shine) < 0.055 ? 0.16 : 0;
    for (let j = 0; j < M; j += 1) {
      const a = (j / M) * Math.PI * 2;
      const u = Math.cos(a) * width * r; const v = Math.sin(a) * thick * r;
      pos.push(P.x + B.x * u + O.x * v, P.y + B.y * u + O.y * v, P.z + B.z * u + O.z * v);
      const dim = 1 - groove * Math.abs(Math.cos(a)) ** 3; uv.push((strip + 0.5 + Math.cos(a) * 0.46) / STRIPS, 1 - t);
      col.push(Math.min(1, C.r + band) * dim * (1 - groove * 0.25), Math.min(1, C.g + band) * dim * (1 - groove * 0.3), Math.min(1, C.b + band) * (1 - groove * 0.12) * dim ** 0.5);
      ts.push(t);
      if (i < N) { const n = i * M + j; const m = i * M + ((j + 1) % M); idx.push(n, n + M, m, m, n + M, m + M); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // 混進頭形的法線，整片頭髮的明暗才會連成一塊。
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i += 1) { O.set(pos[i * 3] - center[0], pos[i * 3 + 1] - center[1], pos[i * 3 + 2] - center[2]).normalize(); T.fromBufferAttribute(n, i).lerp(O, round).normalize(); n.setXYZ(i, T.x, T.y, T.z); }
  g.userData.t = ts;
  return g;
}

// 頭皮底層：後腦蓋滿，臉和後頸往內收。
export function scalp(color, seg = 28, lift = 1) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75), Math.PI / 2);
  const p = g.attributes.position; const col = []; const c = new THREE.Color(color);
  const S = THREE.MathUtils.smoothstep;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i) * WIDE * lift, p.getY(i) * 0.13 * lift, p.getZ(i) * 0.116 * lift - 0.006];
    const face = S(z, 0.012, 0.06) * (1 - S(y, 0.05, 0.09));
    const nape = S(-y, 0.05, 0.105);
    const jaw = S(-y, 0.0, 0.05) * S(z, -0.055, -0.015);
    const s = 1 - Math.max(face * 0.24, jaw * 0.4) - nape * 0.3;
    p.setXYZ(i, x * s, y * (1 - Math.max(face * 0.1, nape * 0.2)), z * s);
    col.push(c.r, c.g, c.b); g.attributes.uv.setXY(i, 0.5 / STRIPS, 0.86);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// 從髮旋往下的瀏海與側髮：[角度, 尾端高度, 尾端偏轉, 寬度倍率]
export function fringe(list, stops, { crown = [0.012, 0.117, -0.014], width = 0.021, thick = 0.0075, out = 0.115, detail } = {}) {
  return list.map(([az, end, twist = 0, w = 1]) => lock([
    crown, scalpPoint(az * 0.78, 58, 1.035), scalpPoint(az, 27, 1.09), around(az + twist * 0.45, out + 0.007, (0.05 + end) / 2 - 0.004), around(az + twist, out - 0.001, end),
  ], width * w, thick, stops, detail));
}

/* ---------- 天使環：跟著視角走的一圈亮絲，邊緣是硬的，寬窄每根不同 ---------- */
// gloss：深色頭髮本身太暗，要另外加的光澤顏色。
const halo = (axis, dense, gloss = '#000000') => (s) => {
  s.uniforms.hairGloss = { value: new THREE.Color(gloss) };
  s.fragmentShader = `uniform vec3 hairGloss;\n${s.fragmentShader}`.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    float hairAt = ${axis} * ${dense}; float hairCell = floor( hairAt ); float hairIn = abs( fract( hairAt ) - .5 ) * 2.;
    float hairRnd = fract( sin( hairCell * 12.9898 ) * 43758.5453 ); float hairTall = .05 + .04 * hairRnd * ( 1. - hairIn );
    float hairOff = abs( normalize( normal ).y - .56 - .02 * sin( hairCell * .7 ) );
    float hairRing = 1. - smoothstep( hairTall * .7, hairTall, hairOff );
    gl_FragColor.rgb += ( vec3( .25, .24, .3 ) * dot( gl_FragColor.rgb, vec3( .4 ) ) + gl_FragColor.rgb * .1 + hairGloss ) * hairRing * ( .4 + .6 * toonLit );`);
};
const hairHalo = (gloss) => halo('vMapUv.x', '64.', gloss); const capHalo = (gloss) => halo('atan( vMapUv.y - .5, vMapUv.x - .5 )', '22.', gloss);

/* ---------- 畫出來的後腦：髮流線 ---------- */
const ray = (az, el) => new THREE.Vector3(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), Math.cos(az * RAD) * Math.cos(el * RAD));
const [BACK, UP, REACH] = [ray(180, 22), ray(0, 68), 118 * RAD];
// 從後腦正中間往外攤平，畫布上的線條才不會在髮旋擠成一團。
const spread = (d) => { const a = Math.acos(Math.min(1, Math.max(-1, d.dot(BACK)))) / REACH / 2; const [x, y] = [-d.x, d.dot(UP)]; const l = Math.hypot(x, y) || 1; return [0.5 + (x / l) * a, 0.5 + (y / l) * a]; };
const dot3 = new THREE.Vector3();
export function paintedScalp(seg = 44) {
  const g = scalp('#ffffff', seg); const unit = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75), Math.PI / 2).attributes.position;
  for (let i = 0; i < unit.count; i += 1) g.attributes.uv.setXY(i, ...spread(dot3.fromBufferAttribute(unit, i)));
  g.deleteAttribute('color');
  return g;
}
// 從 a 到 b 的一縷頭髮，往 pull 的方向鼓出去；兩端收細。
function strand(c, S, a, b, pull, width, color) {
  const pts = Array.from({ length: 25 }, (_, i) => { const t = i / 24; const [u, v] = spread(a.clone().lerp(b, t).normalize().addScaledVector(pull, Math.sin(t * Math.PI)).normalize()); return [u * S, (1 - v) * S]; });
  const edge = (side) => pts.map(([x, y], i) => { const [p, q] = [pts[Math.max(0, i - 1)], pts[Math.min(24, i + 1)]]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; const w = side * width * Math.sin((i / 24) * Math.PI) ** 0.7; return [x - ((q[1] - p[1]) / l) * w, y + ((q[0] - p[0]) / l) * w]; });
  c.fillStyle = color; c.beginPath(); [...edge(1), ...edge(-1).reverse()].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill();
}
// flows：每一縷是 [起點, 終點, 往哪鼓]，起點終點是 [角度, 仰角]。
export const scalpMaterial = (flows, tone, gloss) => figureMaterial({ map: canvasTexture(1024, 1024, (c, S) => {
  const g = c.createLinearGradient(0, 0, 0, S); [[0, tone.mid], [0.3, tone.light], [0.62, tone.light], [0.85, tone.mid]].forEach(([k, v]) => g.addColorStop(k, v)); c.fillStyle = g; c.fillRect(0, 0, S, S);
  const list = flows.map(([a, b, pull]) => [ray(...a), ray(...b), new THREE.Vector3(...pull)]);
  list.forEach((f, i) => strand(c, S, ...f, 17, i % 2 ? tone.light : tone.mid));
  list.forEach((f, i) => { c.globalAlpha = i % 3 ? 0.55 : 0.95; strand(c, S, ...f, i % 3 ? 1.1 : 1.9, tone.line); }); c.globalAlpha = 1;
}).texture }, capHalo(gloss));

/* ---------- 髮片貼圖：八條手繪感的髮片，每一束挑一條；底色由頂點顏色決定 ---------- */
const BOOST = 1.16; // 貼圖平均比白色暗，乘回來才留得出高光的餘裕
export const hairMaterial = (gloss) => figureMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color().setScalar(BOOST), map: canvasTexture(2048, 1024, (c, W, H) => {
  let seed = 11; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
  const w = W / STRIPS;
  for (let k = 0; k < STRIPS; k += 1) paintStrip(c, k * w, w, H, rnd);
}).texture }, hairHalo(gloss));
// 一條髮片：根部壓暗、中段最亮、尾端偏冷；兩側是同色系的深邊，中間幾根髮絲往尾端收。
function paintStrip(c, x0, w, H, rnd) {
  c.save(); c.beginPath(); c.rect(x0, 0, w, H); c.clip();
  const down = c.createLinearGradient(0, 0, 0, H);
  [[0, '#b9b1cd'], [0.1, '#d3cde2'], [0.3, '#e9e5f1'], [0.55, '#e2deec'], [0.8, '#d9d4e8'], [1, '#eae9f6']].forEach(([t, v]) => down.addColorStop(t, v));
  c.fillStyle = down; c.fillRect(x0, 0, w, H);
  const line = (u, from, to, bow, wide, color) => {
    const X = (t) => x0 + w * (0.5 + (u - 0.5 + bow * Math.sin(t * Math.PI)) * (1 - 0.35 * t));
    const pts = Array.from({ length: 17 }, (_, i) => { const t = i / 16; const y = from + (to - from) * t; return [X(y), y * H, Math.sin(t * Math.PI) ** 0.75 * wide]; });
    c.fillStyle = color; c.beginPath(); pts.forEach(([x, y, r], i) => (i ? c.lineTo(x - r, y) : c.moveTo(x - r, y))); [...pts].reverse().forEach(([x, y, r]) => c.lineTo(x + r, y)); c.fill();
  };
  // 半邊亮、半邊暗，髮片才有厚度；中間只留一兩根髮絲，線一多就變成塑膠掃把
  const lit = rnd(0, 1) > 0.4; line(lit ? 0.32 : 0.68, 0.1, 1.1, 0.02, w * 0.2, 'rgba(255,253,255,.4)'); line(lit ? 0.84 : 0.16, 0, 1.1, 0, w * 0.17, 'rgba(168,150,206,.36)');
  for (let i = 0; i < 2; i += 1) line(rnd(0.2, 0.8), rnd(0.0, 0.35), rnd(0.8, 1.1), rnd(-0.05, 0.05), w * rnd(0.02, 0.04), i ? 'rgba(255,253,255,.4)' : 'rgba(170,154,208,.3)');
  if (rnd(0, 1) > 0.3) line(rnd(0.3, 0.7), rnd(0.0, 0.4), rnd(0.8, 1.12), rnd(-0.05, 0.05), w * 0.007, 'rgba(134,114,178,.75)');
  const edge = c.createLinearGradient(x0, 0, x0 + w, 0); [[0, 'rgba(146,126,190,.42)'], [0.05, 'rgba(156,138,198,.18)'], [0.18, 'rgba(160,144,200,0)'], [0.82, 'rgba(160,144,200,0)'], [0.95, 'rgba(156,138,198,.18)'], [1, 'rgba(146,126,190,.42)']].forEach(([t, v]) => edge.addColorStop(t, v));
  c.fillStyle = edge; c.fillRect(x0, 0, w, H); c.restore();
}

const LIGHT = { N: 8, M: 5, shine: 0.34 };
const sweep = (list, s, o = {}) => fringe(list, s, { ...o, detail: { ...LIGHT, ...o.detail } });
const back = (from, to, n, end, s, o) => sweep(Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [from + (to - from) * t, end(t), 0]; }), s, o);
const bangs = (s) => sweep([[-56, -0.03, 6], [-38, -0.004, 12], [-20, 0.008, 14], [-3, 0.0, 12], [14, 0.01, -8], [31, 0.004, -12], [50, -0.022, -8]], s);

// 從髮旋往外翹的亂髮：上層短、下層長，尾端往上挑。
const tufts = (s) => [[4, 48, 34, 1.24], [9, 74, 22, 1.3]].flatMap(([n, el, end, lift], row) => Array.from({ length: n }, (_, i) => {
  const a = row ? 58 + i * 30.5 : -58 + i * 38;
  return lock([scalpPoint(a, 86, 0.93), scalpPoint(a, mixed(el, end, 0.2), 1.09), scalpPoint(a + 8, mixed(el, end, 0.7), 1.17), scalpPoint(a + 15, end + (i % 3) * 7, lift + (i % 2) * 0.07)], 0.027, 0.012, s, { ...LIGHT, root: 0.35 });
}));

// 盤起來的包頭：三圈髮束由下往上繞。
const knot = (s) => [[0.13, 0.036], [0.158, 0.034], [0.184, 0.017]].map(([y, r], i) => lock(Array.from({ length: 9 }, (_, k) => {
  const a = (k * 46 + i * 130) * RAD; return [Math.sin(a) * r, y + k * 0.0022, -0.055 + Math.cos(a) * r];
}), 0.021, 0.02, s, { N: 18, M: 7, root: 0.75, center: [0, 0.15, -0.055] }));

const STYLES = {
  short: (s) => [scalp(s[0]), ...bangs(s), ...back(72, 288, 9, (t) => -0.05 - Math.sin(t * Math.PI) * 0.055, s, { width: 0.026, thick: 0.012, out: 0.112 })],
  spiky: (s) => [scalp(s[0]), ...sweep([[-60, 0.0, -14], [-36, 0.03, 18], [-10, 0.022, 20], [16, 0.034, 20], [42, 0.012, 16], [66, -0.02, 4]], s, { width: 0.024 }), ...tufts(s), ...back(78, 282, 8, () => -0.066, s, { width: 0.03, thick: 0.013 })],
  bob: (s) => [scalp(s[0]), ...bangs(s), ...back(66, 294, 12, (t) => -0.12 - Math.sin(t * Math.PI) * 0.01, s, { width: 0.026, thick: 0.014, out: 0.121 })],
  long: (s) => [scalp(s[0]), ...bangs(s), ...back(64, 100, 3, () => -0.2, s, { width: 0.02, thick: 0.01 }), ...back(260, 296, 3, () => -0.2, s, { width: 0.02, thick: 0.01 }), ...back(104, 256, 9, (t) => -0.3 - Math.sin(t * Math.PI) * 0.05, s, { width: 0.03, thick: 0.014, out: 0.118 })],
  tail: (s) => [scalp(s[0]), ...bangs(s), ...back(70, 290, 9, () => -0.045, s, { width: 0.027, thick: 0.009, out: 0.11 }),
    ...[-0.03, 0, 0.03].map((x, i) => lock([[0, 0.075, -0.1], [x, 0.09, -0.165], [x * 1.6, 0.0, -0.2], [x * 1.4, -0.12, -0.18], [x * 0.5, -0.2 - (i % 2) * 0.03, -0.165]], 0.032, 0.024, s, LIGHT))],
  bun: (s) => [scalp(s[0]), ...sweep([[-66, -0.03, -10], [-42, 0.03, -20], [-16, 0.052, -24], [18, 0.052, 24], [44, 0.03, 20], [68, -0.03, 10]], s), ...back(76, 284, 9, () => -0.05, s, { width: 0.028, thick: 0.009, out: WIDE }), ...knot(s)],
};
export const styledHair = (style, color) => {
  const base = new THREE.Color(color);
  const tip = base.clone().offsetHSL(0.01, 0.04, 0.07);
  return STYLES[style]([base.getStyle(), base.getStyle(), tip.getStyle()]);
};
