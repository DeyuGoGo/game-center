// 積木工具：共用材質、圓角方塊、旋轉體、擠出體、貼圖與合併靜態模型。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const mats = new Map();
export function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...extra }));
  return mats.get(key);
}
const asMat = (m) => (m?.isMaterial ? m : mat(m));

export function mesh(geometry, material, [x, y, z] = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, asMat(material));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function box(size, pos, material, radius = 0.05, seg = Math.max(...size) > 0.7 ? 2 : 1) {
  const r = Math.min(radius, ...size.map((s) => s / 2.01));
  return mesh(r > 0.012 ? new RoundedBoxGeometry(...size, seg, r) : new THREE.BoxGeometry(...size), material, pos);
}
export const cyl = (top, bottom, h, pos, material, seg = 24) => mesh(new THREE.CylinderGeometry(top, bottom, h, seg), material, pos);
export const ball = (r, pos, material, scale = [1, 1, 1]) => {
  const [a, b] = r < 0.05 ? [10, 8] : r < 0.16 ? [16, 12] : [28, 20];
  const m = mesh(new THREE.SphereGeometry(r, a, b), material, pos);
  m.scale.set(...scale);
  return m;
};
// 輪廓要由下往上，法線才會朝外。
export const lathe = (pts, material, seg = 32) => {
  const up = pts[0][1] <= pts.at(-1)[1] ? pts : [...pts].reverse();
  return mesh(new THREE.LatheGeometry(up.map(([a, b]) => new THREE.Vector2(a, b)), seg), material);
};
export const group = (...children) => new THREE.Group().add(...children);
export const at = (obj, x, y, z, ry = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; return obj; };

// 側面輪廓（x, y）往 z 方向擠出，置中並帶倒角。
export function extrude(points, depth, material, { bevel = 0.06, smooth = false, pos = [0, 0, 0] } = {}) {
  const v = points.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = smooth ? new THREE.Shape(new THREE.SplineCurve([...v, v[0]]).getPoints(points.length * 6)) : new THREE.Shape(v);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 8 });
  geo.translate(0, 0, -depth / 2 + bevel);
  return mesh(geo, material, pos);
}

export function wire(points, radius, material, seg = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return mesh(new THREE.TubeGeometry(curve, seg, radius, 6), material);
}

// 純色材質改把顏色存在頂點裡，幾百種顏色合成三種粗糙度的材質。
const SOLID = [0.2, 0.5, 0.8].map((roughness) => new THREE.MeshStandardMaterial({ roughness, vertexColors: true }));
const isSolid = (m) => m.isMeshStandardMaterial && !m.map && !m.emissiveMap && !m.transparent && !m.vertexColors && m.side === THREE.FrontSide && m.emissive.getHex() === 0 && Object.keys(m.defines).length === 1;
const solidOf = (m) => SOLID[m.roughness < 0.3 ? 0 : m.roughness < 0.6 ? 1 : 2];
const tint = (geo, { r, g, b }) => { const n = geo.attributes.position.count; const c = new Float32Array(n * 3); for (let i = 0; i < n; i += 1) c.set([r, g, b], i * 3); geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.deleteAttribute('uv'); return geo; };

// 把不會動的模型依材質合併，減少繪製次數；chunk 是沿 x 切段的長度，畫面外的段落才能略過不畫。
export function bake(root, chunk = 0, dress = (m) => m) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const keep = ['position', 'normal', o.material.vertexColors ? 'color' : 'uv'];
    Object.keys(src.attributes).forEach((k) => { if (!keep.includes(k)) src.deleteAttribute(k); });
    src.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
    src.computeBoundingBox();
    const { min, max } = src.boundingBox;
    const part = !chunk ? '' : max.x - min.x > chunk * 2 ? 'wide' : Math.floor((min.x + max.x) / 2 / chunk);
    const solid = isSolid(o.material); const material = solid ? solidOf(o.material) : o.material;
    if (solid) tint(src, o.material.color);
    const key = `${material.uuid}|${o.castShadow}|${part}`;
    const b = buckets.get(key) ?? { material, cast: o.castShadow, geos: [] };
    buckets.set(key, { ...b, geos: [...b.geos, src] });
  });
  return group(...[...buckets.values()].map(({ material, cast, geos }) => {
    const m = new THREE.Mesh(mergeGeometries(geos), dress(material));
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }));
}

export function canvasTexture(w, h, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  const redraw = (...args) => { ctx.clearRect(0, 0, w, h); draw(ctx, w, h, ...args); texture.needsUpdate = true; };
  redraw();
  return { texture, redraw };
}

export const FONT = '"Lantinghei TC","PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
export function glowMaterial(texture, glow, extra = {}) {
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, emissive: '#fff', emissiveMap: texture, emissiveIntensity: glow, ...extra });
}
// 固定種子亂數，讓場景每次都長一樣。
export function seeded(seed) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

/* ---------- 以公尺為單位的貼圖座標 ---------- */
const scaleUV = (geo, scales) => {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    const [u, v] = scales[Math.floor(i / 4) % scales.length];
    uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  }
  return geo;
};
export function floorPlane(w, d, x, z, y, material) {
  const m = mesh(scaleUV(new THREE.PlaneGeometry(w, d), [[w, d]]), material, [x, y, z]);
  m.rotation.x = -Math.PI / 2;
  m.castShadow = false;
  return m;
}
export const tileBox = ([w, h, d], pos, material) =>
  mesh(scaleUV(new THREE.BoxGeometry(w, h, d), [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]), material, pos);
