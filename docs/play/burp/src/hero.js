// 兩位主角共用：外送保溫箱、手指、馬尾裙襬的更新，以及配件用的平面造型。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, FONT } from './kit.js';
import { figureMaterial } from './toon.js';
import { animatePerson } from './figure.js';
import { springChain } from './sway.js';

const SIDES = [['L', 1], ['R', -1]];
/* ---------- 配件造型 ---------- */
export const star = (r, inner = 0.45) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const d = i % 2 ? r * inner : r; return new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d); });
export const plate = (points, depth, bevel, hole) => { const s = new THREE.Shape(points); if (hole) s.holes.push(new THREE.Path(hole)); return new THREE.ExtrudeGeometry(s, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }); };
export const flat = (list, depth = 0.006, bevel = 0.003) => plate(list.map(([x, y]) => new THREE.Vector2(x, y)), depth, bevel);
// 一串彈簧骨；hit 是要不要避開頭和身體。
export const swing = (bones, names, tip, o, hit = false) => ({ run: springChain(names.map((n) => bones[n]), tip, o), hit });

// 扁背帶：從後面繞過肩膀、貼著胸口往下再繞回箱子。座標是站直時的位置；wide 是外套比較蓬時往外撐多少。
function strap(k, wide) {
  const half = 0.018; const N = 30; const pos = []; const idx = []; const [T, O, B] = Array.from({ length: 3 }, () => new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3([[0.07, 1.255, -0.1], [0.068, 1.309, -0.045], [0.069, 1.312, 0.005], [0.072, 1.268, 0.074], [0.076, 1.2, 0.112], [0.084, 1.12, 0.112], [0.097, 1.055, 0.082], [0.121, 1.015, 0.02], [0.124, 1.0, -0.05], [0.1, 0.995, -0.115]].map(([x, y, z]) => new THREE.Vector3(k * x * wide, y, z * (0.4 + 0.6 * wide))));
  for (let i = 0; i <= N; i += 1) {
    const p = curve.getPoint(i / N); curve.getTangent(i / N, T);
    O.set(p.x * 0.5, p.y - Math.min(p.y, 1.2), p.z).addScaledVector(T, -O.dot(T)).normalize(); B.crossVectors(T, O);
    [[-half, -0.002], [-half, 0.004], [half, 0.004], [half, -0.002]].forEach(([b, o]) => pos.push(p.x + B.x * b + O.x * o, p.y + B.y * b + O.y * o, p.z + B.z * b + O.z * o));
    if (i < N) [0, 1, 2, 3].forEach((j) => { const [n, m] = [i * 4 + j, i * 4 + ((j + 1) % 4)]; idx.push(n, n + 4, m, m, n + 4, m + 4); });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g.translate(0, -1.15, 0.2);
}

/* ---------- 外送保溫箱：背面五格燈就是熱度 ---------- */
export function thermalPack(wide = 1) {
  const g = new THREE.Group();
  const part = (geo, color, extra) => { const m = new THREE.Mesh(geo, figureMaterial({ color, ...extra })); m.castShadow = true; g.add(m); return m; };
  part(new RoundedBoxGeometry(0.31, 0.33, 0.19, 3, 0.03), '#23252d');
  part(new RoundedBoxGeometry(0.316, 0.05, 0.196, 2, 0.02), '#d9ff3f').position.y = 0.135;
  part(new RoundedBoxGeometry(0.18, 0.02, 0.03, 2, 0.008), '#0f1015').position.set(0, 0.18, 0);
  const { texture } = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#2b2e38'; c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#ff6a3d'; c.beginPath(); c.moveTo(0, 330); c.lineTo(512, 210); c.lineTo(512, 300); c.lineTo(0, 420); c.fill();
    c.save(); c.translate(256, 150); c.transform(1, -0.12, -0.18, 1, 0, 0); c.fillStyle = '#f7f5ee'; c.font = `900 150px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('嗝嗝堡', 0, 10); c.restore();
  });
  part(new THREE.PlaneGeometry(0.27, 0.27).rotateY(Math.PI).translate(0, -0.02, -0.0965), '#ffffff', { map: texture });
  const bars = Array.from({ length: 5 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.026).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffffff' })); m.position.set(0.092 - i * 0.046, -0.128, -0.098); g.add(m); return m.material; });
  [1, -1].forEach((k) => { part(strap(k, wide), '#2f323d', { side: THREE.DoubleSide }); part(new RoundedBoxGeometry(0.043, 0.026, 0.012, 1, 0.003).rotateX(-0.2), '#d9d4c6').position.set(k * 0.079 * wide, 0.02, 0.2 + 0.114 * (0.4 + 0.6 * wide)); });
  g.position.set(0, 0.05, -0.2);
  const hot = ['#ff4a1c', '#ff7a1f', '#ffa62b', '#ffd23f', '#eaff5e'];
  return { mesh: g, setHeat: (v) => bars.forEach((m, i) => m.color.set(v * 5 > i + 0.05 ? hot[i] : '#15161c').multiplyScalar(v * 5 > i + 0.05 ? 2.2 : 1)) };
}

/* ---------- 動作 ---------- */
// 手指彎多少：[食指, 其他三指]，0 是伸直、1 是握拳。
const GRIP = { stand: [[0.2, 0.3], [0.2, 0.3]], hip: [[0.3, 0.4], [0.2, 0.34]], carry: [[0.46, 0.5], [0.2, 0.3]], touch: [[0.2, 0.3], [0.04, 0.86]], pay: [[0.2, 0.3], [0.42, 0.72]], pour: [[0.4, 0.44], [0.06, 0.86]], dip: [[0.2, 0.3], [0.34, 0.6]], bag: [[0.26, 0.3], [0.26, 0.3]], sad: [[0.35, 0.45], [0.35, 0.45]], cheer: [[0, 0.04], [0, 0.04]], fall: [[0.1, 0.1], [0.1, 0.1]] };
function curlFingers(bones, dt, speed, pose) {
  const k = 1 - Math.exp(-dt * 10);
  SIDES.forEach(([s, q], side) => ['point', 'curl'].forEach((n, i) => {
    const v = speed > 2 && !(pose === 'carry' && side === 0) ? 0.72 : GRIP[pose][side][i];
    [1.35, 1.6].forEach((most, j) => { const r = bones[`${n}${s}${j}`].rotation; r.z += (-q * v * most - r.z) * k; });
  }));
}

export function animateHero(hero, dt, speed, pose) {
  animatePerson(hero, dt, speed, pose);
  const { bones, chains, balls, skirt, stride } = hero.userData;
  curlFingers(bones, dt, speed, pose);
  skirt?.(dt, hero, stride);
  hero.updateMatrixWorld(true);
  balls[0][0].set(0, 0.11, 0).applyMatrix4(bones.head.matrixWorld);
  balls[1][0].set(0, 0.1, -0.03).applyMatrix4(bones.chest.matrixWorld);
  chains.forEach(({ run, hit }) => run(dt, hit ? balls : []));
}
