// 南側公園：野餐桌與家人、樹、塗鴉牆、高架鐵道與會經過的電車。
import * as THREE from 'three';
import { box, cyl, ball, lathe, group, mat, mesh, wire, bake, floorPlane, tileBox, canvasTexture, at } from './kit.js';
import * as tex from './textures.js';
import * as prop from './props.js';
import { makePerson, sit } from './figure.js';
import { hold } from './food.js';
import { buildNature } from './nature.js';

export const TABLE = { x: 4, z: 14.6 };
const { INK, LIME, CORAL, CREAM, CYAN, PINK, AMBER } = tex;
const { IRON, DARK, STEEL, lit } = prop;
const WALL_Z = 22.9;

function ground() {
  const line = mat('#d8cfc0', { roughness: 0.9 });
  return [
    floorPlane(92, 28, 0, 24.6, -0.004, tex.lawn(1 / 7, 1 / 7)), floorPlane(20.6, 12.3, 0.4, 16.75, 0.006, tex.slabs(1 / 4.4, 1 / 4.4, [16, 13, 57])),
    ...[-9.9, 10.7].map((x) => box([0.2, 0.14, 12.3], [x, 0.03, 16.75], '#a7a2a0', 0.03)), box([92, 0.14, 0.16], [0, 0.03, 10.67], '#a7a2a0', 0.03), floorPlane(20.2, 0.12, 0.4, 11.5, 0.012, line), floorPlane(0.12, 11, -3.2, 16.9, 0.012, line),
    mesh(new THREE.RingGeometry(1.75, 1.87, 48), line, [-6.2, 0.013, 16.4]),
  ].map((m, i, all) => { if (i === all.length - 1) m.rotation.x = -Math.PI / 2; return m; });
}

/* ---------- 野餐桌 ---------- */
function picnic() {
  const { x, z } = TABLE; const plank = tex.wood('#c07a48', '#6b3820', 0.5, 0.5);
  const { texture } = canvasTexture(256, 256, (c) => { c.fillStyle = CREAM; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(255,106,61,.75)'; for (let i = 0; i < 4; i += 2) { c.fillRect(i * 64, 0, 64, 256); c.fillRect(0, i * 64, 256, 64); } });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(1.1, 1.1);
  const cloth = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 });
  const legs = [-1.35, 1.35].flatMap((d) => [-1, 1].map((s) => { const l = tileBox([0.12, 0.8, 0.15], [x + d, 0.335, z + s * 0.37], plank); l.rotation.x = -s * 0.42; return l; }));
  const radio = at(group(box([0.62, 0.32, 0.18], [0, 0.16, 0], '#30333f', 0.03), ...[-0.18, 0.18].map((d) => { const s = cyl(0.105, 0.105, 0.02, [d, 0.15, 0.095], '#8a8e9b', 20); s.rotation.x = Math.PI / 2; return s; }), box([0.12, 0.08, 0.02], [0, 0.2, 0.095], prop.tube(CYAN), 0.005), wire([[-0.26, 0.31, 0], [-0.22, 0.42, 0], [0.22, 0.42, 0], [0.26, 0.31, 0]], 0.014, STEEL, 12)), x + 2.62, 0.0, z - 0.8, -0.5);
  const cooler = at(group(box([0.72, 0.4, 0.44], [0, 0.22, 0], CORAL, 0.05), box([0.76, 0.12, 0.48], [0, 0.46, 0], CREAM, 0.04), box([0.2, 0.05, 0.02], [0, 0.4, 0.24], DARK, 0.01)), x + 2.75, 0, z + 0.35, -0.35);
  return [
    ...[-0.5, -0.25, 0, 0.25, 0.5].map((d) => tileBox([3.8, 0.075, 0.235], [x, 0.72, z + d], plank)), ...legs, tileBox([2.0, 0.02, 1.3], [x, 0.77, z], cloth), ...[-1, 1].map((s) => tileBox([2.0, 0.2, 0.014], [x, 0.67, z + s * 0.655], cloth)),
    ...[-1.05, 1.05].flatMap((d) => [tileBox([3.7, 0.075, 0.4], [x, 0.4, z + d], plank), ...[-1.35, 1.35].map((e) => tileBox([0.11, 0.38, 0.3], [x + e, 0.19, z + d], plank))]),
    ...[-1.35, -0.45, 0.45, 1.35].map((d) => cyl(0.17, 0.12, 0.025, [x + d, 0.795, z - 0.28], CREAM, 24)), at(lathe([[0, 0], [0.12, 0], [0.13, 0.22], [0.07, 0.31], [0.075, 0.36], [0, 0.36]], CYAN, 20), x + 1.62, 0.765, z + 0.2), radio, cooler,
  ];
}
const FAMILY = [
  { sex: 'f', hair: '#cfc8cc', style: 'bun', height: 1.5, skin: '#f0cbb2', top: { kind: 'shirt', color: '#8a5a93', trim: '#e8dfe8' }, bottom: { kind: 'skirt', color: '#4c4258' }, extras: ['glasses', ['scarf', AMBER]], shoe: '#5a4a5e' },
  { sex: 'm', hair: '#25262e', style: 'spiky', height: 1.76, top: { kind: 'jacket', color: '#3b6f94', trim: LIME }, bottom: { kind: 'pants', color: '#3a3d49', fat: 1.1 }, extras: ['shades'], shoe: CREAM },
  { sex: 'm', hair: '#7a4a2c', style: 'short', height: 1.3, head: 1.22, top: { kind: 'tee', color: AMBER, trim: INK }, bottom: { kind: 'shorts', color: '#2f7f8c' }, hat: ['cap', '#e0432f', CREAM], shoe: CORAL },
  { sex: 'f', hair: '#a5432f', style: 'bob', height: 1.64, top: { kind: 'hoodie', color: '#e5678d', trim: CREAM }, bottom: { kind: 'pants', color: '#4a4f66' }, hat: ['headphones', INK, LIME], shoe: LIME },
];

function festoon(root) {
  const bulb = lit(new THREE.MeshStandardMaterial({ color: '#fff0cf', emissive: '#ffc66e', emissiveIntensity: 0, roughness: 0.3 }), 0.12, 2.7);
  const span = (a, b) => { const pts = Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [a[0] + (b[0] - a[0]) * t, a[1] - Math.sin(t * Math.PI) * 0.45, a[2] + (b[2] - a[2]) * t]; }); return [wire(pts, 0.012, INK, 40), ...pts.slice(1, -1).map(([x, y, z]) => ball(0.058, [x, y - 0.08, z], bulb, [1, 1.25, 1]))]; };
  // 三根柱子圍住野餐桌；靠馬路那一側留空，才不會擋住等紅燈的畫面。
  const posts = [[-3.4, 16.4], [7.3, 12.5], [7.0, 17.6]];
  const lights = bake(group(...posts.flatMap(([x, z], i) => { const [u, v] = posts[(i + 1) % 3]; return span([x, 3.4, z], [u, 3.4, v]); })));
  lights.children.forEach((m) => { m.castShadow = false; });
  root.add(lights, bake(group(...posts.map(([x, z]) => cyl(0.045, 0.06, 3.5, [x, 1.7, z], '#8a5a3c', 10)))));
}

/* ---------- 塗鴉牆與高架鐵道 ---------- */
function backdrop() {
  const paint = tex.mural(); const fence = tex.decal(256, 256, (c) => { c.strokeStyle = '#a9adb8'; c.lineWidth = 7; for (let i = -4; i < 8; i += 1) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64 + 256, 256); c.moveTo(i * 64 + 256, 0); c.lineTo(i * 64, 256); c.stroke(); } }, { side: THREE.DoubleSide, transparent: false, alphaTest: 0.4 });
  fence.map.wrapS = fence.map.wrapT = THREE.RepeatWrapping; fence.map.repeat.set(1.6, 1.6);
  const wall = [-13.4, 13.4].flatMap((x) => { const m = mesh(new THREE.PlaneGeometry(26.8, 4.2), paint, [x, 2.1, WALL_Z - 0.21]); m.rotation.y = Math.PI; return [m, box([26.8, 4.2, 0.4], [x, 2.1, WALL_Z], '#77747f', 0)]; });
  const mesh2 = tileBox([53.6, 1.25, 0.02], [0, 5.0, WALL_Z], fence); mesh2.castShadow = false;
  const rail = [...Array.from({ length: 15 }, (_, i) => cyl(0.035, 0.035, 1.35, [-26.6 + i * 3.8, 4.95, WALL_Z], STEEL, 8)), ...[4.38, 5.6].map((y) => box([53.6, 0.05, 0.05], [0, y, WALL_Z], STEEL, 0)), box([53.8, 0.14, 0.56], [0, 4.24, WALL_Z], '#8b8790', 0.02)];
  const deck = [box([120, 0.9, 5.2], [0, 7.0, 28.4], mat('#85828d', { roughness: 0.95 }), 0.02), box([120, 0.75, 0.22], [0, 7.7, 25.9], '#9a969c', 0.02), box([120, 0.16, 0.24], [0, 7.86, 25.88], CORAL, 0), box([120, 0.5, 0.6], [0, 6.35, 26.6], '#6f6c79', 0), box([120, 0.5, 0.6], [0, 6.35, 30.2], '#6f6c79', 0),
    ...Array.from({ length: 11 }, (_, i) => group(box([1.3, 6.4, 1.3], [-50 + i * 10, 3.2, 28.4], '#7c7985', 0.06), box([2.4, 0.7, 4.4], [-50 + i * 10, 6.2, 28.4], '#7c7985', 0.06))), ...Array.from({ length: 13 }, (_, i) => group(box([0.12, 3.6, 0.12], [-54 + i * 9, 9.6, 30.6], IRON, 0), box([0.1, 0.1, 3.4], [-54 + i * 9, 11.2, 29.0], IRON, 0))), wire([[-60, 11.0, 28.2], [0, 10.95, 28.2], [60, 11.0, 28.2]], 0.02, DARK, 20)];
  return [...wall, mesh2, ...rail, ...deck];
}
function train(root) {
  const body = (c, w, h) => { c.fillStyle = '#d5d8dd'; c.fillRect(0, 0, w, h); c.fillStyle = CORAL; c.fillRect(0, h * 0.62, w, h * 0.14); c.fillStyle = INK; c.fillRect(0, h * 0.78, w, h * 0.05); for (let i = 0; i < 6; i += 1) { c.fillStyle = '#2a3446'; c.beginPath(); c.roundRect(36 + i * 164, h * 0.2, 118, h * 0.34, 12); c.fill(); if (i % 2) { c.strokeStyle = '#8d929d'; c.lineWidth = 6; c.strokeRect(20 + i * 164, h * 0.12, 150, h * 0.8); } } };
  const glow = (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffdf9e'; for (let i = 0; i < 6; i += 1) { c.beginPath(); c.roundRect(36 + i * 164, h * 0.2, 118, h * 0.34, 12); c.fill(); } };
  const side = lit(new THREE.MeshStandardMaterial({ map: canvasTexture(1024, 256, body).texture, emissive: '#fff', emissiveMap: canvasTexture(1024, 256, glow).texture, emissiveIntensity: 0, roughness: 0.5 }), 0.1, 1.5);
  const cars = Array.from({ length: 5 }, (_, i) => { const face = mesh(new THREE.PlaneGeometry(12.6, 2.9), side, [0, 1.75, -1.41]); face.rotation.y = Math.PI; return at(group(box([12.7, 3.0, 2.8], [0, 1.7, 0], '#c6c9d0', 0.18), face, box([4, 0.4, 1.6], [1.5, 3.35, 0], '#8d929d', 0.05), box([11.6, 0.4, 2.2], [0, 0.18, 0], DARK, 0)), i * 13.1, 0, 0); });
  const g = bake(group(...cars)); g.position.set(-150, 7.55, 28.2); root.add(g);
  let wait = 4;
  return (dt) => { wait -= dt; if (wait > 0) return; g.position.x += dt * 24; if (g.position.x > 95) { g.position.x = -150; wait = 14; } };
}

// 籃框、長椅、垃圾、告示，讓空地看起來有人在用。
function clutter() {
  const hoop = at(group(cyl(0.07, 0.09, 3.6, [0, 1.8, 0], IRON, 10), box([1.5, 1.0, 0.07], [0, 3.3, -0.5], CREAM, 0.02), box([0.56, 0.42, 0.02], [0, 3.15, -0.545], CORAL, 0), box([0.48, 0.34, 0.022], [0, 3.15, -0.548], CREAM, 0), box([0.08, 0.08, 0.5], [0, 3.3, -0.25], IRON, 0), (() => { const r = mesh(new THREE.TorusGeometry(0.24, 0.02, 8, 24), CORAL, [0, 2.92, -0.82]); r.rotation.x = Math.PI / 2; return r; })()), -6.2, 0, 21.6);
  const board = at(group(box([1.5, 1.05, 0.07], [0, 1.45, 0], '#4f7470', 0.02), ...prop.posters([[3, -0.36, 1.45, 0.9, 0.03], [7, 0.34, 1.42, 0.9, -0.04]], -0.042).map((m) => { m.rotation.y = Math.PI; return m; }), ...prop.posters([[1, -0.36, 1.45, 0.9, 0.03], [2, 0.34, 1.42, 0.9, -0.04]], 0.042), ...[-0.65, 0.65].map((d) => box([0.07, 1.95, 0.07], [d, 0.97, 0], IRON, 0.01)), box([1.7, 0.08, 0.3], [0, 2.02, 0], DARK, 0.01)), 9.3, 0, 11.35, -0.14);
  return [hoop, board, at(prop.bench(), -3.9, 0, 11.9, Math.PI), at(prop.bench(), -12.9, 0, 11.7, Math.PI), at(prop.bench(), 7.8, 0, 21.9, Math.PI), at(prop.vending('#e9e2d2', PINK, 12), 10.0, 0, 22.2, Math.PI), at(prop.vending('#2f6f9a', AMBER, 21), 11.2, 0, 22.2, Math.PI),
    at(prop.streetLamp(1), -10.9, 0, 11.0), at(prop.streetLamp(1), 11.6, 0, 11.0), at(prop.streetLamp(-1), -3.0, 0, 22.3), at(prop.trashBag(), 12.3, 0, 22.0), at(prop.trashBag(1.1), 12.7, 0, 22.3, 2), at(prop.carton(0.6, 0.42, 0.44), 5.9, 0, 22.2, 0.2), at(prop.carton(0.44, 0.34, 0.4), 5.95, 0.42, 22.25, 0.5), at(prop.cone(), -10.6, 0, 21.4), at(prop.cone(0), -9.8, 0, 21.8, 0.4),
    ball(0.13, [-5.0, 0.13, 18.4], mat('#e0703a', { roughness: 0.7 })), ...[['#3f8f7f', 8.1], ['#d98a2f', 8.72]].flatMap(([color, x]) => [box([0.5, 0.86, 0.5], [x, 0.55, 10.15], color, 0.05), box([0.54, 0.12, 0.54], [x, 1.0, 10.15], DARK, 0.03), box([0.28, 0.1, 0.02], [x, 0.84, 9.89], INK, 0.01), box([0.28, 0.1, 0.02], [x, 0.84, 10.41], INK, 0.01)])];
}

const GLAD = ['clap', 'bite', 'cheer', 'bang'];
export function buildPark(root) {
  const inTable = (x, z) => Math.abs(x - TABLE.x) < 2.05 && Math.abs(z - TABLE.z) < 1.35;
  const trees = [[-12.6, 14.4, 1.2, 0.27], [-17.4, 12.9, 1.3, 0.25], [-15.4, 19.4, 1.35, 0.26], [13.4, 14.0, 1.2, 0.26], [18.2, 13.0, 1.35, 0.28], [16.0, 19.2, 1.3, 0.25], [-22.4, 15.4, 1.35, 0.27], [23.0, 15.6, 1.3, 0.24]];
  const solid = [...ground(), ...picnic(), ...backdrop(), ...clutter(), ...buildNature(root, { trees, hedges: [[-16.4, 11.0, 5.2], [16.4, 11.0, 6]], allowed: (x, z) => (x < -10.1 || x > 10.9) && z < 22.4 && !inTable(x, z) })];
  festoon(root);
  const party = new THREE.Group();
  const family = FAMILY.map((look, i) => { const p = sit(makePerson({ ...look, seated: true }), i === 2 ? 0.5 : 0.44); p.position.set(TABLE.x - 1.38 + i * 0.92, 0, TABLE.z - 1.02); p.rotation.y = 0.18 - i * 0.12; party.add(p); p.userData.glad = GLAD[i]; return p; });
  // 爸爸高興起來就直接開吃。
  const bite = hold(family[1], 'chicken');
  family[1].userData.snack = bite;
  root.add(party);
  const thin = (x, z, r = 0.14) => [x - r, x + r, z - r, z + r];
  const obstacles = [[TABLE.x - 1.95, TABLE.x + 1.95, TABLE.z - 1.3, TABLE.z + 1.3], [-19.1, -13.7, 10.65, 11.35], [13.3, 19.5, 10.65, 11.35], [-4.9, -2.9, 11.5, 12.25], [-13.9, -11.9, 11.3, 12.05], [7.8, 9.05, 9.85, 10.45], [8.5, 10.1, 11.1, 11.6], [TABLE.x + 2.25, TABLE.x + 3.0, TABLE.z - 1.05, TABLE.z - 0.55], [TABLE.x + 2.35, TABLE.x + 3.15, TABLE.z + 0.05, TABLE.z + 0.65],
    ...trees.map(([x, z]) => thin(x, z, 0.2)), ...[[-10.9, 11.0], [11.6, 11.0], [-3.4, 16.4], [7.3, 12.5], [7.0, 17.6]].map(([x, z]) => thin(x, z, 0.1))];
  return { solid, family, party, obstacles, update: train(root) };
}
