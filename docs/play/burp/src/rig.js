// 骨架模型工具：零件全部合成蒙皮網格，關節彎曲時布料和皮膚才會連在一起。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { figureMaterial, inkMaterial } from './toon.js';

export const smooth = THREE.MathUtils.smoothstep;
export const mix = THREE.MathUtils.lerp;
const TAU = Math.PI * 2;

// 一圈一圈疊出來的形體。每圈 [cx, cy, cz, rx, rz]，由下往上；u=0.5 是正面。
export function loft(input, seg = 16, { power = 2, close = true } = {}) {
  const rings = input[0][1] <= input.at(-1)[1] ? input : [...input].reverse();
  const pos = []; const uv = []; const idx = [];
  const [y0, y1] = [rings[0][1], rings.at(-1)[1]];
  const bend = (v) => Math.sign(v) * Math.abs(v) ** (2 / power);
  rings.forEach(([cx, cy, cz, rx, rz = rx], i) => {
    for (let j = 0; j <= seg; j += 1) {
      const a = (j / seg - 0.5) * TAU;
      pos.push(cx + bend(Math.sin(a)) * rx, cy, cz + bend(Math.cos(a)) * rz);
      uv.push(j / seg, (cy - y0) / (y1 - y0));
      if (i < rings.length - 1 && j < seg) { const n = i * (seg + 1) + j; const m = n + seg + 1; idx.push(n, n + 1, m, m, n + 1, m + 1); }
    }
  });
  if (close) [0, rings.length - 1].forEach((i) => {
    const [cx, cy, cz] = rings[i]; const c = pos.length / 3;
    pos.push(cx, cy, cz); uv.push(0.5, i ? 1 : 0);
    for (let j = 0; j < seg; j += 1) { const n = i * (seg + 1) + j; idx.push(...(i ? [c, n, n + 1] : [c, n + 1, n])); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // 接縫兩側的法線取平均，背後才不會有一條線。
  const n = g.attributes.normal; const v = new THREE.Vector3();
  rings.forEach((_, i) => {
    const [a, b] = [i * (seg + 1), i * (seg + 1) + seg];
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
  });
  return g;
}

export function tube(points, radius, seg = 8, steps = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, steps, 1, seg);
  const p = g.attributes.position; const c = new THREE.Vector3();
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps; curve.getPointAt(t, c);
    const r = typeof radius === 'function' ? radius(t) : radius;
    for (let j = 0; j <= seg; j += 1) { const k = i * (seg + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); }
  }
  g.computeVertexNormals();
  return g;
}
export const move = (g, x, y, z) => g.translate(x, y, z);
export const ellipsoid = (rx, ry, rz, [x, y, z], w = 14, h = 10) => new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z);

const palette = new Map();
const tone = (c) => { if (c.isColor) return c; if (!palette.has(c)) palette.set(c, new THREE.Color(c)); return palette.get(c); };

// 球的極點算不出法線，補成朝外的方向。
function mendNormals(g) {
  const n = g.attributes.normal; const p = g.attributes.position; const v = new THREE.Vector3(); const mid = new THREE.Vector3();
  g.computeBoundingBox(); g.boundingBox.getCenter(mid);
  for (let i = 0; i < n.count; i += 1) if (v.fromBufferAttribute(n, i).lengthSq() < 0.04) { v.fromBufferAttribute(p, i).sub(mid).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
}

function dress(geo, color, skin, index, keepUV) {
  const g = geo;
  mendNormals(g);
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  const p = g.attributes.position; const n = p.count;
  if (color) {
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) tone(typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i), i) : color).toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const si = new Uint16Array(n * 4); const sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i += 1) {
    const pairs = typeof skin === 'function' ? skin(p.getX(i), p.getY(i), p.getZ(i), i) : [[skin, 1]];
    pairs.forEach(([name, w], k) => { si[i * 4 + k] = index[name]; sw[i * 4 + k] = w; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  Object.keys(g.attributes).forEach((k) => { if (!['position', 'normal', 'color', 'skinIndex', 'skinWeight', ...(keepUV ? ['uv'] : [])].includes(k)) g.deleteAttribute(k); });
  return g;
}

const skinPaint = figureMaterial({ vertexColors: true });
const INK = inkMaterial(1);
const HAIR_INK = inkMaterial(0.75, 'vec3( 0.6, 0.52, 0.72 )');

// joints：{ 名稱: [父關節, x, y, z] }，座標是站直時的位置。
export function createRig(joints) {
  const root = new THREE.Group();
  const names = Object.keys(joints);
  const bones = {};
  names.forEach((name) => {
    const [parent, ...at] = joints[name];
    const from = parent ? joints[parent].slice(1) : [0, 0, 0];
    const b = new THREE.Bone();
    b.position.set(...at.map((v, i) => v - from[i]));
    (parent ? bones[parent] : root).add(b);
    bones[name] = b;
  });
  const index = Object.fromEntries(names.map((n, i) => [n, i]));
  const layers = new Map();
  const add = (geo, color, skin, layer = 'body') => {
    const list = layers.get(layer) ?? [];
    layers.set(layer, [...list, dress(geo, color, skin, index, !['body', 'capLine', 'faceLine'].includes(layer))]);
  };
  // materials：貼圖層用的材質；body 與 hair 用頂點顏色。noInk 列出不描邊的層。
  const build = (materials = {}, noInk = ['face', 'cap']) => {
    root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(names.map((n) => bones[n]));
    const meshes = {};
    const attach = (geo, material, shadow) => {
      const m = new THREE.SkinnedMesh(geo, material);
      m.castShadow = shadow; m.receiveShadow = shadow;
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 1.35);
      m.bind(skeleton, new THREE.Matrix4());
      root.add(m);
      return m;
    };
    layers.forEach((geos, layer) => {
      const geo = mergeGeometries(geos);
      if (layer === 'capLine' || layer === 'faceLine') { attach(geo, layer === 'capLine' ? HAIR_INK : INK, false); return; }
      meshes[layer] = attach(geo, materials[layer] ?? skinPaint, true);
      if (!noInk.includes(layer)) attach(geo, layer === 'hair' ? HAIR_INK : INK, false);
    });
    return meshes;
  };
  return { root, bones, add, build };
}
