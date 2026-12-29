// 頭型與臉部貼圖。貼圖從正前方投影，寬 0.2 公尺、高 0.25 公尺。
import * as THREE from 'three';
import { canvasTexture } from './kit.js';
import { figureMaterial } from './toon.js';
import { smooth } from './rig.js';

export const HEAD = [0, 1.48, 0.006];

const bump = (v, at, size) => Math.exp(-(((v - at) / size) ** 2));
// 臉型輪廓：[高度, 正面半寬, 側面前緣, 側面後緣]。臉頰幾乎直下，到嘴角才斜收成小尖下巴；後緣是往耳朵斜上去的下顎線。
const SHAPE = [
  [0, 0.083, 0.0985, -0.105], [-0.018, 0.0825, 0.096, -0.098], [-0.036, 0.0795, 0.097, -0.074], [-0.054, 0.0745, 0.0975, -0.034], [-0.068, 0.0665, 0.097, -0.002],
  [-0.082, 0.0547, 0.0965, 0.022], [-0.094, 0.0417, 0.0935, 0.038], [-0.105, 0.0275, 0.0895, 0.05], [-0.113, 0.0135, 0.0845, 0.062], [-0.1185, 0, 0.076, 0.076],
];
const CHIN = 0.12;
const outline = (y) => {
  const i = Math.min(SHAPE.length - 2, SHAPE.findLastIndex(([h]) => h >= y)); const at = (k) => SHAPE[Math.max(0, Math.min(SHAPE.length - 1, k))];
  const [p, q] = [at(i), at(i + 1)]; const h = q[0] - p[0]; const t = (y - p[0]) / h;
  const slope = (k, c) => { const [l, r] = [at(k - 1), at(k + 1)]; return ((r[c] - l[c]) / (r[0] - l[0])) * h; };
  return [1, 2, 3].map((c) => { const [m, n] = [i ? slope(i, c) : 0, slope(i + 1, c)]; return p[c] + t * (m + t * (3 * (q[c] - p[c]) - 2 * m - n + t * (m + n - 2 * (q[c] - p[c])))); });
};
// 圓球照輪廓捏成動漫臉。jaw 越小下巴越寬（男性）。
export function skull(seg = 36, jaw = 1) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.8), Math.PI / 2);
  const p = g.attributes.position; const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 1) {
    const y = p.getY(i); const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = Math.atan2(p.getX(i), p.getZ(i)); const [sin, cos] = [Math.sin(a), Math.cos(a)];
    const py = y > 0 ? y * 0.124 : (-CHIN * Math.asin(Math.min(1, -y))) / (Math.PI / 2);
    const [wide, front, back] = y > 0 ? [0.0835 * r, 0.099 * r, -0.105 * r] : outline(py);
    // 眼睛到嘴巴這段截面比較方，往頭頂和下巴慢慢變回圓的。
    const n = cos > 0 ? 2 + 0.4 * bump(py, -0.03, 0.04) : 2; const k = (Math.abs(sin) ** n + Math.abs(cos) ** n) ** (-1 / n);
    const px = wide * (1 + (1 - jaw) * 0.35 * smooth(-py, 0.05, 0.1)) * k * sin;
    const face = cos > 0 ? 0.014 * bump(px, 0, py > -0.054 ? 0.0065 : 0.0075) * bump(py, -0.054, py > -0.054 ? 0.019 : 0.0065) - 0.004 * bump(Math.abs(px), 0.044, 0.02) * bump(py, -0.02, 0.014) - 0.003 * bump(px, 0, 0.02) * bump(py, -0.016, 0.014) : 0;
    p.setXYZ(i, px, py, (front + back) / 2 + ((front - back) / 2) * k * cos + face);
    uv.setXY(i, px / 0.2 + 0.5, (py + 0.125) / 0.25);
  }
  g.computeVertexNormals();
  const line = g.clone(); // 描邊要用真正的法線，臉部上色用的是抹平過的
  const n = g.attributes.normal; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    const front = smooth(p.getZ(i), 0.0, 0.05) * 0.78;
    v.set(n.getX(i), n.getY(i), n.getZ(i)).multiplyScalar(1 - front).add(new THREE.Vector3(p.getX(i) * 7.5, 0.1, 0.8).multiplyScalar(front)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  const split = (keep) => {
    const part = g.clone(); const list = [];
    for (let i = 0; i < g.index.count; i += 3) {
      const tri = [0, 1, 2].map((k) => g.index.getX(i + k));
      if ((tri.reduce((s, k) => s + p.getZ(k), 0) / 3 > 0.004) === keep) list.push(...tri);
    }
    part.setIndex(list);
    return part;
  };
  return { front: split(true), back: split(false), line };
}

/* ---------- 畫臉：以 1024x1280 為準 ---------- */
function eye(c, look, kind) {
  const fill = (color, draw) => { c.fillStyle = color; c.beginPath(); draw(); c.fill(); };
  const line = (w, color, draw) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); draw(); c.stroke(); };
  if (kind === 'blink' || kind === 'happy') {
    const up = kind === 'happy' ? -58 : 30;
    fill(look.lash, () => { c.moveTo(-100, 24); c.quadraticCurveTo(4, 20 + up * 1.7, 112, 14); c.quadraticCurveTo(4, 26 + up * 0.9, -100, 24); });
    line(9, look.lash, () => { c.moveTo(94, 14); c.lineTo(122, kind === 'happy' ? 32 : 34); });
    return;
  }
  if (kind === 'ouch') { line(20, look.lash, () => { c.moveTo(-76, -48); c.lineTo(58, 8); c.lineTo(-76, 62); }); return; }
  c.save(); c.scale(1, kind === 'smug' ? 0.68 : 1);
  c.save();
  c.beginPath(); c.moveTo(-88, -8); c.bezierCurveTo(-70, -92, 44, -106, 96, -4); c.bezierCurveTo(92, 60, 38, 88, -8, 86); c.bezierCurveTo(-56, 82, -84, 46, -88, -8); c.clip();
  fill('#fffdfc', () => c.rect(-140, -140, 280, 280));
  const g = c.createLinearGradient(0, -86, 0, 88); look.iris.forEach((v, i) => g.addColorStop(i / (look.iris.length - 1), v));
  fill(g, () => c.ellipse(4, 0, 68, 88, 0, 0, 7));
  line(8, look.pupil, () => c.ellipse(4, 0, 65, 85, 0, 0, 7));
  fill(look.pupil, () => c.ellipse(4, -6, 23, 38, 0, 0, 7));
  fill(look.glow, () => { c.moveTo(-46, 34); c.quadraticCurveTo(4, 104, 54, 34); c.quadraticCurveTo(4, 68, -46, 34); });
  fill('rgba(58,26,62,.36)', () => c.rect(-140, -140, 280, 98));
  c.restore();
  // 上睫毛：中間最厚，眼尾往下收，看起來才不會凶。
  fill(look.lash, () => { c.moveTo(-100, 0); c.bezierCurveTo(-82, -120, 54, -136, 110, -18); c.lineTo(100, 18); c.bezierCurveTo(52, -82, -54, -88, -86, -2); c.closePath(); });
  line(5, `${look.lash}77`, () => { c.moveTo(-62, -112); c.quadraticCurveTo(22, -150, 92, -92); });
  line(6, `${look.lash}99`, () => { c.moveTo(24, 93); c.quadraticCurveTo(64, 84, 84, 52); });
  c.restore();
}

function mouth(c, kind) {
  c.save(); c.translate(0, -26);
  c.strokeStyle = '#a34a4a'; c.fillStyle = '#b8474c'; c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath();
  if (kind === 'happy') { c.moveTo(442, 1004); c.quadraticCurveTo(512, 1024, 582, 1004); c.quadraticCurveTo(570, 1090, 512, 1090); c.quadraticCurveTo(454, 1090, 442, 1004); c.fill(); c.fillStyle = '#f08a86'; c.beginPath(); c.ellipse(512, 1078, 34, 16, 0, 0, 7); c.fill(); }
  else
  if (kind === 'ouch') { c.moveTo(450, 1050); c.quadraticCurveTo(480, 1004, 512, 1036); c.quadraticCurveTo(544, 1068, 576, 1020); c.stroke(); }
  else if (kind === 'smug') { c.moveTo(466, 1022); c.quadraticCurveTo(520, 1040, 570, 1002); c.stroke(); }
  else { c.moveTo(470, 1022); c.quadraticCurveTo(512, 1042, 554, 1018); c.stroke(); }
  c.restore();
}

function brow(c, look, kind) {
  const tilt = { ouch: -34, happy: 14, smug: 6 }[kind] ?? look.browTilt;
  c.fillStyle = look.brow; c.beginPath(); c.moveTo(-88, -180 - tilt); c.quadraticCurveTo(10, -232, 116, -176 + tilt); c.quadraticCurveTo(10, -214 + look.browWidth, -88, -170 - tilt); c.fill();
}
// 把髮片的每個三角形投影到臉上，影子就會跟瀏海的切口一致。
function castHair(c, geometries) {
  const [X, Y] = [(x) => ((x - 0.003) / 0.2 + 0.5) * 1024, (y) => ((0.125 - (y - 0.011)) / 0.25) * 1280];
  geometries.forEach((g) => {
    const p = g.attributes.position; const at = g.index.array;
    for (let i = 0; i < at.length; i += 3) {
      const tri = [at[i], at[i + 1], at[i + 2]].map((k) => [X(p.getX(k)), Y(p.getY(k))]);
      const turn = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]);
      (turn > 0 ? tri : [tri[0], tri[2], tri[1]]).forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
    }
  });
}
// 有畫好的五官就直接貼圖，沒有就用程式畫。
function drawFace(c, look, kind) {
  c.fillStyle = look.skin; c.fillRect(0, 0, 1024, 1280);
  // 瀏海落在額頭上的影子：有真的髮片就照髮片往下移一點畫，沒有就畫一排鋸齒。
  c.fillStyle = look.shade; c.beginPath();
  if (look.fringe) castHair(c, look.fringe);
  else {
    c.moveTo(0, 0); c.lineTo(1024, 0); c.lineTo(1024, 700);
    [930, 850, 760, 670, 580, 490, 400, 300, 200, 100, 0].forEach((x, i) => c.lineTo(x, i % 2 ? 560 : 668));
  }
  c.fill();
  c.beginPath(); c.moveTo(0, 1280); c.lineTo(0, 1010); c.lineTo(250, 1140); c.quadraticCurveTo(512, 1300, 774, 1140); c.lineTo(1024, 1010); c.lineTo(1024, 1280); c.fill();
  if (look.art) { c.drawImage(look.art.face[kind], 0, 560, 1024, 600); return; }
  [-1, 1].forEach((s) => {
    const x = 512 + s * 204; const y = 742;
    const g = c.createRadialGradient(x + s * 34, y + 130, 0, x + s * 34, y + 130, 104); g.addColorStop(0, look.blush); g.addColorStop(1, `${look.blush.slice(0, 7)}00`);
    c.fillStyle = g; c.fillRect(x - 170, y + 20, 340, 230);
    c.save(); c.translate(x, y); c.scale(s, 1);
    c.save(); c.scale(look.eye, look.eye); eye(c, look, kind); c.restore();
    brow(c, look, kind);
    c.restore();
    if (kind === 'open' || kind === 'smug') { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - 24, y - 40, 22, 26, 0, 0, 7); c.fill(); c.beginPath(); c.arc(x + 34, y + 44, 10, 0, 7); c.fill(); }
  });
  c.fillStyle = look.shade; c.beginPath(); c.moveTo(512, 868); c.lineTo(527, 890); c.lineTo(505, 890); c.fill();
  look.beard && (c.fillStyle = look.beard, c.beginPath(), c.moveTo(380, 1010), c.quadraticCurveTo(512, 900, 644, 1010), c.quadraticCurveTo(700, 1130, 512, 1262), c.quadraticCurveTo(324, 1130, 380, 1010), c.fill(), c.fillStyle = look.skin, c.beginPath(), c.ellipse(512, 1030, 84, 40, 0, 0, 7), c.fill());
  mouth(c, kind);
}

// 載入畫好的五官和眉毛，一種表情一張。
// 用 onload：decode() 在分頁沒顯示時不會完成，遊戲會卡在開店中。
const picture = (name) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = () => fail(new Error(`${name} 載不到`)); img.src = new URL(`../assets/${name}.webp`, import.meta.url).href; });
export const loadArt = async (who) => {
  const layer = async (name) => Object.fromEntries(await Promise.all(['open', 'blink', 'happy', 'ouch', 'smug'].map(async (kind) => [kind, await picture(`${who}-${name}-${kind}`)])));
  const [face, brow] = await Promise.all([layer('face'), layer('brow')]);
  return { face, brow };
};

const PLAIN = { eye: 1.1, skin: '#fbe0cf', shade: '#efbfae', iris: ['#2c1d1a', '#6b4433', '#b98260'], pupil: '#1c100e', glow: 'rgba(255,220,180,.5)', lash: '#1d1118', brow: '#4a342c', browWidth: 34, browTilt: 12, blush: '#f0806a55' };
const cache = new Map();
// 表情用到才畫，路人多也不會占太多記憶體。
export function faceMaterial(look, kind, scale = 1) {
  const full = { ...PLAIN, ...look };
  const key = kind + scale + (look.id ?? JSON.stringify(full));
  if (!cache.has(key)) cache.set(key, figureMaterial({ map: canvasTexture(1024 * scale, 1280 * scale, (c) => { c.save(); c.scale(scale, scale); drawFace(c, full, kind); c.restore(); }).texture }));
  return cache.get(key);
}
// 畫面的透明度是「要不要描邊」的記號，眉毛混色時不能動到它。
const ALPHA_KEPT = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
// 只有眉毛的透明貼圖，往鏡頭拉近幾公分畫，瀏海底下也看得到表情。
export function browMaterial(look, kind) {
  const key = `brow${kind}${look.id}`;
  if (!cache.has(key)) {
    const { texture } = canvasTexture(1536, 1920, (c) => c.drawImage(look.art.brow[kind], 0, 600));
    cache.set(key, figureMaterial({ map: texture, transparent: true, depthWrite: false, ...ALPHA_KEPT }, (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = diffuseColor.a * 0.85;'); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 pulled = projectionMatrix * ( mvPosition + vec4( 0., 0., .034, 0. ) ); gl_Position.z = pulled.z / pulled.w * gl_Position.w;'); }));
  }
  return cache.get(key);
}
