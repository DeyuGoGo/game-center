// 車輛模型，車頭朝 +x。方頭方腦的老車配上大塊色帶；輪子獨立出來才能轉。
import * as THREE from 'three';
import { box, cyl, ball, group, mat, mesh, extrude, bake, canvasTexture } from './kit.js';
import { seeThrough } from './toon.js';
import { slam, halftone, hazard, INK, LIME, CORAL, CREAM, CYAN, PINK, AMBER } from './textures.js';
import { makePerson, animatePerson, sit } from './figure.js';

const HEADLIGHT = new THREE.MeshStandardMaterial({ color: '#fff7e2', emissive: '#fff0c8', emissiveIntensity: 0.2, roughness: 0.2 });
const TAILLIGHT = new THREE.MeshStandardMaterial({ color: '#d0291f', emissive: '#ff2f20', emissiveIntensity: 0.2, roughness: 0.3 });
const paint = (c) => mat(c, { roughness: 0.42 });
const RUBBER = mat('#23242c', { roughness: 0.9 });
const STEEL = mat('#dfe2e8', { roughness: 0.4 });
const DARK = mat('#2b2d38', { roughness: 0.6 });

// 車窗畫上斜斜的反光，卡通車才有玻璃感。
const glassTexture = () => canvasTexture(256, 128, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5d7f96'); g.addColorStop(1, '#26343f'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(210,236,250,.55)'; [[40, 34], [92, 12], [186, 22]].forEach(([x, d]) => { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 52, 0); c.lineTo(x + 52 + d, 0); c.lineTo(x + d, h); c.fill(); });
}).texture;
let glassMaterial = null;
const GLASS = () => { glassMaterial ??= new THREE.MeshStandardMaterial({ map: glassTexture(), roughness: 0.12, metalness: 0.1 }); return glassMaterial; };
const pane = (w, h, [x, y, z], ry = 0, rx = 0) => { const m = mesh(new THREE.PlaneGeometry(w, h), GLASS(), [x, y, z]); m.rotation.set(rx, ry, 0, 'YXZ'); return m; };

// 三種輪框：0 鐵圈打洞、1 五爪、2 奶油色輪蓋。
const RIMS = [
  (r, w) => Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * 6.28; return cyl(0.03, 0.03, w * 0.86, [Math.cos(a) * (r - 0.18), Math.sin(a) * (r - 0.18), 0], DARK, 8); }),
  (r, w) => [cyl(r - 0.135, r - 0.135, w * 0.82, [0, 0, 0], DARK, 20), ...Array.from({ length: 5 }, (_, i) => { const m = box([0.052, w * 0.9, r - 0.12], [0, 0, 0], STEEL, 0.01); const a = (i / 5) * 6.28; m.position.set(Math.sin(a) * (r - 0.13) * 0.5, Math.cos(a) * (r - 0.13) * 0.5, 0); m.rotation.set(Math.PI / 2, 0, 0); m.userData.spoke = a; return m; })],
  (r, w) => [cyl(r - 0.13, r - 0.13, w * 0.88, [0, 0, 0], paint(CREAM), 24), cyl(r - 0.2, r - 0.2, w * 0.94, [0, 0, 0], STEEL, 20)],
];
function wheel(x, z, r, w = 0.17, rim = 0) {
  const tyre = mesh(new THREE.TorusGeometry(r - 0.07, 0.08, 10, 26), RUBBER); tyre.scale.z = w / 0.15;
  const hub = cyl(r - 0.11, r - 0.11, w * 0.8, [0, 0, 0], STEEL, 18); hub.rotation.x = Math.PI / 2;
  const cap = cyl(0.05, 0.05, w * 1.02, [0, 0, 0], DARK, 10); cap.rotation.x = Math.PI / 2;
  const parts = RIMS[rim](r, w); parts.forEach((m) => { if (m.userData.spoke === undefined) m.rotation.x = Math.PI / 2; else m.rotation.set(Math.PI / 2, m.userData.spoke, 0, 'ZXY'); });
  const g = bake(group(tyre, hub, cap, ...parts), 0, seeThrough); g.position.set(x, r, z);
  return g;
}
const plate = (x, y, text, w = 0.42) => { const m = mesh(new THREE.PlaneGeometry(w, 0.15), new THREE.MeshStandardMaterial({ map: canvasTexture(168, 60, (c) => { c.fillStyle = CREAM; c.fillRect(0, 0, 168, 60); c.fillStyle = INK; c.font = '900 42px "Avenir Next Condensed","Impact",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 84, 33); }).texture }), [x, y, 0]); m.rotation.y = Math.sign(x) * (Math.PI / 2); return m; };

let beamMaterial = null;
function beam(x, w) {
  beamMaterial ??= new THREE.MeshBasicMaterial({ map: canvasTexture(128, 128, (c) => { [[0, 64, 0.34, 0.5], [26, 60, 0.6, 0.42], [58, 70, 0.92, 0.3]].forEach(([x, r, k, a]) => { c.save(); c.translate(x, 64); c.scale(1, k); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(255,238,200,${a})`); g.addColorStop(0.5, `rgba(255,234,192,${a * 0.4})`); g.addColorStop(1, 'rgba(255,230,184,0)'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); }); }).texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5.4, w * 1.3), beamMaterial);
  m.rotation.x = -Math.PI / 2; m.position.set(x + 2.6, 0.03, 0);
  return m;
}
export const setHeadlights = (power) => { HEADLIGHT.emissiveIntensity = 0.2 + power * 3; TAILLIGHT.emissiveIntensity = 0.2 + power * 1.8; if (beamMaterial) beamMaterial.opacity = power * 0.6; };
const pack = (len, body, wheels, extra = []) => ({ len, mesh: group(bake(group(...body), 0, seeThrough), ...wheels, ...extra), wheels });

/* ---------- 車身彩繪：左右各貼一張 ---------- */
const side = (w, h, y, z, x, draw) => [1, -1].map((s) => {
  const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTexture(Math.round(w * 220), Math.round(h * 220), (c, cw, ch) => draw(c, cw, ch, s)).texture, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), [x, y, s * z]);
  if (s < 0) m.rotation.y = Math.PI;
  return m;
});
const band = (c, w, h, color, a, b, tilt = 0.22) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, h * a); c.lineTo(w, h * (a - tilt)); c.lineTo(w, h * (b - tilt)); c.lineTo(0, h * b); c.fill(); };
const doors = (c, w, h) => { c.strokeStyle = 'rgba(22,23,29,.75)'; c.lineWidth = 4; [[0.27, 0.05], [0.56, 0], [0.8, 0.03]].forEach(([x, d]) => { c.beginPath(); c.moveTo(w * x, 0); c.lineTo(w * (x + d), h); c.stroke(); }); c.fillStyle = INK; [0.47, 0.75].forEach((x) => c.fillRect(w * x, h * 0.16, w * 0.055, h * 0.06)); };
const ART = {
  racer: (c, w, h) => { band(c, w, h, CORAL, 0.62, 0.92); band(c, w, h, INK, 0.94, 1.02); doors(c, w, h); c.fillStyle = CREAM; c.beginPath(); c.arc(w * 0.42, h * 0.46, h * 0.33, 0, 7); c.fill(); slam(c, '08', w * 0.42, h * 0.48, h * 0.42, { fill: INK, tilt: 0 }); },
  taxi: (c, w, h) => { doors(c, w, h); hazard(c, 0, h * 0.72, w, h * 0.16, h * 0.32, '#f7f1e3', INK); slam(c, '小黃', w * 0.42, h * 0.4, h * 0.42, { fill: INK, tilt: 0 }); },
  plain: (c, w, h) => { band(c, w, h, 'rgba(255,255,255,.75)', 0.5, 0.58, 0); band(c, w, h, 'rgba(255,255,255,.4)', 0.64, 0.68, 0); doors(c, w, h); },
  loud: (c, w, h, s) => { band(c, w, h, PINK, 0.4, 1.1, 0.5); band(c, w, h, LIME, 1.14, 1.26, 0.5); halftone(c, w * 0.5, 0, w * 0.5, h, 'rgba(22,23,29,.5)', 14, s); doors(c, w, h); slam(c, '衝啊', w * 0.36, h * 0.5, h * 0.56, { fill: CREAM, edge: INK, width: 12 }); },
};

// 車艙輪廓由後往前四個點；windows 是側窗的 [中心, 寬]。
const CABS = {
  hatch: { line: [[-1.68, 0.9], [-1.5, 1.42], [0.2, 1.42], [0.74, 0.92]], windows: [[-1.03, 0.78], [-0.17, 0.72]], glass: 0.4 },
  sedan: { line: [[-1.32, 0.9], [-0.94, 1.36], [0.16, 1.36], [0.8, 0.92]], windows: [[-0.68, 0.48], [-0.1, 0.52]], glass: 0.33 },
  van: { line: [[-1.77, 0.9], [-1.73, 1.8], [0.9, 1.8], [1.48, 0.92]], windows: [[-1.22, 0.8], [-0.28, 0.9], [0.58, 0.56]], glass: 0.58 },
};
function cabin(c, { line, windows, glass }) {
  const [[bx, by], [rx, top], [fx], [hx, hy]] = line; const y = (by + top) / 2;
  const slope = (x0, y0, x1, w, side) => { const lean = Math.atan2(Math.abs(x0 - x1), top - y0); const long = Math.hypot(x0 - x1, top - y0); return pane(w, long - 0.12, [(x0 + x1) / 2 + side * 0.045 * Math.cos(lean), (y0 + top) / 2 + 0.035 * Math.sin(lean), 0], side * (Math.PI / 2), -lean); };
  const posts = windows.slice(1).map(([x, w]) => x - w / 2 - 0.045);
  return [extrude(line, 1.36, DARK, { bevel: 0.03 }), extrude([[rx - 0.07, top - 0.03], [rx, top + 0.07], [fx - 0.04, top + 0.07], [fx + 0.08, top - 0.03]], 1.4, c, { bevel: 0.05 }),
    slope(hx, hy, fx, 1.22, 1), slope(bx, by, rx, 1.18, -1),
    ...[1, -1].flatMap((s) => [...windows.map(([x, w]) => pane(w, glass, [x, y, s * 0.686], s > 0 ? 0 : Math.PI)), ...posts.map((x) => box([0.07, top - by + 0.08, 0.07], [x, y, s * 0.67], c, 0.01)),
      (() => { const lean = Math.atan2(hx - fx, top - hy); const p = box([0.07, Math.hypot(hx - fx, top - hy) + 0.02, 0.07], [(hx + fx) / 2 + 0.02, y, s * 0.65], c, 0.01); p.rotation.z = lean; return p; })()])];
}

export function makeCar(color, { art = 'plain', shape = 'hatch', taxi = false, number = 'GG 58', rim = { plain: 0, taxi: 2 }[art] ?? 1 } = {}) {
  const c = paint(color);
  const arches = [[1.08, 1], [1.08, -1], [-1.1, 1], [-1.1, -1]].map(([x, s]) => { const a = cyl(0.42, 0.42, 0.1, [x, 0.38, s * 0.765], DARK, 22); a.rotation.x = Math.PI / 2; return a; });
  const body = [
    extrude([[-1.78, 0.34], [-1.82, 0.62], [-1.78, 0.9], [0.62, 0.93], [1.68, 0.84], [1.78, 0.68], [1.78, 0.34]], 1.58, c, { bevel: 0.055 }),
    ...cabin(c, CABS[shape]),
    box([3.72, 0.17, 1.62], [0, 0.36, 0], DARK, 0.03), box([0.16, 0.2, 1.66], [1.84, 0.44, 0], DARK, 0.04), box([0.16, 0.2, 1.66], [-1.86, 0.46, 0], DARK, 0.04), box([0.05, 0.2, 1.3], [1.81, 0.7, 0], DARK, 0.01),
    ...[-0.52, 0.52].flatMap((z) => [box([0.06, 0.17, 0.3], [1.825, 0.7, z], HEADLIGHT, 0.02), box([0.05, 0.2, 0.26], [-1.83, 0.74, z * 1.15], TAILLIGHT, 0.02), box([0.05, 0.07, 0.2], [1.9, 0.46, z * 1.2], paint(AMBER), 0.01)]), ...[-0.18, -0.06, 0.06, 0.18].map((z) => box([0.03, 0.12, 0.03], [1.85, 0.7, z * 1.3], STEEL, 0)),
    box([0.5, 0.03, 0.5], [1.12, 0.915, 0], DARK, 0.01), plate(1.93, 0.44, number), plate(-1.95, 0.5, number), ...[-1, 1].map((s) => box([0.13, 0.13, 0.2], [0.52, 1.02, s * 0.86], DARK, 0.03)),
    ...side(3.3, 0.5, 0.67, 0.797, -0.05, ART[art]), ...arches,
  ];
  if (taxi) body.push(box([0.24, 0.19, 0.7], [-0.4, CABS[shape].line[1][1] + 0.18, 0], mat('#fff4cf', { emissive: '#ffe9a0', emissiveIntensity: 0.7 }), 0.03));
  else if (art === 'racer') body.push(...[-1.2, -0.2].map((x) => box([0.05, 0.05, 1.3], [x, 1.58, 0], DARK, 0)), ...[-0.55, 0.55].map((z) => box([1.4, 0.04, 0.05], [-0.7, 1.6, z], DARK, 0)), box([0.8, 0.24, 0.6], [-0.8, 1.73, 0.1], mat('#9a6b3f'), 0.02), box([0.5, 0.2, 0.44], [-0.1, 1.71, -0.2], CORAL, 0.02));
  return pack(3.8, body, [[1.08, 0.78], [1.08, -0.78], [-1.1, 0.78], [-1.1, -0.78]].map(([x, z]) => wheel(x, z, 0.34, 0.17, rim)), [beam(1.85, 2.3)]);
}

export function makeTruck(color) {
  const c = paint(color);
  const cargo = side(2.86, 1.42, 1.42, 0.872, -0.72, (x, w, h, s) => {
    x.fillStyle = '#e9e2d2'; x.fillRect(0, 0, w, h); x.fillStyle = '#7b4a2c'; x.beginPath(); x.moveTo(s > 0 ? 0 : w, 0); x.lineTo(s > 0 ? w * 0.4 : w * 0.6, 0); x.lineTo(s > 0 ? w * 0.26 : w * 0.74, h); x.lineTo(s > 0 ? 0 : w, h); x.fill();
    halftone(x, 0, h * 0.62, w, h * 0.38, 'rgba(255,194,46,.8)', 18, s); slam(x, '阿桃豆花', w * 0.53, h * 0.42, h * 0.36, { fill: CREAM, edge: INK, drop: CORAL, width: 16 }); slam(x, '早上現磨，下午賣完', w * 0.55, h * 0.78, h * 0.115, { fill: INK, tilt: 0 });
  });
  const body = [
    box([3, 1.56, 1.74], [-0.72, 1.42, 0], '#d7d0c1', 0.03), ...cargo, ...[0.66, 2.2].flatMap((y) => [box([3.06, 0.08, 1.8], [-0.72, y, 0], DARK, 0.01)]),
    extrude([[0.88, 0.42], [0.88, 1.94], [1.76, 1.94], [2.06, 1.24], [2.12, 0.42]], 1.62, c, { bevel: 0.05 }), pane(1.34, 0.72, [1.985, 1.56, 0], Math.PI / 2, -0.4), ...[1, -1].map((s) => pane(0.66, 0.5, [1.42, 1.5, s * 0.815], s > 0 ? 0 : Math.PI)),
    box([4.4, 0.18, 1.5], [-0.05, 0.42, 0], DARK, 0.02), box([0.14, 0.26, 1.7], [2.16, 0.46, 0], DARK, 0.03), ...[-0.58, 0.58].flatMap((z) => [box([0.05, 0.2, 0.28], [2.14, 0.82, z], HEADLIGHT, 0.02), box([0.05, 0.26, 0.16], [-2.24, 0.66, z], TAILLIGHT, 0.02)]),
    plate(2.24, 0.48, 'DH 0711'), ...[-1, 1].map((s) => box([0.06, 0.36, 0.16], [1.95, 1.5, s * 0.96], DARK, 0.02)), box([0.4, 0.05, 1.5], [1.32, 2.02, 0], DARK, 0.01),
  ];
  return pack(4.6, body, [[1.4, 0.76], [1.4, -0.76], [-1.45, 0.76], [-1.45, -0.76]].map(([x, z]) => wheel(x, z, 0.38)), [beam(2.2, 2.3)]);
}

function scooterBody(color, seed = 1) {
  const c = paint(color); const accent = [LIME, CORAL, CYAN, AMBER][seed % 4];
  const mirrors = [-1, 1].flatMap((s) => { const stalk = cyl(0.01, 0.01, 0.26, [0.44, 1.12, s * 0.26], DARK, 6); stalk.rotation.x = s * 0.35; return [stalk, ball(0.062, [0.44, 1.25, s * 0.31], DARK, [0.35, 0.8, 1.1])]; });
  const bar = cyl(0.022, 0.022, 0.66, [0.44, 0.99, 0], DARK, 8); bar.rotation.x = Math.PI / 2;
  const fork = cyl(0.035, 0.035, 0.6, [0.58, 0.5, 0], STEEL, 8); fork.rotation.z = 0.32;
  const muffler = cyl(0.055, 0.045, 0.5, [-0.62, 0.27, 0.19], STEEL, 12); muffler.rotation.z = 1.42;
  return [
    extrude([[-0.88, 0.5], [-0.84, 0.7], [-0.3, 0.72], [-0.1, 0.62], [0.0, 0.33], [0.42, 0.31], [0.42, 0.2], [-0.12, 0.19], [-0.5, 0.33]], 0.34, c, { bevel: 0.045 }), extrude([[0.34, 0.24], [0.28, 0.32], [0.38, 0.9], [0.52, 1.0], [0.64, 0.86], [0.56, 0.5], [0.5, 0.24]], 0.4, c, { bevel: 0.045 }),
    extrude([[-0.84, 0.74], [-0.12, 0.72], [-0.1, 0.78], [-0.42, 0.84], [-0.82, 0.87]], 0.3, DARK, { bevel: 0.03 }), extrude([[0.48, 0.36], [0.62, 0.48], [0.86, 0.44], [0.94, 0.28], [0.88, 0.26], [0.78, 0.38], [0.6, 0.38]], 0.17, c, { bevel: 0.02 }),
    box([0.05, 0.13, 0.22], [0.635, 0.82, 0], HEADLIGHT, 0.02), box([0.05, 0.09, 0.24], [-0.93, 0.62, 0], TAILLIGHT, 0.02), plate(-0.955, 0.45, 'GGB', 0.24), ...[1, -1].map((s) => { const b = box([0.44, 0.06, 0.02], [-0.52, 0.56, s * 0.178], accent, 0); b.rotation.z = 0.16; return b; }),
    ...(seed % 3 === 0 ? [box([0.36, 0.34, 0.36], [-0.78, 1.06, 0], DARK, 0.03), box([0.37, 0.07, 0.37], [-0.78, 1.16, 0], accent, 0.01)] : [box([0.24, 0.025, 0.3], [-0.92, 0.86, 0], STEEL, 0)]),
    bar, fork, muffler, ...[-1, 1].map((s) => { const g = cyl(0.03, 0.03, 0.12, [0.44, 0.99, s * 0.3], RUBBER, 8); g.rotation.x = Math.PI / 2; return g; }), ...mirrors,
  ];
}
export function makeScooter(color, rider, seed = 1) {
  const wheels = [wheel(0.72, 0, 0.23, 0.12), wheel(-0.62, 0, 0.23, 0.12)];
  if (!rider) return pack(1.9, scooterBody(color, seed), wheels);
  const p = sit(makePerson(rider), 0.76, { thigh: 1.2, knee: 1.05 });
  p.rotation.y = Math.PI / 2; p.position.set(-0.36, 0, 0);
  for (let i = 0; i < 30; i += 1) animatePerson(p, 1 / 30, 0, 'ride');
  return pack(1.9, scooterBody(color, seed), wheels, [p, beam(0.7, 1.2)]);
}
export const spin = (v, dist) => v.wheels.forEach((w) => { w.rotation.z -= dist / 0.3; });
