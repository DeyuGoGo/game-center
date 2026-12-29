// 蜜拉（主角二）。造型照 Fun/ip-studio 的「粉黑競速」三視圖（Git c06bf25 的 mira-v3/01）。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { racingFabrics, PINK, HOT, BLACK, COAL, PIPE, STEEL, JACKET, SHORTS } from './cloth-mira.js';
import { createRig, loft, tube, ellipsoid, smooth, mix } from './rig.js';
import { scalpMaterial, hairMaterial } from './hair.js';
import { HEAD, skull, faceMaterial, browMaterial, loadArt } from './face.js';
import { joints, headParts, hand, leg, legX, legSkin, armSkin, trunkSkin, knuckles, figureState } from './figure.js';
import { plate, swing, thermalPack } from './hero.js';
import { addHair, bangs, tailPoints, TAIL_TIP, TAIL_BONES, FLOWS, TONE, GLOSS } from './mira-hair.js';

const SKIN = '#ffe9ec'; const SHADE = '#f4bfc6'; const FLUSH = '#ffdcde'; const STEEL_DARK = '#7d7a90'; const NAIL = '#fb4a9a'; const SOCK = '#29242e'; const RUBBER = '#ff6aae';
const LOOK = { id: 'mira', skin: SKIN, shade: SHADE, art: await loadArt('mira') };
const SIDES = [['L', 1], ['R', -1]];
const BIG = 1.06;
const LIFT = 0.046; // 厚底把整個人墊高多少

const heart = (r) => Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return new THREE.Vector2(r * 0.062 * 16 * Math.sin(a) ** 3, r * 0.062 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))); });
const rbox = (w, h, d, r = 0.002) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.05, h / 2.05, d / 2.05));
// 方框扣環。
const buckle = (w, h) => { const box = (x, y) => [[-x, -y], [x, -y], [x, y], [-x, y]].map(([a, b]) => new THREE.Vector2(a, b)); return plate(box(w, h), 0.0022, 0.001, box(w * 0.66, h * 0.6)); };
// 手臂在某個高度的中心與粗細。
const ARM = [[1.2575, 0.106, 0.006], [1.25, 0.111, 0.026], [1.238, 0.118, 0.036], [1.216, 0.1315, 0.0465], [1.17, 0.147, 0.049], [1.12, 0.161, 0.0495], [1.07, 0.175, 0.0475], [1.022, 0.189, 0.0475], [0.975, 0.202, 0.052], [0.935, 0.213, 0.0545], [0.918, 0.217, 0.0525], [0.902, 0.2215, 0.048], [0.89, 0.225, 0.0405], [0.866, 0.232, 0.0335], [0.856, 0.235, 0.0345], [0.828, 0.243, 0.0268], [0.806, 0.248, 0.0242]];
const armAt = (y) => { const i = Math.max(0, Math.min(ARM.length - 2, ARM.findIndex(([h]) => h <= y) - 1)); const [p, q] = [ARM[i], ARM[i + 1]]; const t = (p[0] - y) / (p[0] - q[0]); return [mix(p[1], q[1], t), mix(p[2], q[2], t)]; };
const armLoft = (k, list, seg = 22) => loft(list.map(([y, r]) => { const [x, fit] = armAt(y); return [k * x, y, y > 1.1 ? -0.008 : 0.004, r ?? fit, r ?? fit]; }), seg);
// 右手邊的布要左右翻，外側的條紋才會兩邊都朝外。
const mirrored = (g, k) => { if (k > 0) return g; const { uv } = g.attributes; for (let i = 0; i < uv.count; i += 1) uv.setX(i, 1 - uv.getX(i)); return g; };

/* ---------- 競速外套 ---------- */
// 每一圈：[高度, 半寬, 半深, 前後位移, 前襟從正面開多大（弧度）]。
const SHELL = [
  [1.012, 0.119, 0.106, 0.001, 0.66], [1.028, 0.121, 0.108, 0.001, 0.65], [1.043, 0.123, 0.109, 0.002, 0.64], [1.05, 0.134, 0.119, 0.003, 0.63], [1.075, 0.1395, 0.1235, 0.006, 0.6], [1.11, 0.1405, 0.1255, 0.009, 0.57], [1.15, 0.1405, 0.127, 0.0115, 0.55], [1.185, 0.1395, 0.1245, 0.0105, 0.54],
  [1.222, 0.131, 0.111, 0.005, 0.55], [1.252, 0.1185, 0.0905, -0.003, 0.58], [1.278, 0.1, 0.074, -0.008, 0.64], [1.303, 0.0805, 0.0645, -0.011, 0.72],
];
const COLLAR = [[1.303, 0.0805, 0.0645, -0.011, 0.72], [1.322, 0.0775, 0.0655, -0.013, 0.8], [1.342, 0.081, 0.0695, -0.015, 0.92], [1.35, 0.0835, 0.072, -0.0155, 1.0], [1.348, 0.08, 0.0685, -0.0155, 1.0], [1.33, 0.0725, 0.061, -0.013, 0.88], [1.303, 0.071, 0.056, -0.011, 0.76]];
function shell(rows, N = 64) {
  const pos = []; const uv = []; const idx = [];
  rows.forEach(([y, rx, rz, z, gap], r) => { for (let i = 0; i <= N; i += 1) {
    const a = gap + (i / N) * (Math.PI * 2 - gap * 2);
    pos.push(-Math.sin(a) * rx, y, Math.cos(a) * rz + z); uv.push(a / (Math.PI * 2), (y - JACKET.low) / (JACKET.top - JACKET.low));
    if (r < rows.length - 1 && i < N) { const n = r * (N + 1) + i; idx.push(n, n + N + 1, n + 1, n + 1, n + N + 1, n + N + 2); }
  } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const hem = (rows, k, out = 0) => rows.map(([y, rx, rz, z, gap]) => [k * Math.sin(gap) * (rx + out), y, Math.cos(gap) * (rz + out) + z]);

function addJacket({ add }) {
  add(shell(SHELL), null, trunkSkin, 'jacket');
  add(shell(COLLAR, 48), (x, y, z) => (y > 1.346 ? BLACK : Math.hypot(x, z + 0.012) < 0.0735 && y < 1.345 ? '#cf3f82' : PINK), trunkSkin);
  SIDES.forEach(([s, k]) => {
    // 前襟：黑色拉鍊布上一條銀色拉鍊，最下面吊著拉鍊頭
    const edge = [...hem(SHELL, k, 0.001), ...hem(COLLAR.slice(1, 4), k, 0.001)];
    add(tube(edge, 0.0042, 6, 40), BLACK, trunkSkin); add(tube(hem(SHELL, k, 0.0048), 0.0019, 5, 40), STEEL, trunkSkin);
    const [x, , z] = edge[1]; add(rbox(0.007, 0.012, 0.005).translate(x, 1.03, z + 0.007), STEEL, trunkSkin); add(rbox(0.0045, 0.02, 0.0025).translate(x, 1.012, z + 0.008), STEEL_DARK, trunkSkin);
    add(mirrored(armLoft(k, ARM.slice(0, 13).map(([y]) => [y]), 28), k), null, armSkin(s), 'sleeve');
    add(armLoft(k, [[0.892, 0.0355], [0.884, 0.0372], [0.872, 0.0352], [0.86, 0.0355], [0.853, 0.0325]]), (vx, y, vz) => (Math.round(Math.atan2(vz, vx - k * 0.23) * 11) % 2 ? BLACK : COAL), armSkin(s));
    // 上臂束帶與扣環
    add(armLoft(k, [[1.129, 0.05], [1.127, 0.0522], [1.112, 0.0522], [1.11, 0.05]]), BLACK, armSkin(s));
    const [ax, ar] = armAt(1.12); add(buckle(0.0115, 0.011).rotateY(k * Math.PI / 2).rotateZ(k * 0.28).translate(k * (ax + ar + 0.0025), 1.119, -0.004), STEEL, armSkin(s));
  });
}

/* ---------- 背心、腰、短褲與腰帶 ---------- */
const TANK = [[1.016, 0.1015, 0.0885, 0.002], [1.045, 0.1025, 0.09, 0.004], [1.08, 0.107, 0.095, 0.007], [1.115, 0.1155, 0.1045, 0.011], [1.145, 0.1225, 0.1115, 0.0135], [1.175, 0.1245, 0.1125, 0.0135], [1.2, 0.1215, 0.106, 0.0095], [1.222, 0.1165, 0.0955, 0.0045], [1.244, 0.1095, 0.0832, -0.0005], [1.258, 0.104, 0.0745, -0.0035]];
const NECK = [[1.18, 0.119, 0.1, 0.009], [1.2, 0.118, 0.0995, 0.0085], [1.222, 0.1145, 0.0915, 0.0035], [1.252, 0.104, 0.0745, -0.004], [1.278, 0.087, 0.061, -0.008], [1.303, 0.068, 0.0515, -0.0105], [1.32, 0.0505, 0.0455, -0.011]];
const HIPS = [[0.766, 0.05, 0.068, 0], [0.79, 0.133, 0.104, 0], [0.82, 0.151, 0.1155, -0.001], [0.86, 0.1465, 0.1125, -0.002], [0.9, 0.1295, 0.101, -0.001], [0.935, 0.1155, 0.093, 0]];
const ring = (rows, seg) => loft(rows.map(([y, rx, rz, z = 0]) => [0, y, z, rx, rz]), seg);
// 用繞身體的角度重算貼圖位置，骨盆和兩條褲管才接得上。
const wrap = (g, k = 0) => {
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getX(i) - k * 0.03, p.getZ(i)); uv.setXY(i, k && a * k < 0 ? 0.5 : a / (Math.PI * 2) + 0.5, (p.getY(i) - SHORTS.low) / (SHORTS.top - SHORTS.low)); }
  return g;
};
const pelvis = (x, y) => { const w = smooth(y, 0.75, 0.84); const q = smooth(x, -0.05, 0.05); return [['hips', w], ['legL', (1 - w) * q], ['legR', (1 - w) * (1 - q)]]; };
function addShorts({ add }) {
  add(wrap(ring(HIPS, 48)), null, pelvis, 'shorts');
  SIDES.forEach(([s, k]) => {
    const cuff = [[0.845, 0.062], [0.805, 0.082], [0.775, 0.0835], [0.755, 0.0838], [0.738, 0.0842], [0.735, 0.082]];
    add(wrap(loft(cuff.map(([y, r]) => [k * (legX(y) + 0.004), y, 0, r, r * 1.03]), 32), k), null, legSkin(s), 'shorts');
  });
  // 皮帶：釘孔一圈、銀色方扣、褲耳
  add(ring([[0.914, 0.1262, 0.1005], [0.917, 0.1278, 0.1018], [0.938, 0.1205, 0.0972], [0.941, 0.118, 0.095]], 40), '#1c1821', trunkSkin);
  const onBelt = (deg, out = 0) => { const a = (deg * Math.PI) / 180; return [Math.sin(a) * (0.1245 + out), 0.9275, Math.cos(a) * (0.0998 + out), a]; };
  const pin = (g, deg, out = 0.001, dy = 0) => { const [x, y, z, a] = onBelt(deg, out); return g.rotateX(-0.28).rotateY(a).translate(x, y + dy, z); };
  add(pin(buckle(0.0195, 0.0165), 2, 0.002), STEEL, trunkSkin); add(pin(rbox(0.003, 0.003, 0.004, 0.001).scale(5.4, 1, 1), 5, 0.005), STEEL, trunkSkin);
  [18, 27, 36, 45, 54, -20, -30, -40, -50].forEach((d) => add(pin(new THREE.TorusGeometry(0.0032, 0.0011, 5, 12), d, 0.0012), STEEL, trunkSkin));
  [-62, 62, 118, -118, 180].forEach((d) => add(pin(rbox(0.0085, 0.036, 0.006), d, 0.002), COAL, trunkSkin));
  // 腰鍊：從左前褲耳垂到左後
  const drape = new THREE.CatmullRomCurve3([[58, 0.914], [70, 0.878], [92, 0.858], [118, 0.866], [140, 0.905]].map(([d, y]) => { const a = (d * Math.PI) / 180; const grow = 1.04 + smooth(0.93 - y, 0, 0.07) * 0.2; return new THREE.Vector3(Math.sin(a) * 0.128 * grow, y, Math.cos(a) * 0.101 * grow); }));
  Array.from({ length: 27 }, (_, i) => { const t = i / 26; const p = drape.getPointAt(t); const d = drape.getTangentAt(t); const g = new THREE.TorusGeometry(0.0042, 0.0013, 5, 10).scale(1.4, 1, 1); g.rotateX(i % 2 ? 1.2 : 0.25).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d)).translate(p.x, p.y, p.z); add(g, STEEL, 'hips'); return g; });
}
function addTorso({ add }) {
  // 露出來的腰，和領口以上的皮膚
  add(ring([[0.9, 0.12, 0.094], [0.935, 0.1095, 0.0885], [0.965, 0.1015, 0.0845, 0.001], [0.99, 0.0985, 0.083, 0.002], [1.02, 0.0985, 0.084, 0.003], [1.05, 0.099, 0.086, 0.004]], 40), SKIN, trunkSkin);
  add(tube([[0, 0.966, 0.0868], [0, 0.972, 0.0866]], 0.0016, 6, 3), '#d99a93', trunkSkin);
  add(ring(NECK, 40), SKIN, trunkSkin);
  const tank = ring(TANK, 48); const p = tank.attributes.position; // 領口在正面往下挖成淺淺的 U 形
  for (let i = 0; i < p.count; i += 1) { const y = p.getY(i); const front = p.getZ(i) > 0 ? Math.max(0, 1 - (p.getX(i) / 0.075) ** 2) : 0; p.setY(i, y - smooth(y, 1.17, 1.255) * front * 0.03); }
  add(tank, null, trunkSkin, 'tank');
}

/* ---------- 手腳與配件 ---------- */
function addLimbs({ add }) {
  SIDES.forEach(([s, k]) => {
    add(armLoft(k, [[0.87, 0.0292], [0.84, 0.0275], [0.81, 0.0242]], 18), SKIN, armSkin(s));
    // 露指手套：手掌到指根是黑的，手背開一個橢圓洞，指甲桃紅
    hand(add, s, k, (x, y) => (y < 0.7115 ? NAIL : y < 0.741 ? SKIN : BLACK), 1, true);
    add(ellipsoid(0.004, 0.0105, 0.0125, [k * 0.2645, 0.779, 0.013], 12, 10), SKIN, `hand${s}`);
    add(armLoft(k, [[0.833, 0.0285], [0.83, 0.0302], [0.812, 0.0288], [0.809, 0.0268]], 20), COAL, armSkin(s));
    add(buckle(0.0085, 0.0085).rotateY(k * Math.PI / 2).rotateZ(k * 0.24).translate(k * 0.2768, 0.821, 0.006), STEEL, armSkin(s));
    leg(add, s, k, (x, y, z) => (z > 0.02 && y > 0.43 && y < 0.5 ? FLUSH : SKIN), { from: 0.8, to: 0.22, seg: 28 });
    const calf = (y, grow) => { const r = mix(0.0315, 0.0522, smooth(y, 0.15, 0.29)); return [k * legX(y), y, -0.0135 - 0.005 * smooth(y, 0.15, 0.27), r + grow, r + grow]; };
    add(loft([0.1, 0.13, 0.16, 0.19, 0.22, 0.25, 0.262].map((y) => calf(y, 0.0024)).concat([calf(0.266, 0.0008)]), 28), SOCK, legSkin(s));
    [0.246, 0.226].forEach((y) => add(loft([calf(y - 0.0065, 0.0026), calf(y - 0.0058, 0.0036), calf(y + 0.0058, 0.0036), calf(y + 0.0065, 0.0026)], 28), PINK, legSkin(s)));
    sneaker(add, s, k);
  });
  // 左大腿的皮帶：一圈帶子、前面愛心環、往上連到褲子
  const band = (y, r) => [legX(y), y, 0.002, r, r];
  add(loft([band(0.668, 0.0716), band(0.67, 0.0736), band(0.686, 0.0752), band(0.688, 0.0732)], 30), BLACK, legSkin('L'));
  add(tube([[0.104, 0.69, 0.0755], [0.107, 0.72, 0.0815], [0.11, 0.75, 0.0868]], 0.0058, 6, 6).scale(1, 1, 1), BLACK, legSkin('L'));
  add(plate(heart(0.0195), 0.003, 0.0014, heart(0.0125)).rotateY(0.2).translate(0.1025, 0.679, 0.0755), STEEL, legSkin('L'));
  [-1.15, -0.8, 0.75, 1.1, 1.45].forEach((a) => add(ellipsoid(0.0026, 0.0026, 0.0016, [0, 0, 0], 8, 6).rotateY(a).translate(legX(0.678) + Math.sin(a) * 0.0752, 0.678, 0.002 + Math.cos(a) * 0.0752), STEEL, legSkin('L')));
}

// 厚底鞋：分成前後兩塊的桃紅大底、黑色中底、高筒鞋身、交叉鞋帶、束帶與鞋舌愛心。
function sneaker(add, s, k) {
  const at = (g) => g.scale(1.1, 1, 1.02).translate(k * 0.09, 0, -0.008); const foot = `foot${s}`;
  const along = (rows, power, seg = 28) => loft(rows.map(([z, w, low, high]) => [0, z, -(low + high) / 2, w, (high - low) / 2]), seg, { power }).rotateX(Math.PI / 2);
  add(at(along([[-0.084, 0.03, -0.034, 0.004], [-0.078, 0.042, -LIFT, 0.004], [-0.05, 0.05, -LIFT, 0.003], [-0.01, 0.051, -LIFT, 0.002], [0.014, 0.05, -LIFT, 0.002], [0.026, 0.048, -0.03, 0.002]], 6)), RUBBER, foot);
  add(at(along([[0.034, 0.05, -0.028, 0.002], [0.046, 0.053, -LIFT, 0.002], [0.085, 0.056, -LIFT, 0.004], [0.125, 0.054, -LIFT, 0.007], [0.155, 0.045, -0.044, 0.011], [0.174, 0.031, -0.036, 0.013], [0.181, 0.014, -0.026, 0.012]], 5)), RUBBER, foot);
  // 大底側面的一塊塊齒
  [[-0.066, 0.046], [-0.042, 0.0505], [-0.018, 0.0512], [0.006, 0.0505], [0.056, 0.0545], [0.08, 0.0562], [0.104, 0.0558], [0.128, 0.053]].forEach(([z, w]) => [-1, 1].forEach((q) => add(at(rbox(0.007, 0.022, 0.0135, 0.0025).translate(q * w, -LIFT + 0.0115, z)), '#ff77b0', foot)));
  [-0.02, 0, 0.02].forEach((x) => { add(at(rbox(0.012, 0.02, 0.007, 0.0025).rotateX(-0.2).translate(x, -0.026, 0.178 - Math.abs(x) * 0.3)), '#ff77b0', foot); add(at(rbox(0.013, 0.022, 0.007, 0.0025).translate(x, -LIFT + 0.0125, -0.082 + Math.abs(x) * 0.12)), '#ff77b0', foot); });
  add(at(along([[-0.083, 0.026, 0.0, 0.018], [-0.072, 0.044, -0.002, 0.019], [-0.02, 0.0505, -0.003, 0.017], [0.05, 0.053, -0.003, 0.016], [0.1, 0.0545, 0, 0.018], [0.145, 0.047, 0.004, 0.022], [0.17, 0.032, 0.007, 0.024], [0.179, 0.012, 0.01, 0.022]], 4.5)), '#1e1a23', foot);
  add(at(along([[-0.077, 0.02, 0.012, 0.075], [-0.068, 0.035, 0.012, 0.105], [-0.03, 0.044, 0.012, 0.118], [0.015, 0.0455, 0.012, 0.112], [0.05, 0.047, 0.012, 0.092], [0.09, 0.0485, 0.012, 0.071], [0.13, 0.044, 0.014, 0.058], [0.156, 0.033, 0.016, 0.047], [0.172, 0.014, 0.018, 0.034]], 2.5)), '#2f2a36', foot);
  // 鞋頭護片與兩側桃紅飾片
  add(at(along([[0.108, 0.048, 0.012, 0.04], [0.13, 0.0455, 0.012, 0.046], [0.156, 0.035, 0.014, 0.042], [0.174, 0.016, 0.016, 0.032]], 3)), '#1a161e', foot);
  add(at(tube([[-0.0485, 0.026, 0.1], [-0.044, 0.05, 0.112], [-0.022, 0.0625, 0.121], [0, 0.0655, 0.124], [0.022, 0.0625, 0.121], [0.044, 0.05, 0.112], [0.0485, 0.026, 0.1]], 0.0026, 6, 26)), PINK, foot);
  [-1, 1].forEach((q) => {
    add(at(rbox(0.005, 0.026, 0.05, 0.0024).rotateX(0.28).translate(q * 0.0468, 0.04, 0.052)), PINK, foot);
    add(at(rbox(0.005, 0.03, 0.034, 0.0024).rotateX(-0.2).translate(q * 0.0425, 0.045, -0.045)), PINK, foot);
    add(at(plate(heart(0.0125), 0.0026, 0.0012).rotateY(q * Math.PI / 2).translate(q * 0.0462, 0.074, 0.006)), HOT, foot); add(at(plate(heart(0.0072), 0.0016, 0.0008).rotateY(q * Math.PI / 2).translate(q * 0.0492, 0.074, 0.006)), BLACK, foot);
  });
  tread(add, at, foot);
  ankle(add, at, s);
}
// 鞋底：跑步時從背後一直看得到。黑色止滑紋，腳跟一顆愛心。
function tread(add, at, foot) {
  const y = -LIFT - 0.0012; const under = (g) => at(g.rotateX(Math.PI / 2).translate(0, y, 0));
  const pad = (list) => plate(new THREE.SplineCurve(list.map(([x, z]) => new THREE.Vector2(x, z))).getPoints(40).slice(0, -1), 0.0014, 0.001);
  add(under(pad([[0, -0.071], [0.032, -0.06], [0.041, -0.03], [0.04, 0.006], [0, 0.013], [-0.04, 0.006], [-0.041, -0.03], [-0.032, -0.06], [0, -0.071]])), '#1e1a23', foot);
  add(under(pad([[0, 0.05], [0.042, 0.054], [0.047, 0.09], [0.043, 0.13], [0.026, 0.153], [0, 0.159], [-0.026, 0.153], [-0.043, 0.13], [-0.047, 0.09], [-0.042, 0.054], [0, 0.05]])), '#1e1a23', foot);
  add(at(plate(heart(0.021), 0.0016, 0.001).rotateX(Math.PI / 2).rotateY(Math.PI).translate(0, y - 0.0016, -0.028)), HOT, foot);
  [0.068, 0.09, 0.112, 0.134].forEach((z) => [-1, 1].forEach((q) => add(at(rbox(0.031, 0.004, 0.0075, 0.0015).rotateY(q * 0.42).translate(q * 0.0165, y - 0.001, z)), RUBBER, foot)));
}
function ankle(add, at, s) {
  const skin = legSkin(s); const foot = `foot${s}`;
  add(at(loft([[0, 0.075, -0.016, 0.042, 0.055], [0, 0.105, -0.016, 0.0425, 0.053], [0, 0.135, -0.014, 0.0425, 0.0495], [0, 0.158, -0.012, 0.0445, 0.0505], [0, 0.163, -0.012, 0.042, 0.048]], 28)), '#2f2a36', skin);
  add(at(new THREE.TorusGeometry(0.0415, 0.0068, 8, 32).rotateX(Math.PI / 2).scale(1, 1, 1.13).translate(0, 0.16, -0.012)), PINK, skin);
  add(at(loft([[0, 0.112, -0.015, 0.0445, 0.0555], [0, 0.114, -0.015, 0.0468, 0.0575], [0, 0.13, -0.014, 0.0468, 0.0545], [0, 0.132, -0.014, 0.0445, 0.052]], 28)), '#1a161e', skin);
  // 鞋舌與愛心、交叉的鞋帶、蝴蝶結
  add(at(rbox(0.043, 0.075, 0.011, 0.005).rotateX(-0.42).translate(0, 0.148, 0.043)), '#2f2a36', skin);
  add(at(plate(heart(0.0132), 0.0026, 0.0012).rotateX(-0.42).translate(0, 0.165, 0.0425)), HOT, skin); add(at(plate(heart(0.0074), 0.0016, 0.0008).rotateX(-0.42).translate(0, 0.1662, 0.0455)), BLACK, skin);
  const row = (t) => { const c = [[0.063, 0.115], [0.076, 0.097], [0.0925, 0.08], [0.107, 0.066], [0.124, 0.054], [0.141, 0.046]][t]; return [c[0] + 0.0035, c[1] + 0.003]; };
  for (let i = 0; i < 5; i += 1) [-1, 1].forEach((q) => { const [[y0, z0], [y1, z1]] = [row(i), row(i + 1)]; add(at(tube([[-q * 0.021, y0 - 0.004, z0 - 0.004], [0, (y0 + y1) / 2 + 0.0015, (z0 + z1) / 2 + 0.004 + q * 0.001], [q * 0.021, y1 - 0.004, z1 - 0.004]], 0.0023, 6, 8)), i % 2 ? HOT : PINK, i > 2 ? skin : foot); });
  const [ty, tz] = row(5); [-1, 1].forEach((q) => { add(at(tube([[0, ty, tz + 0.004], [q * 0.018, ty + 0.008, tz + 0.008], [q * 0.031, ty - 0.004, tz + 0.007], [q * 0.016, ty - 0.008, tz + 0.009], [0, ty, tz + 0.005]], 0.002, 6, 16)), PINK, skin); add(at(tube([[0, ty, tz + 0.005], [q * 0.012, ty - 0.017, tz + 0.012], [q * 0.024, ty - 0.034, tz + 0.012]], 0.0019, 6, 8)), PINK, skin); });
  // 後跟拉環與愛心
  add(at(tube([[-0.008, 0.15, -0.064], [-0.009, 0.178, -0.073], [0, 0.189, -0.075], [0.009, 0.178, -0.073], [0.008, 0.15, -0.064]], 0.0038, 6, 14)), HOT, skin);
  add(at(rbox(0.034, 0.05, 0.007, 0.003).rotateX(0.08).translate(0, 0.053, -0.0745)), PINK, foot); add(at(plate(heart(0.0115), 0.002, 0.001).rotateY(Math.PI).translate(0, 0.095, -0.0725)), HOT, skin);
}

function addNeckwear({ add }) {
  add(loft([[0, 1.329, -0.007, 0.0385, 0.0385], [0, 1.331, -0.007, 0.0402, 0.0405], [0, 1.343, -0.005, 0.0398, 0.041], [0, 1.345, -0.005, 0.038, 0.039]], 28), '#1a161e', trunkSkin);
  add(new THREE.TorusGeometry(0.0042, 0.0011, 6, 14).translate(0, 1.3275, 0.036), STEEL, trunkSkin); add(plate(heart(0.0092), 0.0018, 0.0009).rotateX(-0.2).translate(0, 1.314, 0.0365), STEEL, trunkSkin);
  // 耳機掛在領子外面：頭帶繞過後頸，兩個耳罩垂在鎖骨前
  const cup = (k) => [k * 0.0735, 1.29, 0.071];
  add(tube([[0.081, 1.306, 0.062], [0.096, 1.328, 0.014], [0.082, 1.348, -0.062], [0, 1.354, -0.1], [-0.082, 1.348, -0.062], [-0.096, 1.328, 0.014], [-0.081, 1.306, 0.062]], (t) => 0.0068 + 0.0035 * Math.sin(t * Math.PI), 10, 44), PINK, trunkSkin);
  add(tube([[0.074, 1.349, -0.066], [0, 1.3535, -0.0925], [-0.074, 1.349, -0.066]], 0.0068, 8, 20), BLACK, trunkSkin);
  SIDES.forEach(([, k]) => {
    const [x, y, z] = cup(k); const set = (g, out) => g.rotateX(Math.PI / 2).rotateX(0.18).rotateY(k * 0.82).translate(x + k * out * 0.71, y - out * 0.18, z + out * 0.66);
    [[0.0315, 0.0335, 0.016, -0.012, BLACK], [0.0345, 0.0345, 0.012, 0.0, '#d42a70'], [0.0325, 0.0345, 0.009, 0.0095, PINK], [0.0262, 0.0275, 0.004, 0.0155, BLACK], [0.0225, 0.0225, 0.004, 0.0172, HOT]].forEach(([a, b, h, out, color]) => add(set(new THREE.CylinderGeometry(a, b, h, 30), out), color, trunkSkin));
    add(plate(heart(0.0135), 0.002, 0.001).rotateX(-0.18).rotateY(k * 0.82).translate(x + k * 0.0138, y - 0.0025, z + 0.0128), BLACK, trunkSkin);
  });
}

export function makeMira() {
  const from = (p) => p.map((v, i) => v * BIG + HEAD[i]);
  const rig = createRig({
    ...joints(), ...knuckles,
    ...Object.fromEntries(SIDES.flatMap(([s, k]) => tailPoints(k).map((p, i) => [`tail${s}${i}`, [i ? `tail${s}${i - 1}` : 'head', ...from(p)]]))),
    lockL: ['head', ...from([0.105, 0.0, 0.026])], lockR: ['head', ...from([-0.105, 0.0, 0.026])],
  });
  const place = headParts(rig.add, { skin: SKIN, shade: SHADE, seg: 44, big: BIG });
  rig.add(place(skull(30).front), null, 'head', 'brow');
  addHair(rig, place);
  [addTorso, addShorts, addJacket, addLimbs, addNeckwear].forEach((dress) => dress(rig));
  const look = { ...LOOK, fringe: bangs() };
  const meshes = rig.build({ cap: scalpMaterial(FLOWS, TONE, GLOSS), hair: hairMaterial(GLOSS), face: faceMaterial(look, 'open', 1.5), brow: browMaterial(LOOK, 'open'), ...racingFabrics() }, ['face', 'cap', 'brow']);
  meshes.brow.castShadow = false;
  const { bones, root } = rig;
  const pack = thermalPack(1.24);
  bones.chest.add(pack.mesh);
  root.position.y = LIFT;
  const tail = (s) => swing(bones, Array.from({ length: TAIL_BONES }, (_, i) => `tail${s}${i}`), TAIL_TIP, { stiff: 24, drag: 6.4, gravity: 6, bend: 0.42 }, true);
  root.userData = figureState(bones, 1, (kind) => { meshes.face.material = faceMaterial(look, kind, 1.5); meshes.brow.material = browMaterial(LOOK, kind); }, {
    pack, chains: [tail('L'), tail('R'), ...['L', 'R'].map((s) => swing(bones, [`lock${s}`], [0, -0.13, 0], { stiff: 28, drag: 6 }))],
    balls: [[new THREE.Vector3(), 0.14], [new THREE.Vector3(), 0.175]],
  });
  return root;
}
