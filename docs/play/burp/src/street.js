// 北側街道：馬路 z 1.9..8.7、兩側人行道、商店公寓、街道兩端的隧道。
import * as THREE from 'three';
import { box, cyl, ball, group, mat, mesh, wire, floorPlane, tileBox, canvasTexture, glowMaterial, seeded, at, FONT } from './kit.js';
import * as tex from './textures.js';
import * as prop from './props.js';
import { shelfRow, toolWall, STOCK } from './goods.js';
import { makeScooter } from './vehicles.js';

export const CROSS_X = -7;
export const CROSS_HALF = 1.7;
const { INK, LIME, CORAL, CREAM, CYAN, PINK, AMBER } = tex;
const { IRON, DARK, lit } = prop;
const REACH = 44;

/* ---------- 地面 ---------- */
const mark = (w, d, x, z, px, draw, ry = 0) => { const m = floorPlane(1, 1, x, z, 0.008, tex.decal(px, Math.round((px * d) / w), draw)); m.scale.set(w, d, 1); m.rotation.z = ry; return m; };
function roadMarks() {
  const paint = tex.roadPaint(); const line = (w, d, x, z) => floorPlane(w, d, x, z, 0.006, paint);
  const wear = (c, w, h) => { c.globalCompositeOperation = 'destination-out'; const r = seeded(w); for (let i = 0; i < 240; i += 1) { c.fillStyle = `rgba(0,0,0,${r() * 0.6})`; c.beginPath(); c.ellipse(r() * w, r() * h, 2 + r() * 12, 1 + r() * 5, r() * 3, 0, 7); c.fill(); } };
  const arrow = (c, w, h) => { c.fillStyle = CREAM; c.beginPath(); [[0, 0.4], [0.62, 0.4], [0.62, 0.12], [1, 0.5], [0.62, 0.88], [0.62, 0.6], [0, 0.6]].forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h))); c.fill(); wear(c, w, h); };
  const slow = (c, w, h) => { c.fillStyle = CREAM; c.font = `900 ${h * 0.86}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('慢', w / 2, h * 0.52); wear(c, w, h); };
  const patch = (c, w, h) => { const r = seeded(3); c.fillStyle = 'rgba(46,48,60,.85)'; c.beginPath(); c.moveTo(14, 20); c.lineTo(w - 24, 8); c.lineTo(w - 10, h - 26); c.lineTo(26, h - 10); c.fill(); c.strokeStyle = 'rgba(24,24,32,.9)'; c.lineWidth = 9; c.stroke(); for (let i = 0; i < 50; i += 1) { c.fillStyle = 'rgba(150,152,160,.2)'; c.fillRect(30 + r() * (w - 70), 30 + r() * (h - 70), 5, 4); } };
  const cover = (c, w) => { c.fillStyle = '#3b3e49'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.48, 0, 7); c.fill(); c.strokeStyle = '#777b87'; c.lineWidth = 7; c.stroke(); c.lineWidth = 5; for (let i = -4; i <= 4; i += 1) { const s = Math.sqrt(16 - i * i) * w * 0.095; c.beginPath(); c.moveTo(w / 2 - s, w / 2 + i * w * 0.095); c.lineTo(w / 2 + s, w / 2 + i * w * 0.095); c.stroke(); } };
  const skid = (c, w, h) => { [0.2, 0.75].forEach((t) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(24,24,32,0)'); g.addColorStop(0.5, 'rgba(24,24,32,.55)'); g.addColorStop(1, 'rgba(24,24,32,0)'); c.fillStyle = g; c.fillRect(0, h * t - 9, w, 18); }); };
  return [
    ...Array.from({ length: 21 }, (_, i) => -40 + i * 4).filter((x) => Math.abs(x - CROSS_X) > 3.2).map((x) => line(1.8, 0.14, x, 5.32)),
    ...Array.from({ length: 6 }, (_, i) => line(CROSS_HALF * 2, 0.58, CROSS_X, 2.62 + i * 1.08)),
    line(0.34, 3, CROSS_X + CROSS_HALF + 0.72, 3.65), line(0.34, 3, CROSS_X - CROSS_HALF - 0.72, 6.98), ...[2.22, 8.38].map((z) => line(REACH * 2, 0.11, 0, z)),
    mark(2.7, 1.1, 3.6, 7.0, 480, arrow), mark(2.7, 1.1, -14.4, 7.0, 480, arrow), mark(2.7, 1.1, 1.2, 3.68, 480, arrow, Math.PI), mark(2.1, 2.1, 10.6, 7.0, 420, slow, Math.PI / 2), mark(2.1, 2.1, -15.5, 3.7, 420, slow, -Math.PI / 2),
    mark(3.4, 1.9, -1.2, 6.4, 480, patch), mark(2.2, 1.4, 6.9, 3.2, 360, patch, 0.1), mark(2.8, 1.6, -19, 5.9, 420, patch, Math.PI), mark(4.6, 1.5, -2.9, 3.6, 420, skid, 0.05),
    ...[[2.5, 5.0], [-12.6, 3.2], [13.6, 4.7], [-3.6, 7.6]].map(([x, z]) => mark(0.92, 0.92, x, z, 220, cover)),
  ];
}
function ground() {
  const bumps = tex.decal(256, 256, (c) => { c.fillStyle = '#e9b52c'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) { c.fillStyle = 'rgba(90,50,20,.45)'; c.beginPath(); c.arc(x * 64 + 35, y * 64 + 36, 19, 0, 7); c.fill(); c.fillStyle = '#ffd658'; c.beginPath(); c.arc(x * 64 + 31, y * 64 + 30, 18, 0, 7); c.fill(); } });
  bumps.map.wrapS = bumps.map.wrapT = THREE.RepeatWrapping; bumps.map.repeat.set(2.6, 2.6);
  const slab = tex.slabs(1 / 3.6, 1 / 3.6);
  const kerbs = [[1.86, 0.2], [8.76, 0.2]].flatMap(([z, d]) => Array.from({ length: 74 }, (_, i) => { const x = -43.8 + i * 1.2; return box([1.17, 0.18, d], [x, 0.045, z], Math.abs(x - CROSS_X) < 1.9 ? '#e2b43a' : i % 7 === 3 ? '#9d9a9c' : '#b4b0ad', 0.03, 1); }));
  const grates = [-15.2, -2.8, 6.6, 17].flatMap((x) => Array.from({ length: 7 }, (_, i) => box([0.045, 0.02, 0.36], [x + i * 0.09, 0.012, 8.45], '#23252e', 0)));
  return [
    floorPlane(170, 80, 0, -30, -0.03, '#6f717b'), floorPlane(REACH * 2 + 10, 6.9, 0, 5.3, 0, tex.asphalt(1 / 5.6, 1 / 5.6)),
    floorPlane(REACH * 2, 1.95, 0, 0.93, 0.115, slab), floorPlane(REACH * 2, 1.85, 0, 9.72, 0.115, slab), ...kerbs, ...grates, ...roadMarks(),
    floorPlane(3.4, 0.46, CROSS_X, 1.5, 0.121, bumps), floorPlane(3.4, 0.46, CROSS_X, 9.12, 0.121, bumps), floorPlane(5.6, 0.34, -2.5, 0.95, 0.121, bumps),
  ];
}

/* ---------- 商店與公寓 ---------- */
const paneLit = lit(new THREE.MeshStandardMaterial({ color: '#6f93a6', roughness: 0.12, metalness: 0.2, emissive: '#ffbf72', emissiveIntensity: 0 }), 0, 1.15);
const paneCool = lit(new THREE.MeshStandardMaterial({ color: '#5f8398', roughness: 0.12, metalness: 0.2, emissive: '#74b8ff', emissiveIntensity: 0 }), 0, 0.55);
const paneDark = mat('#4d6b7e', { roughness: 0.1, metalness: 0.25 });
const interior = lit(new THREE.MeshStandardMaterial({ color: '#cfae86', roughness: 0.9, emissive: '#ffcf8f', emissiveIntensity: 0.2 }), 0.16, 0.95);

function windowUnit(x, y, w, h, i) {
  const frame = ['#ded8ca', '#5d6472', '#b9b1a3'][i % 3];
  const parts = [box([w, h, 0.05], [x, y, 0.01], [paneLit, paneDark, paneLit, paneCool, paneDark][i % 5], 0), box([w + 0.26, 0.11, 0.24], [x, y - h / 2 - 0.09, 0.1], '#a7a29f', 0.02), box([w + 0.2, 0.1, 0.16], [x, y + h / 2 + 0.08, 0.06], '#8b8790', 0.015),
    ...[-w / 2, 0, w / 2].map((d) => box([0.075, h + 0.08, 0.12], [x + d, y, 0.06], frame, 0.01)), ...[-h / 2, h / 2].map((d) => box([w + 0.07, 0.075, 0.12], [x, y + d, 0.06], frame, 0.01))];
  if (i % 4 !== 2) parts.push(box([w * 0.34, h * 0.9, 0.02], [x - w * 0.28, y, 0.05], ['#d2ab7a', '#7e98a8', '#c86f55'][i % 3], 0));
  if (i % 3 === 0) {
    const rail = ['#6b7280', '#8a4a3c', '#4f7470'][i % 3];
    parts.push(...Array.from({ length: 8 }, (_, k) => box([0.024, 0.62, 0.024], [x - w / 2 - 0.06 + (k * (w + 0.12)) / 7, y - h / 2 + 0.24, 0.42], rail, 0)), ...[0.55, -0.06].map((d) => box([w + 0.18, 0.04, 0.04], [x, y - h / 2 + d, 0.42], rail, 0)), box([w + 0.2, 0.05, 0.42], [x, y - h / 2 - 0.12, 0.22], '#8b8790', 0.01),
      at(prop.plantPot(i, '#a9503a'), x + 0.32, y - h / 2 - 0.08, 0.24), ...(i % 2 ? [at(prop.plantPot(i + 5, '#7c7f8c'), x - 0.36, y - h / 2 - 0.08, 0.24)] : []));
  }
  if (i % 5 === 1) parts.push(...[['#e9e2d2', -0.3], [CORAL, 0.02], ['#6f8fb0', 0.32]].map(([color, d]) => box([0.26, 0.42, 0.02], [x + d, y - h / 2 + 0.1, 0.5], color, 0.005)), wire([[x - w / 2, y - h / 2 + 0.33, 0.5], [x + w / 2, y - h / 2 + 0.33, 0.5]], 0.008, DARK, 2));
  return parts;
}

const FRUIT = ['#e2573f', '#efb43a', '#3f8fa8', '#efe3cb', '#6a9a55', '#cf7f4a', '#6e61a0'];
function televisions(w) {
  const { texture } = canvasTexture(256, 192, (c) => { const r = seeded(3); [CYAN, '#2b3a5a', PINK, '#1d2238'].forEach((v, i) => { c.fillStyle = v; c.fillRect(0, i * 48, 256, 48); }); for (let i = 0; i < 500; i += 1) { c.fillStyle = `rgba(255,255,255,${r() * 0.6})`; c.fillRect(r() * 256, r() * 192, 7, 2); } });
  const screen = lit(glowMaterial(texture, 0.8), 0.7, 1.9);
  return Array.from({ length: 12 }, (_, i) => { const [cx, cy] = [-2.55 + (i % 6) * 1.0 + (i > 5 ? 0.18 : 0), 0.45 + Math.floor(i / 6) * 0.78]; const face = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), screen); face.position.set(-0.06, 0.02, 0.31); return at(group(box([0.88, 0.7, 0.6], [0, 0, 0], ['#3a3d49', '#7a4a38', '#b9b1a3'][i % 3], 0.04), face, ...[0.12, -0.02].map((y) => ball(0.03, [0.35, y, 0.31], CREAM))), Math.min(cx, w / 2 - 0.9), cy + 0.02, -1.15, (i % 3 - 1) * 0.08); });
}
function shopFront(w, kind, rnd) {
  const back = -2.0;
  if (kind === 'shutter') {
    const tag = mesh(new THREE.PlaneGeometry(w - 1.2, 2.5), tex.decal(1024, 340, (c, cw, ch) => { tex.halftone(c, 40, 60, 380, 240, 'rgba(255,90,146,.6)', 24); tex.slam(c, '嗝嗝', cw * 0.4, ch * 0.5, 230, { fill: AMBER, edge: INK, drop: CORAL, width: 30 }); tex.slam(c, '今天不想開', cw * 0.78, ch * 0.75, 54, { fill: CREAM }); }), [0, 1.45, -0.17]);
    return [tileBox([w - 1, 2.8, 0.08], [0, 1.42, -0.24], tex.ribbed('#8c9099', 1, 0.6)), tag, box([w - 1, 0.26, 0.34], [0, 2.9, -0.1], '#666a76', 0.03)];
  }
  const base = [box([w - 1, 2.9, 0.06], [0, 1.5, back - 0.02], interior, 0), box([w - 1, 0.06, 1.9], [0, 2.9, -1.1], '#5a4a44', 0), ...[-0.25, 0.25].map((t) => box([1.6, 0.05, 0.12], [t * w, 2.84, -0.9], prop.tube(CREAM), 0.01))];
  if (kind === 'tv') return [...base, ...televisions(w), ...shelfRow(w, 2.05, back + 0.25, rnd, STOCK.tv)];
  const stands = [-1.7, 0, 1.7].flatMap((x) => [at(prop.crate('#8a5b36'), x - 0.32, 0.36, -0.62), at(prop.crate('#a8703f'), x + 0.24, 0.36, -0.62), box([1.3, 0.36, 0.6], [x, 0.18, -0.62], '#5f4634', 0.02),
    ...Array.from({ length: 12 }, (_, i) => ball(0.105, [x - 0.5 + (i % 6) * 0.2, 0.7 + (i % 2) * 0.04, -0.72 + Math.floor(i / 6) * 0.2], FRUIT[(Math.floor(x) + 9 + (i % 6 > 2 ? 3 : 0)) % 7]))]);
  const rows = (list) => list.flatMap((y) => shelfRow(w, y, back + 0.25, rnd, STOCK[kind]));
  if (kind === 'fruit') return [...base, ...rows([0.5, 1.15, 1.8]), ...stands];
  return [...base, ...rows([0.5, 1.15]), ...toolWall(w, 2.24, back + 0.08), at(prop.carton(0.6, 0.45, 0.5), -w / 2 + 1.1, 0.12, -0.7), at(prop.carton(0.5, 0.34, 0.42), -w / 2 + 1.15, 0.57, -0.72, 0.3), at(prop.crate('#3f8fa8'), w / 2 - 1.2, 0.12, -0.6), at(prop.crate('#e2573f'), w / 2 - 1.2, 0.46, -0.6, 0.12)];
}

function apartment({ x, w, h, look, seed, name, sub, style, kind, side, roof = [] }) {
  const rnd = seeded(seed); const slots = [];
  for (let y = 5.25; y < h - 0.8; y += 2.35) [-0.31, 0, 0.31].forEach((f) => slots.push([f * w, y]));
  const front = mesh(new THREE.PlaneGeometry(w, h - 3.0), tex.facade(w, h - 3.0, { ...look, seed, drips: slots.map(([a, b]) => [a, b - 3.75, w * 0.2]) }), [0, 3.0 + (h - 3.0) / 2, 0.005]);
  const plain = mat(`hsl(${look.hue}, ${Math.round(look.sat * 0.8)}%, ${look.light - 7}%)`, { roughness: 0.9 });
  const parts = [box([w, h - 3.0, 8], [0, 3.0 + (h - 3.0) / 2, -4.0], plain, 0), front, tileBox([w, 3.1, 5.8], [0, 1.55, -5.1], plain), ...[-1, 1].map((s) => tileBox([0.56, 3.1, 0.7], [s * (w / 2 - 0.28), 1.55, -0.35], plain)),
    floorPlane(w, 2.2, 0, -1.05, 0.12, '#8a817c'), ...shopFront(w, kind, rnd), box([w - 0.1, 0.12, 0.5], [0, 2.96, 0.2], DARK, 0.02), at(prop.sign(name, w - 0.6, 0.98, { ...style, sub }), 0, 3.55, 0.22),
    box([w + 0.2, 0.22, 8.3], [0, h + 0.06, -4.0], '#8b8790', 0.03), ...[-1, 1].map((s) => box([0.16, 0.5, 8.2], [s * (w / 2), h + 0.36, -4.0], '#7c7884', 0.02)), box([w, 0.5, 0.16], [0, h + 0.36, 0], '#7c7884', 0.02)];
  slots.forEach(([a, b], i) => parts.push(...windowUnit(a, b, w * 0.2, 1.35, i + seed)));
  for (let y = 5.25, i = seed; y < h - 0.8; y += 2.35, i += 1) parts.push(at(prop.airCon(), w * (i % 2 ? 0.455 : -0.155) - (i % 2 ? 0.3 : 0), y - 0.35, 0), box([w + 0.04, 0.1, 0.12], [0, y + 1.17, 0.02], '#8b8790', 0.02));
  const edge = side * (w / 2 - 0.12);
  parts.push(prop.pipe([[-edge, 3.1, 0.08], [-edge, h * 0.6, 0.08], [-edge + side * 0.3, h * 0.6 + 0.3, 0.08], [-edge + side * 0.3, h, 0.08]], '#6d707c'), at(prop.sign(name, 0.9, Math.min(3.4, name.length * 0.86), { ...style, vertical: true, double: true, night: 1.5 }), side * (w / 2 - 0.62), 5.9, 0.85, Math.PI / 2 - side * 0.35),
    ...roof.map(([thing, rx, rz, ry = 0]) => at(thing, rx, h + 0.16, rz, ry)));
  return at(group(...parts), x, 0, 0);
}
const APARTMENTS = () => [
  { x: -14, w: 9, h: 9.9, look: { hue: 14, sat: 34, light: 46, kind: 'brick', band: '#e9d9b8' }, seed: 4, name: '順手五金', sub: '螺絲燈泡都有', style: { bg: '#d99a24', fg: CREAM }, kind: 'goods', side: 1, roof: [[prop.waterTank(), 2.2, -2.4], [prop.antenna(2.3), -3.3, -1.2, 0.4], [prop.billboard('夜貓樂團', 4.4, 1.7, { bg: '#5b3f7d', fg: AMBER, accent: INK }), -1.4, -1.6, 0.06]] },
  { x: 14, w: 9, h: 12.2, look: { hue: 188, sat: 17, light: 45, kind: 'tile', band: CORAL }, seed: 9, name: '貓耳電器', sub: '二手電視、收音機', style: { bg: '#1f7f93', fg: CREAM }, kind: 'tv', side: -1, roof: [[prop.waterTank(), 2.4, -3], [prop.dish(), -3, -0.8, 0.4], [prop.antenna(), 3.6, -0.8]] },
  { x: -23.7, w: 9.6, h: 12.2, look: { hue: 262, sat: 13, light: 46, kind: 'panel', band: '#e2b43a' }, seed: 14, name: '阿桃理髮', style: { bg: PINK, fg: CREAM }, kind: 'shutter', side: 1, roof: [[prop.waterTank(), -2.4, -2.6], [prop.billboard('冰的！', 4.2, 2.0, { bg: CYAN, fg: CREAM, accent: INK, size: 0.7 }), 1.4, -1.4, 0.2]] },
  { x: 23.7, w: 9.6, h: 9.9, look: { hue: 34, sat: 34, light: 56, kind: 'tile', band: '#7c4a33' }, seed: 23, name: '春日水果', sub: '甜不甜都幫你挑', style: { bg: '#5f9a3a', fg: CREAM }, kind: 'fruit', side: -1, roof: [[prop.waterTank(), 0.4, -3.2], [prop.antenna(2.6), 3.4, -1.4], [prop.billboard('吃飽再說', 5, 1.7, { bg: CORAL, fg: CREAM }), -1.6, -1.2, -0.12]] },
  { x: -33.4, w: 9.4, h: 9.2, look: { hue: 206, sat: 16, light: 40, kind: 'brick' }, seed: 31, name: '回音唱片', style: { style: 'dark', fg: LIME }, kind: 'shutter', side: 1 },
  { x: 33.4, w: 9.4, h: 13.2, look: { hue: 8, sat: 22, light: 50, kind: 'panel', band: '#3f6f86' }, seed: 37, name: '有燈就開', style: { style: 'dark', fg: AMBER }, kind: 'goods', side: -1 },
];

/* ---------- 遠處樓群 ---------- */
function towers() {
  const sheet = (draw) => { const { texture } = canvasTexture(512, 512, draw); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(1 / 13, 1 / 15); return texture; };
  const map = sheet((c) => { const r = seeded(8); c.fillStyle = '#d9d4d6'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y += 1) { for (let x = 0; x < 8; x += 1) { c.fillStyle = ['#7d8ea3', '#94a4b4', '#667a92'][Math.floor(r() * 3)]; c.fillRect(x * 64 + 10, y * 64 + 14, 44, 34); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(x * 64 + 10, y * 64 + 14, 44, 5); } c.fillStyle = 'rgba(70,60,90,.24)'; c.fillRect(0, y * 64 + 54, 512, 7); } });
  const glow = sheet((c) => { const r = seeded(19); c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) if (r() < 0.45) { c.fillStyle = ['#ffbe6e', '#ffe0ac', '#8fd0ff', '#ff8fb8'][Math.floor(r() * 4)]; c.fillRect(x * 64 + 10, y * 64 + 14, 44, 34); } });
  const make = (color) => lit(new THREE.MeshStandardMaterial({ color, map, emissive: '#fff', emissiveMap: glow, emissiveIntensity: 0, roughness: 0.9 }), 0, 1.15);
  const tones = ['#b98f80', '#8fa3b4', '#a99ab6', '#b7a98c', '#7f8fa6'].map(make);
  const block = ([x, h, w, z], i) => group(tileBox([w, h, 8], [x, h / 2, z], tones[i % 5]), box([w + 0.3, 0.3, 8.3], [x, h, z], '#6f6b78', 0), box([w * 0.3, 1.5, 2.4], [x + w * 0.2, h + 0.7, z], '#7c7884', 0));
  const near = [[-5.4, 11.8, 8.6, -20], [5.2, 9.6, 8.8, -21], [-16.4, 15, 9.5, -25], [18, 17, 10, -26], [-30, 14, 12, -22], [31, 16, 12, -24]];
  const far = [[-44, 24, 13, -34], [45, 22, 13, -33], [-3, 17, 7, -40], [-25, 27, 9, -48], [10, 23, 8, -50], [27, 30, 10, -50], [-60, 34, 14, -52], [62, 31, 14, -50], [-12, 33, 8, -64], [40, 40, 11, -70]];
  const south = [[-32, 11, 11, 20], [32.5, 9, 11, 19], [-44, 19, 14, 34], [-24, 23, 11, 44], [-6, 17, 12, 42], [9, 26, 10, 50], [25, 19, 13, 43], [45, 24, 14, 36], [-60, 30, 14, 52], [60, 33, 14, 52], [-14, 36, 9, 66], [32, 38, 10, 68]];
  const roofs = [at(prop.billboard('嗝嗝堡', 6, 2.3, { bg: CORAL, fg: CREAM, accent: INK, size: 0.72 }), -5.2, 11.9, -16.4), at(prop.billboard('24H 有人在', 5, 1.6, { style: 'dark', fg: LIME }), 5.4, 9.7, -17.2), at(prop.waterTank(), -8.6, 11.95, -18), at(prop.antenna(3), 8.2, 9.75, -17.4), at(prop.billboard('便當', 4, 2.4, { bg: AMBER, fg: CREAM, accent: INK, size: 0.72 }), 18, 17.1, -22.4)];
  const mast = group(...[-1, 1].flatMap((s) => [wire([[s * 1.6, 0, 0], [s * 0.4, 14, 0], [0, 24, 0]], 0.12, IRON, 8), wire([[0, 0, s * 1.6], [0, 14, s * 0.4], [0, 24, 0]], 0.12, IRON, 8)]), ...[4, 8, 12, 16].map((y) => box([2.6 - y * 0.14, 0.1, 0.1], [0, y, 0], CORAL, 0)), ball(0.3, [0, 24.2, 0], prop.tube(CORAL)));
  return [...[...near, ...far, ...south].map(block), ...roofs, at(mast, -36, 22, -58)];
}

/* ---------- 街道兩端的隧道 ---------- */
function tunnel(side) {
  const shape = new THREE.Shape([[-1.4, 0], [12, 0], [12, 6.6], [-1.4, 6.6]].map(([a, b]) => new THREE.Vector2(a, b)));
  const hole = new THREE.Path(); hole.moveTo(2.05, 0); hole.lineTo(2.05, 3.0); hole.quadraticCurveTo(2.05, 4.5, 3.6, 4.5); hole.lineTo(7.0, 4.5); hole.quadraticCurveTo(8.55, 4.5, 8.55, 3.0); hole.lineTo(8.55, 0); shape.holes.push(hole);
  const face = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: false }), mat('#77747f', { roughness: 0.95 }), [0, 0, 0]); face.rotation.y = -Math.PI / 2;
  const stripe = new THREE.MeshStandardMaterial({ map: canvasTexture(1024, 96, (c) => { tex.hazard(c, 0, 0, 1024, 96, 96); c.fillStyle = INK; c.fillRect(390, 6, 244, 84); tex.slam(c, '限高 4.2', 512, 50, 60, { fill: AMBER, tilt: 0 }); }).texture, roughness: 0.8 });
  const board = mesh(new THREE.PlaneGeometry(6.6, 0.62), stripe, [side * -0.03 + (side > 0 ? -0.9 : 0), 5.0, 5.3]); board.rotation.y = -side * (Math.PI / 2);
  const inside = [box([9, 0.1, 6.6], [side * 4.6, 4.55, 5.3], '#23252e', 0), ...[1.95, 8.65].map((z) => box([9, 4.5, 0.1], [side * 4.6, 2.25, z], '#32343f', 0)), box([0.1, 4.6, 6.8], [side * 9, 2.3, 5.3], '#101118', 0), ...[1.4, 3.6, 5.8].flatMap((x) => [2.1, 8.5].map((z) => box([1.1, 0.09, 0.05], [side * x, 3.3, z], prop.tube(AMBER), 0.01)))];
  const top = [box([5, 0.5, 14.5], [side * 2, 6.8, 5.0], '#8b8790', 0.03), box([0.14, 0.9, 14.5], [side * -0.4, 7.4, 5.0], '#6d707c', 0.02), ...Array.from({ length: 5 }, (_, i) => at(prop.plantPot(i + 40, '#6d707c'), side * 0.1, 7.0, 0.6 + i * 2.1)), ...prop.posters([[0, 0, 1.7], [4, 0, 1.75]], 0).map((m, i) => { m.position.set(side > 0 ? -0.92 : 0.02, 1.7, i ? 9.6 : 0.8); m.rotation.y = -side * (Math.PI / 2); return m; })];
  return at(group(face, board, ...inside, ...top), side * 38 + (side > 0 ? 0.9 : 0), 0, 0);
}

function crossingLight(solid) {
  const red = new THREE.MeshStandardMaterial({ color: '#5b211d', emissive: '#ff3a2a', emissiveIntensity: 0 });
  const green = new THREE.MeshStandardMaterial({ color: '#1c4a45', emissive: '#2ff2b8', emissiveIntensity: 0 });
  [[CROSS_X - 2.35, 1.45], [CROSS_X + 2.35, 9.2]].forEach(([x, z]) => {
    solid.push(cyl(0.055, 0.07, 3.1, [x, 1.6, z], IRON, 12), box([0.46, 1.0, 0.28], [x, 2.75, z], DARK, 0.05), box([0.5, 0.05, 0.4], [x, 3.27, z], '#e2b43a', 0.01), box([0.16, 0.24, 0.14], [x, 1.2, z + 0.1], '#e2b43a', 0.02));
    [1, -1].forEach((f) => [[2.98, red], [2.52, green]].forEach(([y, m]) => { const disc = cyl(0.155, 0.155, 0.03, [x, y, z + f * 0.145], m, 24); disc.rotation.x = Math.PI / 2; const hood = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 20, 1, true, Math.PI / 2, Math.PI), mat('#262832', { side: THREE.DoubleSide }), [x, y, z + f * 0.2]); hood.rotation.x = Math.PI / 2; if (f < 0) hood.rotation.y = 0; solid.push(disc, hood); }));
  });
  return (walk) => { red.emissiveIntensity = walk ? 0 : 2.4; green.emissiveIntensity = walk ? 2.4 : 0; };
}

const POLES = [-28.6, -18.8, -9.75, 9.75, 18.8, 28.6];
function furniture() {
  const parked = [[11.4, '#4f6f8f'], [12.3, '#e2573f'], [13.2, '#e9e2d2'], [14.1, '#2f8a86'], [15.0, '#efb43a'], [-11.6, '#e9e2d2'], [-12.5, '#3f8fa8'], [-13.4, PINK]].map(([x, c], i) => at(makeScooter(c).mesh, x, 0.115, 1.0, -Math.PI / 2 + 0.16 + (i % 3) * 0.06));
  const wires = POLES.slice(1).flatMap((x, i) => prop.cables([POLES[i], 7.35, 1.55], [x, 7.35, 1.55], { sag: 0.55, offsets: [[0, -0.05], [0, 0.35], [-0.62, 0], [-0.7, 0.3], [-2.3, 0.02]] }));
  const across = [[-18.8, -16.2], [-9.75, -11.4], [9.75, 11.6], [18.8, 20.4]].flatMap(([a, b]) => prop.cables([a, 7.3, 1.6], [b, 7.0, 10.3], { sag: 0.7, offsets: [[0, 0], [-0.5, 0.06]] }));
  return [...parked, ...wires, ...across, ...POLES.map((x) => prop.pole(x, 1.55)), ...[-16.2, -11.4, 11.6, 20.4].map((x) => prop.pole(x, 10.3, { h: 7.2, face: -1 })),
    at(prop.vending('#e2573f', LIME, 3), -10.55, 0.11, 0.45), at(prop.vending('#2f6f9a', CYAN, 8), 10.7, 0.11, 0.42), at(prop.cone(), -4.0, 0.0, 8.2), at(prop.cone(), 8.1, 0.0, 2.45, 0.6), at(prop.cone(1.45), 8.75, 0.06, 2.7, 1.1), at(prop.barrier(), 17.4, 0.115, 9.6, 0.1),
    at(prop.trashBag(1.1), 19.6, 0.11, 0.5), at(prop.trashBag(0.9), 19.2, 0.11, 0.75, 1), at(prop.carton(0.6, 0.4, 0.45), 20.1, 0.11, 0.6, 0.3), at(prop.crate('#3f8fa8'), -18.0, 0.11, 0.5), at(prop.crate('#e2573f'), -18.0, 0.45, 0.5, 0.2), at(prop.plantPot(2), -17.4, 0.11, 0.6), at(prop.plantPot(7, '#3f6f86'), 18.3, 0.11, 0.5)];
}

export function buildStreet() {
  const solid = [...ground(), ...furniture(), ...towers(), ...APARTMENTS().map(apartment), tunnel(-1), tunnel(1)];
  const setWalk = crossingLight(solid);
  const thin = (x, z, r = 0.16) => [x - r, x + r, z - r, z + r];
  const obstacles = [[-40, -9.2, -14, 0.1], [9.2, 40, -14, 0.1], [-14.0, -11.1, 0, 1.9], [10.9, 15.6, 0, 1.9], [-11.1, -10, 0, 0.85], [10.15, 11.3, 0, 0.85], [17.9, 20.3, 0.1, 0.9], [-18.4, -17.2, 0.1, 0.85], [16.6, 18.2, 9.3, 9.9],
    ...POLES.map((x) => thin(x, 1.55, 0.18)), ...[-16.2, -11.4, 11.6, 20.4].map((x) => thin(x, 10.3, 0.18)), thin(CROSS_X - 2.35, 1.45, 0.1), thin(CROSS_X + 2.35, 9.2, 0.1)];
  return { solid, setWalk, obstacles };
}
