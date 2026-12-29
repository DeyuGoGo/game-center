// 餐點模型，同一份模型也拿來拍點餐機上的照片。
import * as THREE from 'three';
import { box, cyl, ball, lathe, group, mat, canvasTexture } from './kit.js';
import { slam, INK, CORAL, CREAM } from './textures.js';
import { seeThrough } from './toon.js';
import { MENU } from './orders.js';

const bun = (y, top) => {
  const pts = top
    ? [[0, 0], [0.44, 0], [0.485, 0.035], [0.497, 0.09], [0.48, 0.155], [0.43, 0.22], [0.35, 0.275], [0.25, 0.315], [0.13, 0.337], [0, 0.343]]
    : [[0, 0], [0.44, 0], [0.49, 0.06], [0.47, 0.15], [0, 0.15]];
  const m = lathe(pts, mat('#cf8a42', { roughness: 0.42 }), 40);
  m.position.y = y;
  return m;
};
const lettuce = (y) => {
  const geo = new THREE.TorusGeometry(0.45, 0.075, 8, 48);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) + Math.sin(Math.atan2(p.getY(i), p.getX(i)) * 11) * 0.045);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat('#7fb243'));
  m.rotation.x = Math.PI / 2;
  m.position.y = y;
  return m;
};
const seeds = () => Array.from({ length: 16 }, (_, i) => {
  const a = i * 2.4; const r = 0.07 + 0.075 * Math.sqrt(i);
  return ball(0.024, [Math.cos(a) * r, 0.845 - r * r * 0.75, Math.sin(a) * r], '#f6e2b0', [1, 0.6, 1.5]);
});
const cheese = (y) => { const c = box([0.78, 0.035, 0.78], [0, y, 0], '#f2b53a', 0.01); c.rotation.y = 0.75; return c; };

const burgers = {
  chicken: () => group(bun(0, false), lettuce(0.2),
    ball(0.5, [0, 0.35, 0], mat('#b8651f', { roughness: 1, flatShading: true }), [1.03, 0.27, 0.98]), bun(0.5, true), ...seeds()),
  peanut: () => group(bun(0, false), cyl(0.5, 0.5, 0.14, [0, 0.24, 0], '#5b3220', 28),
    cyl(0.48, 0.52, 0.06, [0, 0.34, 0], '#c98f4c', 28), lettuce(0.42), bun(0.5, true)),
  mushroom: () => group(bun(0, false), cyl(0.48, 0.48, 0.1, [0, 0.2, 0], '#6d4028', 28), cheese(0.27),
    ...Array.from({ length: 7 }, (_, i) => ball(0.13, [Math.cos(i * 0.9) * 0.37, 0.36, Math.sin(i * 0.9) * 0.37], '#d8bd96', [1, 0.6, 1])), bun(0.45, true)),
};

const tub = (color) => cyl(0.44, 0.33, 0.42, [0, 0.21, 0], color, 28);
const sides = {
  sweetfries: () => group(box([0.62, 0.55, 0.3], [0, 0.28, 0], '#ff6a3d', 0.04), box([0.63, 0.12, 0.31], [0, 0.2, 0], '#23252d', 0.01),
    ...Array.from({ length: 18 }, (_, i) => {
      const f = box([0.075, 0.5, 0.075], [-0.25 + (i % 6) * 0.1, 0.62 + ((i * 7) % 5) * 0.045, -0.08 + Math.floor(i / 6) * 0.08], '#e07a2b', 0.012);
      f.rotation.z = (((i * 5) % 7) - 3) * 0.045;
      return f;
    })),
  rings: () => group(tub('#23252d'), ...Array.from({ length: 6 }, (_, i) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.062, 10, 24), mat('#d9993f', { roughness: 1 }));
    t.position.set(Math.cos(i * 1.2) * 0.2, 0.47 + i * 0.045, Math.sin(i * 1.2) * 0.18);
    t.rotation.set(1.1 + i * 0.3, i * 0.6, 0);
    t.castShadow = true;
    return t;
  })),
  popcorn: () => group(tub('#ff6a3d'), ...Array.from({ length: 19 }, (_, i) => {
    const r = 0.085 * Math.sqrt(i % 12);
    return ball(0.115, [Math.cos(i * 2.4) * r, i < 12 ? 0.46 : 0.6, Math.sin(i * 2.4) * r], mat('#cd8431', { roughness: 1, flatShading: true }));
  })),
};

const cup = (liquid) => () => group(
  cyl(0.33, 0.24, 0.85, [0, 0.43, 0], mat(liquid, { roughness: 0.25 }), 28),
  cyl(0.332, 0.29, 0.34, [0, 0.46, 0], '#f3f1e7', 28), box([0.2, 0.2, 0.05], [0, 0.46, 0.3], '#ff6a3d', 0.02),
  cyl(0.36, 0.36, 0.06, [0, 0.88, 0], '#e7f0ec', 28), cyl(0.03, 0.03, 0.5, [0.08, 1.1, 0], '#d9ff3f', 10));

const desserts = {
  taropie: () => group(box([0.98, 0.24, 0.46], [0, 0.2, 0], '#d39a52', 0.1),
    ...[-0.27, 0, 0.27].map((x) => { const s = box([0.05, 0.03, 0.32], [x, 0.32, 0], '#8b63a5', 0.012); s.rotation.y = 0.5; return s; }),
    ball(0.17, [0.48, 0.2, 0], '#9a72b5', [0.4, 0.55, 1.1])),
  softserve: () => group(cyl(0.24, 0.1, 0.52, [0, 0.27, 0], '#d8a45c', 18),
    ...[[0.3, 0.57], [0.25, 0.7], [0.19, 0.82], [0.12, 0.93]].map(([r, y], i) => ball(r, [Math.sin(i * 2) * 0.03, y, 0], '#fbf6ea', [1, 0.42, 1])),
    ball(0.06, [0.02, 1.02, 0], '#fbf6ea', [1, 1.5, 1])),
};

const MODELS = {
  ...burgers, ...sides, ...desserts,
  melon: cup('#c9a03c'), tea: cup('#7d3a1b'), milktea: cup('#c99a72'),
};
export const makeFood = (id) => MODELS[id]();
// 端在嘴邊的餐點，跟著頭動。
export const hold = (p, id) => { const m = makeFood(id); m.position.set(0, -0.035, 0.175); m.scale.setScalar(0.17); m.traverse((o) => { if (o.isMesh) o.material = seeThrough(o.material); }); p.userData.bones.head.add(m); return m; };

// 紙袋：上面捏扁往前折兩折，側面有往內凹的摺痕，折口釘著明細。
const KRAFT = '#d6a468';
const bagPrint = () => canvasTexture(380, 300, (c, w, h) => {
  c.fillStyle = KRAFT; c.fillRect(0, 0, w, h); c.fillStyle = CORAL; c.beginPath(); c.moveTo(0, h * 0.66); c.lineTo(w, h * 0.4); c.lineTo(w, h * 0.74); c.lineTo(0, h); c.fill(); slam(c, '嗝！', w / 2, h * 0.47, 138, { fill: CREAM, edge: INK, width: 16 });
  c.strokeStyle = 'rgba(96,56,24,.4)'; c.lineWidth = 3; [[14, 60, 90, 20], [300, 16, 366, 70], [30, 250, 100, 284]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); });
}).texture;
const bagSide = () => canvasTexture(270, 460, (c, w, h) => {
  c.fillStyle = KRAFT; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,228,180,.3)'; c.fillRect(0, 0, w / 2, h); c.fillStyle = 'rgba(110,62,28,.2)'; c.fillRect(w / 2, 0, w / 2, h);
  c.fillStyle = 'rgba(110,62,28,.18)'; c.beginPath(); c.moveTo(w / 2, h * 0.7); c.lineTo(w, h); c.lineTo(0, h); c.fill();
  c.strokeStyle = 'rgba(86,46,18,.75)'; c.lineWidth = 5; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h * 0.7); c.lineTo(0, h); c.moveTo(w / 2, h * 0.7); c.lineTo(w, h); c.stroke();
}).texture;
const receipt = () => canvasTexture(120, 170, (c, w, h) => { c.fillStyle = '#fbf8ef'; c.fillRect(0, 0, w, h); c.fillStyle = INK; c.fillRect(14, 16, 60, 14); [48, 66, 84, 102].forEach((y, i) => { c.fillRect(14, y, 54 + (i % 2) * 14, 6); c.fillRect(88, y, 18, 6); }); c.fillStyle = CORAL; c.fillRect(14, 126, 92, 22); }).texture;
const [LOW, TOP, DEEP] = [0.3, 0.45, 0.135];
const PROFILE = [[-DEEP, 0], [DEEP, 0], [DEEP, LOW], [0.024, TOP], [-0.024, TOP], [-DEEP, LOW]];
let sheets = null;
export function makeBag() {
  sheets ??= Object.fromEntries(Object.entries({ print: bagPrint, side: bagSide, slip: receipt }).map(([k, draw]) => [k, new THREE.MeshStandardMaterial({ map: draw(), roughness: 0.95 })]));
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(PROFILE.map(([z, y]) => new THREE.Vector2(z, y))), { depth: 0.4, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.2, 0, 0), mat(KRAFT, { roughness: 0.95 }));
  const gusset = (k) => { const g = new THREE.ShapeGeometry(new THREE.Shape(PROFILE.map(([z, y]) => new THREE.Vector2(z, y)))); const { position: p, uv } = g.attributes; for (let i = 0; i < p.count; i += 1) uv.setXY(i, p.getX(i) / (DEEP * 2) + 0.5, p.getY(i) / 0.46); const m = new THREE.Mesh(g, sheets.side); m.rotation.y = (k * Math.PI) / 2; m.position.x = k * 0.2015; return m; };
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), sheets.print); front.position.set(0, 0.15, DEEP + 0.0015);
  const slip = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.142), sheets.slip); slip.position.set(0.085, 0.4, 0.078); slip.rotation.set(-0.64, 0, -0.06, 'YXZ');
  return group(body, gusset(1), gusset(-1), front, slip, box([0.406, 0.07, 0.05], [0, 0.48, 0.006], '#c08f52', 0.01), box([0.408, 0.046, 0.02], [0, 0.462, 0.036], '#cf9c5f', 0.006), box([0.03, 0.006, 0.006], [0.085, 0.468, 0.048], '#c9ced8', 0));
}

// 先把照片剪成貼紙：外圈白邊，再外圈一道墨線。
function stickerCut(source) {
  const [w, h] = [source.width, source.height];
  const layer = (color) => { const k = Object.assign(document.createElement('canvas'), { width: w, height: h }); const c = k.getContext('2d'); c.drawImage(source, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, w, h); return k; };
  const out = Object.assign(document.createElement('canvas'), { width: w, height: h }); const c = out.getContext('2d');
  [[layer(INK), 13], [layer('#ffffff'), 9]].forEach(([shape, r]) => { for (let i = 0; i < 28; i += 1) { const a = (i / 28) * Math.PI * 2; c.drawImage(shape, Math.cos(a) * r, Math.sin(a) * r); } });
  c.drawImage(source, 0, 0);
  return out;
}
export function photographMenu() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(440, 360, false);
  const camera = new THREE.PerspectiveCamera(25.5, 220 / 180, 0.1, 20);
  camera.position.set(1.3, 1.75, 3);
  camera.lookAt(0, 0.52, 0);
  const canvases = Object.fromEntries(MENU.map(({ id }) => {
    const scene = new THREE.Scene();
    const key = new THREE.DirectionalLight('#fff3e0', 2.5); key.position.set(-1.4, 4, 3.4);
    const back = new THREE.DirectionalLight('#8fd4ff', 0.9); back.position.set(3, 1.5, -2);
    scene.add(key, back, new THREE.HemisphereLight('#fff4ea', '#c08a9a', 1.35), makeFood(id));
    renderer.render(scene, camera);
    return [id, stickerCut(renderer.domElement)];
  }));
  renderer.dispose();
  renderer.forceContextLoss();
  return { canvases, urls: Object.fromEntries(Object.entries(canvases).map(([id, c]) => [id, c.toDataURL()])) };
}
