// 街上的東西：電線桿、販賣機、招牌、冷氣、管線、交通錐、水塔、看板。都回傳可以合併的靜態模型。
import * as THREE from 'three';
import { box, cyl, ball, lathe, group, mat, mesh, wire, at, canvasTexture, glowMaterial, seeded } from './kit.js';
import { slam, halftone, hazard, posterSheet, INK, LIME, CORAL, CREAM, CYAN, AMBER } from './textures.js';

export const IRON = mat('#3a3d49', { roughness: 0.5, metalness: 0.2 });
export const STEEL = mat('#b9bdc6', { roughness: 0.35, metalness: 0.3 });
export const DARK = mat('#262832', { roughness: 0.6 });
const RUBBER = mat('#22232b', { roughness: 0.9 });
const lie = (m, axis = 'x') => { m.rotation[axis] = Math.PI / 2; return m; };

/* ---------- 發光體：強度由時段統一控制 ---------- */
const glowing = [];
export const lit = (material, day, night) => { glowing.push({ material, day, night }); return material; };
export const setGlow = (v) => glowing.forEach(({ material, day, night }) => { material.emissiveIntensity = day + (night - day) * v; });
const tubes = new Map();
export function tube(color) {
  if (!tubes.has(color)) tubes.set(color, lit(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, roughness: 0.4 }), 0.5, 1.35));
  return tubes.get(color);
}

/* ---------- 招牌 ---------- */
// style：slant 斜切雙色、block 滿版、dark 黑底螢光字。
function signFace(text, w, h, { bg = CORAL, fg = CREAM, accent = INK, style = 'slant', sub, vertical, size = 0.6 }) {
  const k = 150;
  return canvasTexture(Math.round(w * k), Math.round(h * k), (c, cw, ch) => {
    c.fillStyle = style === 'dark' ? INK : bg; c.fillRect(0, 0, cw, ch);
    if (vertical) {
      c.fillStyle = accent; c.beginPath(); c.moveTo(0, ch * 0.9); c.lineTo(cw, ch * 0.8); c.lineTo(cw, ch); c.lineTo(0, ch); c.fill();
      halftone(c, 0, ch * 0.62, cw, ch * 0.2, `${accent}66`, 11);
      const step = (ch * 0.84) / text.length;
      [...text].forEach((t, i) => slam(c, t, cw / 2, ch * 0.05 + step * (i + 0.5), Math.min(cw * 0.78, step * 0.92), { fill: fg, edge: accent, width: 9, tilt: -0.08, skew: -0.06 }));
      return;
    }
    if (style === 'slant') { c.fillStyle = accent; c.beginPath(); c.moveTo(0, 0); c.lineTo(cw * 0.16, 0); c.lineTo(cw * 0.09, ch); c.lineTo(0, ch); c.fill(); halftone(c, cw * 0.66, 0, cw * 0.34, ch, `${accent}55`, 13); }
    slam(c, text, cw * (style === 'slant' ? 0.54 : 0.5), ch * (sub ? 0.42 : 0.53), ch * size, { fill: style === 'dark' ? fg : fg, edge: style === 'dark' ? null : accent, width: ch * 0.1, tilt: 0, max: cw * 0.8 });
    if (sub) slam(c, sub, cw * 0.54, ch * 0.83, ch * 0.18, { fill: fg, tilt: 0, max: cw * 0.8 });
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 4; c.strokeRect(4, 4, cw - 8, ch - 8);
  }).texture;
}
export function sign(text, w, h, options = {}) {
  const { day = 0.16, night = 0.62, depth = 0.16, frame = DARK } = options;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit(glowMaterial(signFace(text, w, h, options), 0.2), day, night));
  face.position.z = depth / 2 + 0.006;
  const back = face.clone(); back.rotation.y = Math.PI; back.position.z *= -1;
  return group(box([w + 0.1, h + 0.1, depth], [0, 0, 0], frame, 0.02), face, ...(options.double ? [back] : []));
}
// 霓虹管彎成的圖形；points 是平面折線。
export const neon = (points, color, r = 0.022, seg = 40) => wire(points.map(([x, y, z = 0]) => [x, y, z]), r, tube(color), seg);
export const neonBurger = (s = 1) => {
  const top = Array.from({ length: 13 }, (_, i) => { const a = Math.PI - (i / 12) * Math.PI; return [Math.cos(a) * 0.62 * s, Math.sin(a) * 0.46 * s + 0.08 * s]; });
  const wave = Array.from({ length: 13 }, (_, i) => [(-0.66 + (i / 12) * 1.32) * s, (-0.1 + (i % 2 ? 0.05 : -0.05)) * s]);
  const low = [[-0.6, -0.24], [-0.56, -0.44], [0, -0.47], [0.56, -0.44], [0.6, -0.24]].map(([x, y]) => [x * s, y * s]);
  const ring = (x, y, r) => neon(Array.from({ length: 13 }, (_, i) => [x * s + Math.cos(i / 6 * Math.PI) * r * s, y * s + Math.sin(i / 6 * Math.PI) * r * s]), CYAN, 0.018 * s + 0.004);
  return group(neon([...top, top[0]], AMBER, 0.026 * s), neon(wave, LIME, 0.026 * s), neon([...low, low[0]], CORAL, 0.026 * s), ring(0.82, 0.55, 0.13), ring(1.06, 0.86, 0.085), ring(1.2, 1.1, 0.05));
};

export function posters(list, z = 0) {
  const { material, uv } = posterSheet();
  return list.map(([i, x, y, s = 1, tilt = 0]) => {
    const g = new THREE.PlaneGeometry(0.62 * s, 0.84 * s); const [u, v, du, dv] = uv(i); const a = g.attributes.uv;
    for (let k = 0; k < a.count; k += 1) a.setXY(k, u + a.getX(k) * du, v + a.getY(k) * dv);
    const m = mesh(g, material, [x, y, z]); m.rotation.z = tilt; m.castShadow = false;
    return m;
  });
}

/* ---------- 電線桿與電線 ---------- */
export function pole(x, z, { h = 7.6, face = 1 } = {}) {
  const arm = (y, w) => [box([w, 0.09, 0.09], [0, y, 0.1 * face], IRON, 0.01), ...[-0.46, -0.2, 0.2, 0.46].map((t) => lathe([[0.02, 0], [0.05, 0.03], [0.03, 0.06], [0.05, 0.09], [0.02, 0.14]], '#d9dde2', 10)).map((m, i) => at(m, [-0.46, -0.2, 0.2, 0.46][i] * w, y + 0.04, 0.1 * face))];
  const guard = new THREE.MeshStandardMaterial({ map: canvasTexture(256, 256, (c) => hazard(c, 0, 0, 256, 256, 64)).texture, roughness: 0.7 });
  return at(group(cyl(0.11, 0.17, h, [0, h / 2, 0], mat('#8f8f97', { roughness: 0.9 }), 14), mesh(new THREE.CylinderGeometry(0.172, 0.178, 0.9, 16, 1, true), guard, [0, 1.0, 0]),
    ...arm(h - 0.45, 1.7), ...arm(h - 1.15, 1.3), cyl(0.25, 0.25, 0.72, [0.02, h - 1.95, 0.36 * face], mat('#9aa0a8', { roughness: 0.6 }), 18), cyl(0.27, 0.27, 0.05, [0.02, h - 1.58, 0.36 * face], IRON, 18), box([0.12, 0.5, 0.18], [0.02, h - 1.95, 0.16 * face], IRON, 0.01),
    box([0.34, 0.46, 0.16], [0, 2.75, 0.2 * face], '#c5c7c9', 0.02), ...[2.2, 3.1, 4.4].map((y) => cyl(0.15, 0.15, 0.03, [0, y, 0], STEEL, 14)), cyl(0.024, 0.024, 3.4, [0.15, 3.6, 0.06 * face], '#4a4d58', 8),
    ...posters([[2, 0, 1.75, 0.42, 0.04]], 0.165 * face).map((m) => { if (face < 0) m.rotation.y = Math.PI; return m; })), x, 0.1, z);
}
export function cables(from, to, { sag = 0.5, r = 0.014, offsets = [[0, 0]] } = {}) {
  return offsets.map(([dy, dz], k) => wire(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [from[0] + (to[0] - from[0]) * t, from[1] + dy + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * (sag + k * 0.07), from[2] + dz + (to[2] - from[2]) * t]; }), r, mat('#1d1e26', { roughness: 0.9 }), 14));
}

/* ---------- 路邊設施 ---------- */
export function vending(color, accent, seed = 1) {
  const r = seeded(seed);
  const { texture } = canvasTexture(420, 760, (c) => {
    c.fillStyle = '#f2f4ee'; c.fillRect(0, 0, 420, 760); c.fillStyle = '#dbe7ea'; c.fillRect(24, 96, 372, 400);
    c.fillStyle = accent; c.beginPath(); c.moveTo(0, 0); c.lineTo(420, 0); c.lineTo(420, 60); c.lineTo(0, 92); c.fill(); slam(c, '冷飲', 120, 44, 54, { fill: INK, tilt: -0.05 });
    const cans = ['#ff6a3d', '#3fd3ea', '#ffc22e', '#ff5a92', '#2f3140', '#8ec63f', '#f7f1e3'];
    for (let y = 0; y < 3; y += 1) for (let x = 0; x < 6; x += 1) { const px = 40 + x * 59; const py = 116 + y * 128; const v = cans[Math.floor(r() * 7)]; c.fillStyle = v; c.beginPath(); c.roundRect(px, py, 40, 74, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(px + 7, py + 8, 6, 56); c.fillStyle = INK; c.fillRect(px, py + 32, 40, 12); c.fillStyle = v === '#2f3140' ? LIME : CREAM; c.fillRect(px + 8, py + 35, 24, 6); c.fillStyle = '#ff5a40'; c.beginPath(); c.roundRect(px + 4, py + 86, 32, 12, 5); c.fill(); }
    c.fillStyle = '#2a2c36'; c.fillRect(0, 512, 420, 248); c.fillStyle = '#14151b'; c.beginPath(); c.roundRect(54, 640, 250, 84, 10); c.fill(); c.fillStyle = accent; c.fillRect(322, 540, 60, 90); halftone(c, 20, 530, 270, 90, `${accent}88`, 14);
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.78), lit(glowMaterial(texture, 0.3), 0.24, 0.46));
  face.position.set(0, 1.0, 0.372);
  return group(box([1.06, 1.92, 0.72], [0, 1.0, 0], color, 0.04), box([1.1, 0.1, 0.78], [0, 1.95, 0], DARK, 0.02), face);
}
export const cone = (tilt = 0) => { const g = group(box([0.36, 0.035, 0.36], [0, 0.018, 0], '#d9532b', 0.01), lathe([[0.13, 0.03], [0.1, 0.22], [0.075, 0.38], [0.03, 0.62], [0.018, 0.64]], '#ff6a3d', 18), lathe([[0.107, 0.2], [0.081, 0.36]], CREAM, 18), lathe([[0.066, 0.44], [0.05, 0.53]], CREAM, 18)); g.rotation.z = tilt; return g; };
export function barrier(text = '施工中') {
  const face = new THREE.MeshStandardMaterial({ map: canvasTexture(512, 160, (c) => { hazard(c, 0, 0, 512, 160, 90); c.fillStyle = INK; c.fillRect(120, 28, 272, 104); slam(c, text, 256, 82, 74, { fill: AMBER, tilt: 0 }); }).texture, roughness: 0.7 });
  const board = mesh(new THREE.PlaneGeometry(1.3, 0.4), face, [0, 0.78, 0.042]);
  return group(box([1.34, 0.44, 0.06], [0, 0.78, 0], DARK, 0.01), board, ...[-0.55, 0.55].flatMap((x) => [-1, 1].map((s) => { const l = box([0.05, 1.05, 0.05], [x, 0.5, s * 0.16], '#ff6a3d', 0.01); l.rotation.x = s * 0.3; return l; })), ...[-0.5, 0.5].map((x) => ball(0.07, [x, 1.06, 0], tube(AMBER))));
}
export function airCon(w = 0.86) {
  return group(box([w, 0.6, 0.34], [0, 0, 0.2], '#d3d1cb', 0.03), lie(cyl(0.23, 0.23, 0.02, [-0.12, 0, 0.375], '#3e414d', 22)), mesh(new THREE.TorusGeometry(0.235, 0.02, 6, 24), '#a9abb0', [-0.12, 0, 0.385]), ...[0, 1.05, 2.1].map((a) => { const b = box([0.42, 0.06, 0.012], [-0.12, 0, 0.39], '#787c88', 0); b.rotation.z = a; return b; }),
    box([w + 0.08, 0.05, 0.44], [0, -0.34, 0.2], '#7a7d86', 0.01), ...[-0.3, 0.3].map((x) => { const l = box([0.04, 0.34, 0.04], [x, -0.46, 0.16], IRON, 0); l.rotation.x = 0.7; return l; }), box([0.07, 0.9, 0.07], [w / 2 - 0.06, -0.7, 0.05], '#e2ded4', 0.02));
}
export const pipe = (points, color = '#8d8f98', r = 0.045) => group(wire(points, r, mat(color, { roughness: 0.5 }), 26), ...points.slice(1, -1).map((p) => ball(r * 1.35, p, mat(color, { roughness: 0.5 }))));
export const crate = (color) => group(box([0.5, 0.05, 0.36], [0, 0.03, 0], color, 0.01), ...[-1, 1].flatMap((s) => [0.09, 0.2, 0.3].flatMap((y) => [box([0.5, 0.06, 0.025], [0, y, s * 0.17], color, 0.005), box([0.025, 0.06, 0.36], [s * 0.24, y, 0], color, 0.005)])), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box([0.04, 0.33, 0.04], [a * 0.235, 0.17, b * 0.165], color, 0.005))));
export const carton = (w, h, d) => group(box([w, h, d], [0, h / 2, 0], mat('#b98a5a', { roughness: 0.95 }), 0.008), box([w * 0.16, h + 0.006, d + 0.006], [0, h / 2, 0], mat('#dcc08e', { roughness: 0.8 }), 0));
export const trashBag = (s = 1) => { const m = lathe([[0, 0], [0.2, 0.01], [0.26, 0.12], [0.22, 0.26], [0.08, 0.36], [0.03, 0.4], [0.08, 0.46], [0, 0.44]], mat('#2f3340', { roughness: 0.35, flatShading: true }), 9); m.scale.setScalar(s); return group(m); };
export const plantPot = (seed = 1, tone = '#b5553a') => {
  const r = seeded(seed); const leaf = new THREE.Shape([[0, 0], [0.05, 0.14], [0.035, 0.3], [0, 0.42], [-0.035, 0.3], [-0.05, 0.14]].map(([x, y]) => new THREE.Vector2(x, y)));
  return group(lathe([[0, 0], [0.13, 0], [0.17, 0.26], [0.19, 0.26], [0.19, 0.3], [0.15, 0.3], [0, 0.27]], tone, 16), ...Array.from({ length: 12 }, (_, i) => { const m = mesh(new THREE.ShapeGeometry(leaf, 2), mat(['#4f8a4a', '#76ab4e', '#386b48'][i % 3], { side: THREE.DoubleSide })); const a = i * 2.4; m.position.set(Math.cos(a) * 0.05, 0.27, Math.sin(a) * 0.05); m.rotation.set(0.35 + r() * 0.6, a, 0, 'YXZ'); m.scale.setScalar(0.8 + r() * 0.5); return m; }));
};
export function bench(w = 1.8) {
  const plank = mat('#b0683f', { roughness: 0.7 });
  return group(...[-0.16, 0, 0.16].map((d) => box([w, 0.05, 0.13], [0, 0.44, d], plank, 0.012)), ...[0.64, 0.82].map((y) => box([w, 0.13, 0.04], [0, y, -0.27], plank, 0.012)), ...[-1, 1].flatMap((s) => [box([0.07, 0.44, 0.44], [s * (w / 2 - 0.16), 0.22, 0], DARK, 0.012), box([0.07, 0.5, 0.06], [s * (w / 2 - 0.16), 0.66, -0.29], DARK, 0.012)]));
}
export function streetLamp(face = 1, h = 4.6) {
  const head = lit(new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffd79a', emissiveIntensity: 0, roughness: 0.3 }), 0, 3.4);
  const bend = wire([[0, h - 0.7, 0], [0, h - 0.2, 0.04 * face], [0, h, 0.3 * face], [0, h + 0.03, 0.95 * face]], 0.045, IRON, 18);
  return group(cyl(0.05, 0.085, h - 0.6, [0, (h - 0.6) / 2, 0], IRON, 12), cyl(0.13, 0.15, 0.36, [0, 0.18, 0], IRON, 12), bend, box([0.24, 0.09, 0.6], [0, h + 0.02, 1.08 * face], IRON, 0.03), box([0.18, 0.03, 0.5], [0, h - 0.035, 1.08 * face], head, 0.01), box([0.44, 0.62, 0.03], [0.26, 2.75, 0], mat(CREAM), 0.01), box([0.36, 0.1, 0.034], [0.26, 2.86, 0], INK, 0), box([0.36, 0.06, 0.034], [0.26, 2.7, 0], INK, 0));
}

/* ---------- 屋頂 ---------- */
export const waterTank = () => group(lathe([[0, 1.75], [0.5, 1.6], [0.62, 1.35], [0.64, 1.3], [0.62, 0.9], [0.64, 0.85], [0.62, 0.3], [0.55, 0.12], [0, 0.12]], mat('#a9b2ba', { roughness: 0.4, metalness: 0.2 }), 20), ...[-0.42, 0.42].map((d) => box([0.09, 0.62, 1], [d, -0.18, 0], IRON, 0.01)));
export function billboard(text, w, h, options) {
  const s = sign(text, w, h, { depth: 0.22, night: 1.25, ...options }); s.position.y = h / 2 + 0.7;
  return group(s, ...[-0.36, 0, 0.36].flatMap((t) => [box([0.09, h + 0.7, 0.09], [t * w, (h + 0.7) / 2, -0.22], IRON, 0.01), (() => { const b = box([0.07, 1.5, 0.07], [t * w, 0.62, -0.62], IRON, 0.01); b.rotation.x = 0.62; return b; })()]), ...[-0.3, 0, 0.3].map((t) => group(cyl(0.02, 0.02, 0.6, [t * w, h + 1.0, 0.18], DARK, 6), ball(0.09, [t * w, h + 1.0, 0.5], tube(CREAM), [1, 0.7, 1]))));
}
export const antenna = (h = 1.9) => group(cyl(0.02, 0.025, h, [0, h / 2, 0], IRON, 6), box([0.9, 0.03, 0.03], [0, h - 0.12, 0], IRON, 0), ...[-0.4, -0.2, 0, 0.2, 0.4].map((x) => box([0.018, 0.018, 0.5 - Math.abs(x) * 0.4], [x, h - 0.12, 0], IRON, 0)));
export const dish = () => { const d = lathe([[0, 0], [0.2, 0.03], [0.36, 0.12], [0.37, 0.13], [0.2, 0.05], [0, 0.02]], mat('#d9d7d1', { side: THREE.DoubleSide }), 18); d.rotation.x = 1.0; d.position.set(0, 0.42, 0.06); return group(d, cyl(0.025, 0.025, 0.44, [0, 0.2, 0], IRON, 6)); };
export { RUBBER };
