// 3D 場景：地表（程序繪製）、河道、樹林、光照、晝夜、戰爭迷霧、鏡頭、後製泛光。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as D from '../data.js';
import * as M from '../sim/map.js';

export const S = 0.01;
const SIZE = D.MAP_HALF * 2 * S;
const EDGE = 9; // 地圖外圍延伸（三維單位），種樹當背景
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- 戰爭迷霧：共用貼圖，所有材質乘上這個亮度 ----
const fogData = new Uint8Array(D.GRID * D.GRID).fill(40);
const fogTexture = new THREE.DataTexture(fogData, D.GRID, D.GRID, THREE.RedFormat, THREE.UnsignedByteType);
fogTexture.magFilter = THREE.LinearFilter;
fogTexture.minFilter = THREE.LinearFilter;
fogTexture.needsUpdate = true;
export const fogUniforms = { uFogTex: { value: fogTexture }, uFogSize: { value: SIZE } };
// 樹木在玩家武將附近（鏡頭與武將之間）改成網點半透明，避免擋住單位。
export const seeThrough = { uSee: { value: new THREE.Vector4(0, 0, 0, 0) } };

function withSeeThrough(material) {
  const base = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    base(shader);
    Object.assign(shader.uniforms, seeThrough);
    shader.vertexShader = shader.vertexShader
      .replace('varying vec2 vFogUv;', 'varying vec2 vFogUv;\nvarying vec3 vSeeWp;')
      .replace('vFogUv = vec2(', 'vSeeWp = fogWp.xyz;\n        vFogUv = vec2(');
    shader.fragmentShader = shader.fragmentShader
      .replace('uniform sampler2D uFogTex;', 'uniform sampler2D uFogTex;\nvarying vec3 vSeeWp;\nuniform vec4 uSee;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        for (int k = 0; k < 1; k++) {
          if (uSee.w <= 0.0) break;
          vec2 dd = vSeeWp.xz - vec2(uSee.x, uSee.y + 0.9);
          float e = length(vec2(dd.x, dd.y * 0.75));
          if (e < uSee.w && vSeeWp.y > 0.35 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;
        }`);
  };
  material.customProgramCacheKey = () => 'tree-see-through';
  return material;
}

export function withFog(material) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, fogUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFogUv;\nuniform float uFogSize;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 fogWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fogWp = instanceMatrix * fogWp;
        #endif
        fogWp = modelMatrix * fogWp;
        vFogUv = vec2(fogWp.x / uFogSize + 0.5, 0.5 - fogWp.z / uFogSize);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFogUv;\nuniform sampler2D uFogTex;')
      .replace('#include <dithering_fragment>', 'gl_FragColor.rgb *= texture2D(uFogTex, vFogUv).r;\n#include <dithering_fragment>');
  };
  return material;
}

const fogCurrent = new Float32Array(D.GRID * D.GRID).fill(40);
function updateFog(g, team, dt) {
  const vis = g.visible[team], exp = g.explored[team], k = Math.min(1, dt * 8);
  for (let i = 0; i < fogCurrent.length; i++) {
    const target = vis[i] ? 255 : exp[i] ? 125 : 42;
    fogCurrent[i] += (target - fogCurrent[i]) * k;
    fogData[i] = fogCurrent[i];
  }
  fogTexture.needsUpdate = true;
}

// ---- 地形高度 ----
const noiseGrid = new Float32Array(256 * 256).map((_, i) => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
});
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const at = (a, b) => noiseGrid[((b & 255) << 8) | (a & 255)];
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
}
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;

function openDistanceAt(gx, gy) {
  const fx = (gx + D.MAP_HALF) / D.CELL - 0.5, fy = (gy + D.MAP_HALF) / D.CELL - 0.5;
  const ix = Math.max(0, Math.min(D.GRID - 2, Math.floor(fx))), iy = Math.max(0, Math.min(D.GRID - 2, Math.floor(fy)));
  const tx = Math.min(1, Math.max(0, fx - ix)), ty = Math.min(1, Math.max(0, fy - iy));
  const at = (x, y) => Math.max(0, M.openDistance[y * D.GRID + x]);
  return (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
}

export function heightAt(gx, gy) {
  const od = openDistanceAt(gx, gy);
  let h = smooth(0.4, 3.2, od) * 0.5 + smooth(2, 8, od) * fbm(gx * 0.002, gy * 0.002) * 0.9;
  const edge = Math.max(Math.abs(gx), Math.abs(gy));
  h += smooth(D.MAP_HALF - 150, D.MAP_HALF + 700, edge) * 1.4;
  const r = M.riverInfo(gx, gy);
  if (r.d < M.RIVER.half + 60) h -= (1 - smooth(M.RIVER.half * 0.3, M.RIVER.half + 60, r.d)) * 0.42;
  return h;
}

// ---- 地表貼圖（程序繪製） ----
const mix = (a, b, t) => a + (b - a) * t;
function groundColor(gx, gy) {
  const n = fbm(gx * 0.004, gy * 0.004), n2 = noise(gx * 0.03, gy * 0.03), fine = noise(gx * 0.12, gy * 0.12);
  let r = mix(70, 98, n), g = mix(108, 140, n), b = mix(42, 56, n);
  const lane = M.distToLane(gx, gy) - M.LANE_HALF + (n2 - 0.5) * 70;
  const path = M.distToPaths(gx, gy) - M.PATH_HALF + (n2 - 0.5) * 60;
  const clear = M.distToClearing(gx, gy) + (n2 - 0.5) * 70;
  const plaza = M.distToPlaza(gx, gy);
  const open = Math.min(lane - 40, path - 30, clear - 20, plaza - 50);
  const forest = smooth(-20, 90, open);
  r = mix(r, mix(40, 58, n2), forest); g = mix(g, mix(62, 80, n2), forest); b = mix(b, mix(30, 38, n2), forest);
  const dirt = Math.max(1 - smooth(-50, 10, lane), (1 - smooth(-40, 10, path)) * 0.85, (1 - smooth(-260, -150, clear)) * 0.35 * (n2 > 0.55 ? 1 : 0));
  if (dirt > 0) {
    const dn = noise(gx * 0.02, gy * 0.02);
    r = mix(r, mix(118, 154, dn), dirt); g = mix(g, mix(90, 118, dn), dirt); b = mix(b, mix(58, 78, dn), dirt);
    const rut = Math.abs(M.distToLane(gx, gy) - 95);
    if (lane < -60 && rut < 16) { const k = (1 - rut / 16) * 0.22; r *= 1 - k; g *= 1 - k; b *= 1 - k; }
  }
  if (plaza < 0) {
    const ts = 110, tx = Math.floor(gx / ts), ty = Math.floor(gy / ts);
    const tint = noise(tx * 7.3, ty * 3.1) * 26 - 13;
    const mx = Math.abs(gx / ts - Math.round(gx / ts)), my = Math.abs(gy / ts - Math.round(gy / ts));
    const mortar = Math.min(mx, my) < 0.05;
    const k = smooth(-90, -10, plaza);
    const sr = mortar ? 82 : 136 + tint, sg = mortar ? 78 : 130 + tint, sb = mortar ? 70 : 116 + tint;
    r = mix(sr, r, k); g = mix(sg, g, k); b = mix(sb, b, k);
  }
  const river = M.riverInfo(gx, gy);
  if (river.d < M.RIVER.half + 70) {
    const k = 1 - smooth(M.RIVER.half - 40, M.RIVER.half + 70, river.d);
    r = mix(r, 150, k * 0.7); g = mix(g, 138, k * 0.7); b = mix(b, 100, k * 0.7);
  }
  const speck = (fine - 0.5) * 22;
  return [r + speck, g + speck, b + speck * 0.6];
}

function paintGround(trees) {
  const N = 1536, canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(N, N), data = img.data;
  for (let py = 0; py < N; py++) {
    const gy = D.MAP_HALF - ((py + 0.5) / N) * D.MAP_HALF * 2;
    for (let px = 0; px < N; px++) {
      const gx = -D.MAP_HALF + ((px + 0.5) / N) * D.MAP_HALF * 2;
      const [r, g, b] = groundColor(gx, gy), i = (py * N + px) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const toPx = (gx, gy) => [((gx + D.MAP_HALF) / (D.MAP_HALF * 2)) * N, ((D.MAP_HALF - gy) / (D.MAP_HALF * 2)) * N];
  // 樹影（光從西北來）
  for (const t of trees) {
    const [x, y] = toPx(t.gx + 40 * t.s, t.gy - 30 * t.s), r = 22 * t.s;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(10,20,8,0.45)');
    grad.addColorStop(1, 'rgba(10,20,8,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 小花與碎石
  const rng = seeded(7);
  for (let i = 0; i < 9000; i++) {
    const gx = (rng() * 2 - 1) * D.MAP_HALF, gy = (rng() * 2 - 1) * D.MAP_HALF;
    if (!M.isOpen(gx, gy) || M.distToPlaza(gx, gy) < 0 || M.isWater(gx, gy)) continue;
    const [x, y] = toPx(gx, gy), onLane = M.distToLane(gx, gy) < M.LANE_HALF - 40;
    ctx.fillStyle = onLane ? `rgba(${90 + rng() * 60},${80 + rng() * 50},${60 + rng() * 40},0.9)` : ['#e8d870', '#f2f0e6', '#c9a3e0', '#e88f7a'][Math.floor(rng() * 4)];
    ctx.fillRect(x, y, onLane ? 2 : 1.5, onLane ? 2 : 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function seeded(seed) {
  let s = seed;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// ---- 樹木 ----
function placeTrees() {
  const rng = seeded(42), trees = [];
  for (let i = 0; i < D.GRID * D.GRID; i++) {
    if (M.walk[i] || M.water[i]) continue;
    const od = M.openDistance[i], c = M.cellCenter(i);
    const count = od <= 4 ? 1 + (rng() < 0.35 ? 1 : 0) : rng() < 0.7 ? 1 : 0;
    for (let k = 0; k < count; k++) {
      const gx = c.x + (rng() - 0.5) * D.CELL * 1.1, gy = c.y + (rng() - 0.5) * D.CELL * 1.1;
      if (M.isWalkablePoint(gx, gy) || M.isWater(gx, gy)) continue;
      trees.push({ gx, gy, s: 0.85 + rng() * 0.55, rot: rng() * Math.PI * 2, kind: rng() < 0.62 ? 0 : 1, tint: rng() });
    }
  }
  // 地圖外圍：只當背景的樹林
  const outer = D.MAP_HALF + EDGE * 100 - 100;
  for (let gy = -outer; gy <= outer; gy += 80) for (let gx = -outer; gx <= outer; gx += 80) {
    if (Math.max(Math.abs(gx), Math.abs(gy)) < D.MAP_HALF || rng() > 0.6) continue;
    trees.push({ gx: gx + (rng() - 0.5) * 70, gy: gy + (rng() - 0.5) * 70, s: 0.9 + rng() * 0.5, rot: rng() * Math.PI * 2, kind: rng() < 0.7 ? 0 : 1, tint: rng() });
  }
  return trees;
}

function coloredGeometry(geo, color) {
  const g = geo.toNonIndexed();
  const c = new THREE.Color(color), arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function treeGeometries() {
  const trunk = (h, r) => coloredGeometry(new THREE.CylinderGeometry(r * 0.7, r, h, 5).translate(0, h / 2, 0), '#5b3f28');
  const pine = mergeGeometries([
    trunk(0.8, 0.13),
    coloredGeometry(new THREE.ConeGeometry(1.0, 1.3, 7).translate(0, 1.15, 0), '#2f5a2c'),
    coloredGeometry(new THREE.ConeGeometry(0.78, 1.1, 7).translate(0, 1.8, 0), '#38693a'),
    coloredGeometry(new THREE.ConeGeometry(0.52, 0.95, 7).translate(0, 2.4, 0), '#437a42'),
  ]);
  const leaf = mergeGeometries([
    trunk(1.1, 0.15),
    coloredGeometry(new THREE.IcosahedronGeometry(0.95, 0).translate(0, 1.75, 0), '#4c7c34'),
    coloredGeometry(new THREE.IcosahedronGeometry(0.7, 0).translate(0.45, 2.25, 0.2), '#5a8c3b'),
    coloredGeometry(new THREE.IcosahedronGeometry(0.62, 0).translate(-0.4, 2.15, -0.25), '#44702f'),
  ]);
  return [pine, leaf];
}

function buildForest(scene, trees) {
  const geos = treeGeometries();
  const material = withSeeThrough(withFog(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 })));
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  geos.forEach((geo, kind) => {
    const list = trees.filter(t => t.kind === kind);
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach((t, i) => {
      dummy.position.set(t.gx * S, heightAt(t.gx, t.gy) - 0.05, -t.gy * S);
      dummy.rotation.set((t.tint - 0.5) * 0.12, t.rot, (t.tint - 0.5) * 0.1);
      const k = t.s * (kind ? 0.8 : 0.85);
      dummy.scale.set(k, k * 0.72, k);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.setHSL(0.27 + (t.tint - 0.5) * 0.08, 0.35 + t.tint * 0.2, 0.8 + t.tint * 0.35);
      mesh.setColorAt(i, color);
    });
    mesh.receiveShadow = true;
    scene.add(mesh);
  });
}

function buildRocks(scene) {
  const rng = seeded(99), geo = new THREE.DodecahedronGeometry(1, 0);
  const material = withFog(new THREE.MeshStandardMaterial({ color: '#8a8578', flatShading: true, roughness: 1 }));
  const spots = [];
  for (let i = 0; i < 1400 && spots.length < 260; i++) {
    const gx = (rng() * 2 - 1) * (D.MAP_HALF - 200), gy = (rng() * 2 - 1) * (D.MAP_HALF - 200);
    const od = openDistanceAt(gx, gy);
    if (od < 0.6 || od > 2.5 || M.isWater(gx, gy)) continue;
    spots.push({ gx, gy, s: 0.18 + rng() * 0.35, r: rng() * 6 });
  }
  const mesh = new THREE.InstancedMesh(geo, material, spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach((p, i) => {
    dummy.position.set(p.gx * S, heightAt(p.gx, p.gy), -p.gy * S);
    dummy.rotation.set(p.r, p.r * 2, p.r * 3);
    dummy.scale.set(p.s * 1.3, p.s * 0.8, p.s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function buildTerrain(scene, trees) {
  const seg = 240, geo = new THREE.PlaneGeometry(SIZE + EDGE * 2, SIZE + EDGE * 2, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i) / S, -pos.getZ(i) / S));
  geo.computeVertexNormals();
  const map = paintGround(trees);
  const material = withFog(new THREE.MeshStandardMaterial({ map, roughness: 0.96, metalness: 0 }));
  map.repeat.set((SIZE + EDGE * 2) / SIZE, (SIZE + EDGE * 2) / SIZE);
  map.offset.set(-EDGE / SIZE, -EDGE / SIZE);
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// ---- 河水 ----
function buildWater(scene) {
  const len = Math.hypot(M.RIVER.b.x - M.RIVER.a.x, M.RIVER.b.y - M.RIVER.a.y) * S + 6;
  const geo = new THREE.PlaneGeometry(len, (M.RIVER.half * 2 + 120) * S, 120, 6);
  geo.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 }, uNight: { value: 0 }, ...fogUniforms },
    vertexShader: `
      varying vec2 vUv; varying vec2 vFogUv; uniform float uFogSize;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vFogUv = vec2(wp.x / uFogSize + 0.5, 0.5 - wp.z / uFogSize);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      varying vec2 vUv; varying vec2 vFogUv; uniform float uTime; uniform float uNight; uniform sampler2D uFogTex;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float edge = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
        vec2 p = vec2(vUv.x * 90.0 - uTime * 0.9, vUv.y * 6.0);
        float n = vnoise(p) * 0.6 + vnoise(p * 2.3 + uTime * 0.4) * 0.4;
        vec3 deep = mix(vec3(0.07, 0.25, 0.33), vec3(0.03, 0.08, 0.16), uNight);
        vec3 shallow = mix(vec3(0.22, 0.52, 0.55), vec3(0.08, 0.18, 0.28), uNight);
        vec3 col = mix(shallow, deep, edge);
        col += smoothstep(0.72, 0.9, n) * vec3(0.55, 0.7, 0.7) * (0.6 - uNight * 0.4);
        col += (1.0 - edge) * smoothstep(0.5, 0.8, n) * vec3(0.5);
        col *= texture2D(uFogTex, vFogUv).r;
        gl_FragColor = vec4(col, mix(0.55, 0.85, edge));
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.y = -Math.atan2(-(M.RIVER.b.y - M.RIVER.a.y) * S, (M.RIVER.b.x - M.RIVER.a.x) * S);
  mesh.position.set(0, -0.12, 0);
  scene.add(mesh);
  return material;
}

// ---- 光照與晝夜 ----
const DAY = { sun: new THREE.Color('#ffe7c2'), sunI: 2.1, hemiSky: new THREE.Color('#bcd8ff'), hemiGround: new THREE.Color('#4a5a2c'), hemiI: 0.85, bg: new THREE.Color('#1c2a1e') };
const NIGHT = { sun: new THREE.Color('#8fa8ff'), sunI: 0.7, hemiSky: new THREE.Color('#2a3a6a'), hemiGround: new THREE.Color('#141c1c'), hemiI: 0.45, bg: new THREE.Color('#070b14') };

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = DAY.bg.clone();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 140);

  const hemi = new THREE.HemisphereLight(DAY.hemiSky, DAY.hemiGround, DAY.hemiI);
  const sun = new THREE.DirectionalLight(DAY.sun, DAY.sunI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 60 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.02;
  scene.add(hemi, sun, sun.target);

  const trees = placeTrees();
  buildTerrain(scene, trees);
  buildForest(scene, trees);
  buildRocks(scene);
  const water = buildWater(scene);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.85, 0.5, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const rig = { x: -2200, y: -2200, dist: 21, pitch: (60 * Math.PI) / 180, shake: 0, shakeT: 0 };
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let width = 1, height = 1;

  function resize() {
    const r = canvas.getBoundingClientRect();
    width = Math.max(1, r.width);
    height = Math.max(1, r.height);
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloom.resolution.set(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function placeCamera(dt) {
    rig.x = M.clamp(rig.x, -D.MAP_HALF + 350, D.MAP_HALF - 350);
    rig.y = M.clamp(rig.y, -D.MAP_HALF + 250, D.MAP_HALF - 650);
    rig.shakeT += dt * 60;
    rig.shake = Math.max(0, rig.shake - dt * 2.2);
    const sx = Math.sin(rig.shakeT * 1.7) * rig.shake * 0.25, sz = Math.cos(rig.shakeT * 2.3) * rig.shake * 0.25;
    const tx = rig.x * S, tz = -rig.y * S;
    camera.position.set(tx + sx, Math.sin(rig.pitch) * rig.dist, tz + Math.cos(rig.pitch) * rig.dist + sz);
    camera.lookAt(tx + sx, 0, tz + sz);
    sun.position.set(tx - 9, 20, tz - 7);
    sun.target.position.set(tx, 0, tz);
  }

  let nightBlend = 0;
  function update(g, team, dt) {
    const phase = (g.time % D.DAY_LENGTH) / D.DAY_LENGTH;
    const target = phase < 0.45 ? 0 : phase < 0.5 ? (phase - 0.45) / 0.05 : phase < 0.95 ? 1 : 1 - (phase - 0.95) / 0.05;
    nightBlend += (target - nightBlend) * Math.min(1, dt * 2);
    sun.color.copy(DAY.sun).lerp(NIGHT.sun, nightBlend);
    sun.intensity = DAY.sunI + (NIGHT.sunI - DAY.sunI) * nightBlend;
    hemi.color.copy(DAY.hemiSky).lerp(NIGHT.hemiSky, nightBlend);
    hemi.groundColor.copy(DAY.hemiGround).lerp(NIGHT.hemiGround, nightBlend);
    hemi.intensity = DAY.hemiI + (NIGHT.hemiI - DAY.hemiI) * nightBlend;
    scene.background.copy(DAY.bg).lerp(NIGHT.bg, nightBlend);
    water.uniforms.uTime.value = g.time;
    water.uniforms.uNight.value = nightBlend;
    updateFog(g, team, dt);
    placeCamera(dt);
  }

  function screenToGround(mx, my) {
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((mx - r.left) / r.width) * 2 - 1, -((my - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(ground, hit)) return null;
    return { x: hit.x / S, y: -hit.z / S };
  }

  const tmp = new THREE.Vector3();
  function project(gx, gy, z = 0) {
    tmp.set(gx * S, z, -gy * S).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * width, y: (-tmp.y * 0.5 + 0.5) * height, behind: tmp.z > 1 };
  }

  function render() { composer.render(); }

  // 視野四角（小地圖用）
  function viewCorners() {
    const r = canvas.getBoundingClientRect();
    return [[0, 0], [r.width, 0], [r.width, r.height], [0, r.height]].map(([x, y]) => screenToGround(r.left + x, r.top + y));
  }

  resize();
  return { renderer, scene, camera, rig, resize, update, render, screenToGround, project, viewCorners, get night() { return nightBlend; }, get size() { return { width, height }; } };
}
