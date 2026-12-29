// 林星奈（主角）。造型照 Fun/ip-studio/output/星奈 的三視圖。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fabrics, NAVY, LAPEL, WHITE, GOLD, RED } from './cloth.js';
import { createRig, loft, tube, ellipsoid, smooth } from './rig.js';
import { lock, scalp, scalpPoint, around, paintedScalp, scalpMaterial, hairMaterial } from './hair.js';
import { HEAD, skull, faceMaterial, browMaterial, loadArt } from './face.js';
import { joints, headParts, sleeve, hand, shoe, leg, legSkin, trunkSkin, knuckles, figureState } from './figure.js';
import { skirtSprings } from './sway.js';
import { star, plate, flat, swing, thermalPack } from './hero.js';

const SKIN = '#ffe6e3'; const SHADE = '#f2bfc4';
const LILAC = '#d9caee'; const PEARL = '#dfd1f1'; const PINK = '#edd3ee'; const SKY = '#84c0f8'; const BLUE = '#48a0f3'; const DEEP = '#2b7ce0';
const TONE = { light: '#dccef0', mid: '#cfbee7', line: '#a48dc8' };
const GOLD_DARK = '#c98522'; const WINE = '#981a34'; const SOCK = '#3d333f'; const LOAFER = '#221e2b';
const LOOK = { id: 'seina', skin: SKIN, shade: SHADE, art: await loadArt('seina') };
const SIDES = [['L', 1], ['R', -1]];
const PETALS = 10; const BIG = 1.08;

/* ---------- 頭髮：左後方的髮流全部收到右側髮束 ---------- */
const TIE = [-100, 27];
const tiePoint = scalpPoint(...TIE, 1.08);
const TAIL = [tiePoint, [-0.152, 0.052, -0.062], [-0.186, -0.045, -0.092], [-0.192, -0.155, -0.112], [-0.178, -0.265, -0.122]];
const TAIL_TIP = [0.02, -0.105, 0.0];
// 後腦的髮流：從左耳後一路繞過後腦收到髮飾；越下面的越往下垂，才會順著後頸的弧線。
const FLOWS = Array.from({ length: 30 }, (_, i) => [[108 + (i % 3) * 5, 84 - i * 4.7], TIE, [0, -0.02 - i * 0.011, 0]]);
const CROWN = [0.014, 0.117, -0.014];
const FRONT = ['#d2c1ea', LILAC, '#dfd2f1', '#e5daf4', '#ebe2f7'];
// 一束往下垂的頭髮：髮旋 → 額頭 → 尾端，twist 是整束偏向，curl 是最後一小段勾起來的角度。
const drop = (az, end, twist, curl, w, lift, colors, o = {}) => lock([
  [CROWN[0], CROWN[1] + lift * 0.4, CROWN[2]], scalpPoint(az * 0.78, 58, 1.035 + lift * 4), scalpPoint(az, 27, 1.075 + lift * 8), around(az + twist * 0.3, 0.118 + lift, 0.028), around(az + twist * 0.75, 0.115 + lift, 0.028 + (end - 0.028) * 0.62), around(az + twist + curl, 0.113 + lift, end),
], 0.0165 * w, w < 0.5 ? 0.0034 : 0.0062, colors, { N: 34, M: 8, root: 0.62, tip: 2.1, groove: 0.08, round: 0.5, ...o });
const bangs = () => {
  // [角度, 尾端高度, 偏向, 尾端勾, 寬度, 浮起多少]：五片大的蓋滿額頭，中型的壓在交界，細的散在最外面。
  const list = [
    [-59, -0.066, 2, 5, 1.7, 0], [-34, -0.006, -3, -5, 2.0, 0.002], [-9, -0.036, 6, 6, 2.15, 0.005], [19, -0.014, 2, 5, 1.95, 0.0035], [42, -0.014, 3, 4, 1.8, 0.002], [62, -0.066, 0, -4, 1.6, 0],
    [-46, -0.024, -1, -4, 0.75, 0.005], [-20, -0.004, -2, -4, 0.65, 0.0065], [6, -0.02, 2, 5, 0.8, 0.0075], [31, -0.028, 2, 5, 0.6, 0.006], [53, -0.036, 1, 3, 0.65, 0.004],
    [-27, -0.022, -2, -5, 0.24, 0.008], [1, -0.04, 4, 4, 0.24, 0.0095], [37, -0.034, 3, 5, 0.24, 0.0068],
  ];
  return list.map((v) => drop(...v, FRONT));
};
// 瀏海底下再墊一層深一點的，縫隙裡才不是直接看到額頭。
const under = () => [[-39, 0.004], [-22, 0.0], [-5, 0.004], [11, 0.006], [27, 0.01], [41, 0.004]].map(([az, end]) => drop(az, end, 0, 4, 0.95, -0.003, ['#b7a2d8', '#b7a2d8', '#c4b2e0']));
// 側髮：貼著臉頰往下、在下巴旁收進來，尾端再甩開。
const side = (k, az, end, curl, w, lift, flick = 0) => lock([
  CROWN, scalpPoint(k * az * 0.8, 58, 1.035 + lift * 4), scalpPoint(k * az, 27, 1.08 + lift * 8), around(k * az, 0.12 + lift, -0.015), around(k * (az - 2), 0.119 + lift, end * 0.45), around(k * (az - 3 + curl * 0.3), 0.112 + lift, end * 0.76), around(k * (az + curl), 0.108 + lift + flick, end),
], 0.0205 * w, w < 0.5 ? 0.0042 : 0.009, [LILAC, LILAC, LILAC, '#cfc4ee', '#b9d0f7', SKY, BLUE], { N: 34, M: 8, root: 0.6, tip: 2.7, groove: 0.08 });
const hairParts = () => ({
  still: [
    // 後腦本身是貼著頭的光滑曲面，只在髮際和收進髮飾的地方留幾束大的。
    ...[[-20, -45, -52, -35, -8, 0.021], [-6, -31, -37, -21, 2, 0.022], [8, -15, -20, -8, 10, 0.02]].map(([p, q, r, t, up, w]) => lock([[112, p], [148, q], [190, r], [228, t], [TIE[0] + 360, TIE[1] + up - 6]].map(([a, e], i) => scalpPoint(a, e, 0.998 + i * 0.006)), w, 0.0046, FRONT, { N: 30, M: 8, root: 0.5, round: 0.95, tip: 7 })),
    ...under(),
  ],
  // [哪一側, 角度, 尾端高度, 尾端轉向, 寬度, 浮起, 甩開]
  sides: [
    [-1, 65, -0.215, -8, 0.95, 0.002], [-1, 58, -0.125, -9, 0.3, 0.004], [-1, 78, -0.15, 6, 1.0, -0.001], [-1, 72, -0.085, 11, 0.8, 0.005, 0.006], [-1, 69, -0.17, 9, 0.3, 0.007, 0.012],
    // 裡層長、外層短，外層尾端往後甩，側面才有剪出來的層次
    [1, 65, -0.225, -8, 0.95, 0.002], [1, 58, -0.13, -9, 0.3, 0.004], [1, 79, -0.165, 5, 1.05, -0.002], [1, 93, -0.2, -6, 1.0, -0.002], [1, 107, -0.14, 6, 1.0, -0.002],
    [1, 73, -0.07, 13, 0.95, 0.005, 0.006], [1, 86, -0.095, 13, 1.05, 0.006, 0.008], [1, 101, -0.075, 12, 0.95, 0.005, 0.008], [1, 80, -0.125, 15, 0.36, 0.009, 0.014], [1, 97, -0.245, 9, 0.3, 0.004, 0.01], [1, 119, -0.12, 5, 0.95, -0.003], [1, 113, -0.09, 11, 0.55, 0.003, 0.006], [1, 71, -0.17, 9, 0.3, 0.007, 0.01],
  ].map(([k, ...v]) => [k > 0 ? 'L' : 'R', side(k, ...v)]),
});

// 馬尾：上半蓬鬆的淡紫，往下轉藍，尾端捲起來。
function tailLocks() {
  const spine = new THREE.CatmullRomCurve3([...TAIL, TAIL[4].map((v, i) => v + TAIL_TIP[i])].map((p) => new THREE.Vector3(...p)));
  const stops = [LILAC, PEARL, PINK, '#d3d2f5', '#a9cbf8', SKY, BLUE, '#3b92ec', DEEP];
  return Array.from({ length: 19 }, (_, i) => {
    const a = i * 2.4; const ring = i ? (i < 6 ? 0.55 : i > 13 ? 1.25 : 1) : 0; // 最後五束是散在外面的細髮
    const len = 1 - (i % 4) * 0.075; const [ox, oz] = [Math.cos(a), Math.sin(a)]; const near = ox > 0 ? 0.3 : 1; // 靠身體那側收扁，髮尾才不會插進外套
    const pts = [0, 0.1, 0.24, 0.4, 0.55, 0.69, 0.81, 0.91, 1].map((t) => {
      const p = spine.getPoint(t * len); const puff = 0.056 * ring * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * (1 - 0.3 * t * t);
      const wave = Math.sin(a * 1.3 + t * 9) * 0.036 * smooth(t, 0.25, 0.9); const curl = Math.max(0, (t - 0.7) / 0.3) ** 1.7 * 0.8;
      return [p.x + ox * near * (puff + curl * 0.062) - Math.abs(wave) * 0.5 - oz * wave * near, p.y + curl * 0.07, p.z + oz * (puff + curl * 0.062) + ox * wave];
    });
    return [lock(pts, i > 13 ? 0.008 : i ? 0.025 : 0.036, i > 13 ? 0.007 : i ? 0.017 : 0.028, stops, { N: 34, M: 8, root: 0.42, center: [-0.15, 0, -0.08], round: 0.35, tip: 2.3, groove: 0.12 }), len];
  });
}

// 垂下來的緞帶：左右擺一個彎、中段擰窄，尾端斜切。
const streamer = (x, end, len) => {
  const edge = (side) => Array.from({ length: 11 }, (_, i) => { const t = i / 10; return [x + (end - x) * t + Math.sin(t * 5.2) * 0.0042 + side * (0.0052 + 0.002 * t - 0.0026 * Math.exp(-(((t - 0.42) / 0.12) ** 2))), -len * t + (side < 0 && i === 10 ? 0.009 : 0)]; });
  return flat([...edge(-1), ...edge(1).reverse()], 0.0014, 0.0007);
};

function addHair(rig, place) {
  const { still, sides } = hairParts();
  rig.add(place(paintedScalp()), null, 'head', 'cap');
  rig.add(place(scalp(LILAC, 40, 1.004)), null, 'head', 'capLine');
  [...bangs(), ...still].forEach((g) => rig.add(place(g), null, 'head', 'hair'));
  sides.forEach(([s, g]) => rig.add(place(g), null, (x, y) => { const w = smooth(HEAD[1] - y, 0.0, 0.1); return [['head', 1 - w], [`lock${s}`, w]]; }, 'hair'));
  tailLocks().forEach(([g, len]) => {
    const ts = g.userData.t;
    rig.add(place(g), null, (x, y, z, i) => { const f = Math.min(4, ts[i] * len * 5); const k = Math.floor(f); return [[`tail${k}`, 1 - (f - k)], [`tail${Math.min(4, k + 1)}`, f - k]]; }, 'hair');
  });
  const clip = (g, [x, y, z], turn = -0.95, tilt = 0.24) => place(g.rotateZ(tilt).rotateY(turn).translate(tiePoint[0] + x, tiePoint[1] + y, tiePoint[2] + z));
  // 星框：深金底框外露一圈，淺金面加斜邊，才有金屬的明暗
  rig.add(clip(plate(star(0.049, 0.42), 0.004, 0.002, star(0.035, 0.42)), [-0.012, 0.014, 0.034]), GOLD_DARK, 'head');
  rig.add(clip(plate(star(0.0452, 0.42), 0.003, 0.0022, star(0.0385, 0.42)), [-0.0085, 0.014, 0.0365]), '#ffd976', 'head');
  // 大星旁邊往臉那側的一串小星
  [[-66, 25, 0.017], [-61, 13, 0.012], [-67, 3, 0.015]].forEach(([az, el, r], i) => [[r, 1.165, GOLD_DARK], [r * 0.74, 1.2, '#ffd976']].forEach(([size, lift, color]) => rig.add(place(plate(star(size), 0.0035, 0.0018).rotateZ(i * 0.7).rotateY((az * Math.PI) / 180).translate(...scalpPoint(az, el, lift))), color, 'head')));
  // 緞帶：兩片細長的環從星星底下往外垂，中間是空的；兩條垂帶會跟著晃。
  const petal = (k, size) => new THREE.CatmullRomCurve3([[0, 0], [0.013, -0.02], [0.029, -0.047], [0.026, -0.06], [0.013, -0.057], [0.006, -0.03]].map(([x, y]) => new THREE.Vector3(k * (0.0155 + (x - 0.0155) * size), -0.04 + (y + 0.04) * size, 0)), true, 'catmullrom', 0.6).getPoints(26).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y));
  const knot = [-0.02, -0.024, 0.049];
  [-1, 1].forEach((k) => rig.add(clip(plate(petal(k, 1.12), 0.0018, 0.0008, petal(k, 0.6)), knot, -0.95, 0), WINE, 'head'));
  [[-0.004, -0.013, 0.118], [0.003, 0.015, 0.104]].forEach(([x, end, len], i) => {
    const top = HEAD[1] + tiePoint[1] + knot[1];
    rig.add(clip(streamer(x, end, len), [knot[0], knot[1], knot[2] + 0.002 + i * 0.002], -0.95, 0), RED, (px, y) => { const w = smooth(top - y, 0, 0.06); const q = smooth(top - y, 0.05, 0.12); return [['head', 1 - w], ['bow0', w * (1 - q)], ['bow1', w * q]]; });
  });
}

/* ---------- 制服 ---------- */
// 外套的後領：貼著後頸往外翻折，上面露出一圈白襯衫，往前漸低接到翻領。
function backCollar() {
  const N = 28; const pos = []; const idx = [];
  for (let i = 0; i <= N; i += 1) {
    const u = (i / N) * 2 - 1; const a = Math.PI + u * 2.35; const drop = Math.abs(u) ** 2.6;
    [[1.281 - drop * 0.02, 0.0985, 0.081], [1.306 - drop * 0.014, 0.082, 0.072], [1.3225 - drop * 0.038, 0.0695 + drop * 0.007, 0.065], [1.319 - drop * 0.038, 0.06 + drop * 0.009, 0.057]].forEach(([y, rx, rz]) => pos.push(Math.sin(a) * rx, y, Math.cos(a) * rz - 0.01));
    if (i < N) [0, 1, 2].forEach((k) => { const n = i * 4 + k; idx.push(n, n + 4, n + 1, n + 1, n + 4, n + 5); });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// 襯衫領：先往上立、再往外翻下來；正面開成 V 形，翻下來的兩片往外斜切成尖角。
function shirtCollar() {
  const N = 48; const pos = []; const idx = [];
  for (let i = 0; i <= N; i += 1) {
    const u = (i / N) * 2 - 1; const q = Math.abs(u); const tip = smooth(q, 0.62, 1); const dip = smooth(q, 0.74, 1) * 0.034;
    const ring = (y, rx, rz, turn = 0) => { const a = Math.PI + u * (3.125 - turn * tip); pos.push(Math.sin(a) * rx, y, Math.cos(a) * rz - 0.008); };
    ring(1.314 - tip * 0.032, 0.0635 + tip * 0.003, 0.0565 + tip * 0.021, 0.12); ring(1.333 - dip * 0.7 - tip * 0.008, 0.0595 + tip * 0.002, 0.0545 + tip * 0.011, 0.05); ring(1.348 - dip, 0.0545, 0.0515); ring(1.35 - dip, 0.0505, 0.0475); ring(1.3, 0.05, 0.046);
    if (i < N) [0, 1, 2, 3].forEach((k) => { const n = i * 5 + k; idx.push(n, n + 5, n + 1, n + 1, n + 5, n + 6); });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// 樂福鞋的細節：沿條、鞋面 U 形縫線、鞋舌、橫帶。
function loafer(add, s, k) {
  const at = (g) => g.translate(k * 0.09, 0, -0.008); const foot = `foot${s}`;
  const rim = Array.from({ length: 25 }, (_, i) => { const a = (i / 24 - 0.5) * 5.1; return [Math.sin(a) * 0.0405, 0.0225, 0.055 + Math.cos(a) * (Math.cos(a) > 0 ? 0.108 : 0.112)]; });
  add(at(tube(rim, 0.0026, 5, 48)), '#6b5563', foot);
  add(at(tube([[-0.026, 0.066, 0.062], [-0.0275, 0.0585, 0.092], [-0.019, 0.0535, 0.122], [0, 0.0515, 0.134], [0.019, 0.0535, 0.122], [0.0275, 0.0585, 0.092], [0.026, 0.066, 0.062]], 0.0021, 5, 28)), '#5b4a60', foot);
  add(at(new RoundedBoxGeometry(0.036, 0.007, 0.036, 2, 0.003).rotateX(-0.72).translate(0, 0.098, 0.036)), '#2f2939', foot);
  add(at(new RoundedBoxGeometry(0.069, 0.008, 0.02, 2, 0.0035).rotateX(0.36).translate(0, 0.0765, 0.064)), '#4a4058', foot);
  add(at(new RoundedBoxGeometry(0.02, 0.0035, 0.0055, 1, 0.0015).rotateX(0.36).translate(0, 0.081, 0.0655)), GOLD, foot);
}

function addUniform(rig) {
  const { add } = rig;
  add(backCollar(), LAPEL, trunkSkin);
  add(loft([[0.852, 0.174, 0.144, 0], [0.9, 0.154, 0.125, 0], [0.96, 0.122, 0.102, 0], [1.02, 0.1045, 0.092, 0.002], [1.05, 0.1045, 0.0925, 0.004], [1.09, 0.1125, 0.0975, 0.007], [1.14, 0.128, 0.111, 0.012], [1.185, 0.1325, 0.1125, 0.012], [1.222, 0.1255, 0.101, 0.006], [1.252, 0.113, 0.081, -0.004], [1.278, 0.094, 0.065, -0.008], [1.303, 0.074, 0.055, -0.01]].map(([y, rx, rz, z]) => [0, y, z, rx, rz]), 40), NAVY, trunkSkin, 'blazer');
  // 襯衫領與紅色大蝴蝶結
  add(shirtCollar(), WHITE, trunkSkin);
  const bow = (g, y = 1.283, z = 0.079) => g.rotateX(-0.28).translate(0, y, z);
  [-1, 1].forEach((k) => {
    add(bow(loft([[0, 0, 0, 0.011, 0.009], [0, 0.014, 0, 0.0145, 0.012], [0, 0.032, 0.001, 0.026, 0.0155], [0, 0.047, 0, 0.0315, 0.013], [0, 0.054, -0.002, 0.03, 0.006], [0, 0.0555, -0.003, 0.022, 0.002]], 14).rotateZ(-k * 1.62).rotateY(-k * 0.22)), RED, trunkSkin, 'bow');
    add(bow(flat([[-k * 0.001, 0], [k * 0.013, 0], [k * 0.0235, -0.03], [k * 0.037, -0.062], [k * 0.0135, -0.071], [k * 0.007, -0.034]], 0.003, 0.002), 1.279, 0.082 + k * 0.001), WINE, trunkSkin);
  });
  add(ellipsoid(0.0125, 0.0135, 0.012, [0, 1.283, 0.089]), '#e23a48', trunkSkin);
  // 金扣：外圈一道框、中間一顆小星
  [1.052, 0.985].forEach((y) => {
    const z = y < 1 ? 0.1005 : 0.098; const set = (g, dz) => g.rotateX(y < 1 ? 0.06 : -0.02).translate(0.003, y, z + dz);
    add(set(new THREE.CylinderGeometry(0.0112, 0.0122, 0.005, 20).rotateX(Math.PI / 2), 0), GOLD_DARK, trunkSkin);
    add(set(new THREE.TorusGeometry(0.0098, 0.0019, 6, 22), 0.003), GOLD, trunkSkin);
    add(set(plate(star(0.0066, 0.48), 0.0012, 0.0006), 0.0024), GOLD, trunkSkin);
  });
  SIDES.forEach(([s, k]) => {
    sleeve(add, s, k, NAVY, { grow: 0.0045, end: 0.826, flare: 0.002, seg: 22 }, 'sleeve');
    sleeve(add, s, k, WHITE, { grow: 0.0055, end: 0.804, start: 0.84 });
    [[0.85, 0.2365, 0.0338], [0.868, 0.2312, 0.0355], [0.886, 0.2268, 0.0365]].forEach(([y, x, r]) => add(ellipsoid(0.0046, 0.0046, 0.0046, [k * (x + r * 0.4), y, 0.004 - r * 0.92], 8, 6), GOLD, `fore${s}`));
    hand(add, s, k, SKIN, 1, true);
    leg(add, s, k, SKIN, { from: 0.785, to: 0.62, seg: 24 });
    leg(add, s, k, SOCK, { from: 0.62, grow: 0.0025, seg: 24 }, 'sock');
    add(loft([[k * 0.0855, 0.612, 0.003, 0.068], [k * 0.0855, 0.655, 0.0025, 0.0722], [k * 0.0852, 0.668, 0.0025, 0.0738], [k * 0.0851, 0.676, 0.0025, 0.0722]], 24), (x, y) => (y > 0.66 ? '#4a3d50' : SOCK), legSkin(s));
    shoe(add, s, k, LOAFER, '#120f18', 0.016, 20);
    loafer(add, s, k);
  });
}

// 百褶裙：每一褶是一道鋸齒，越往下褶越深；十片彈簧骨各管一段。
function addSkirt(rig) {
  const PLEATS = 24; const SEG = PLEATS * 6; const ROWS = 7;
  const pos = []; const uv = []; const idx = [];
  for (let r = 0; r <= ROWS; r += 1) for (let i = 0; i <= SEG; i += 1) {
    const t = r / ROWS; const a = (i / SEG) * Math.PI * 2; const saw = (i % 6) / 6;
    const R = 0.134 + 0.078 * t ** 1.45 + (saw - 0.42) * 0.021 * t ** 1.4;
    pos.push(Math.sin(a) * R, 0.925 - t * 0.192, Math.cos(a) * R * 0.84);
    uv.push(i / SEG, 1 - t);
    if (r < ROWS && i < SEG) { const n = r * (SEG + 1) + i; idx.push(n, n + SEG + 1, n + 1, n + 1, n + SEG + 1, n + SEG + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  rig.add(g, RED, (x, y, z) => {
    const f = ((Math.atan2(x, z) / (Math.PI * 2)) * PETALS + PETALS) % PETALS; const k = Math.floor(f); const w = smooth(y, 0.765, 0.862);
    return [['hips', w], [`skirt${k}`, (1 - w) * (1 - f + k)], [`skirt${(k + 1) % PETALS}`, (1 - w) * (f - k)]];
  }, 'skirt');
}

export function makeSeina() {
  const from = (p) => p.map((v, i) => v * BIG + HEAD[i]);
  const rig = createRig({
    ...joints(), ...knuckles,
    ...Object.fromEntries(TAIL.map((p, i) => [`tail${i}`, [i ? `tail${i - 1}` : 'head', ...from(p)]])),
    bow0: ['head', ...from([tiePoint[0] - 0.02, tiePoint[1] - 0.03, tiePoint[2] + 0.05])], bow1: ['bow0', ...from([tiePoint[0] - 0.02, tiePoint[1] - 0.09, tiePoint[2] + 0.05])],
    lockL: ['head', ...from([0.105, 0.0, 0.026])], lockR: ['head', ...from([-0.105, 0.0, 0.03])],
    ...Object.fromEntries(Array.from({ length: PETALS }, (_, i) => { const a = (i / PETALS) * Math.PI * 2; return [`skirt${i}`, ['hips', Math.sin(a) * 0.126, 0.905, Math.cos(a) * 0.11]]; })),
  });
  const place = headParts(rig.add, { skin: SKIN, shade: SHADE, seg: 44, big: BIG });
  rig.add(place(skull(30).front), null, 'head', 'brow');
  addHair(rig, place);
  addUniform(rig);
  addSkirt(rig);
  const look = { ...LOOK, fringe: bangs().slice(0, 11) };
  const meshes = rig.build({ cap: scalpMaterial(FLOWS, TONE), hair: hairMaterial(), face: faceMaterial(look, 'open', 1.5), brow: browMaterial(LOOK, 'open'), ...fabrics() }, ['face', 'cap', 'brow']);
  meshes.brow.castShadow = false;
  const { bones, root } = rig;
  const pack = thermalPack();
  bones.chest.add(pack.mesh);
  root.userData = figureState(bones, 1, (kind) => { meshes.face.material = faceMaterial(look, kind, 1.5); meshes.brow.material = browMaterial(LOOK, kind); }, {
    pack, skirt: skirtSprings(Array.from({ length: PETALS }, (_, i) => bones[`skirt${i}`])),
    chains: [swing(bones, ['tail0', 'tail1', 'tail2', 'tail3', 'tail4'], TAIL_TIP, { stiff: 15, drag: 5.6, gravity: 9 }, true), swing(bones, ['bow0', 'bow1'], [0, -0.06, 0], { stiff: 9, drag: 4, gravity: 5 }, true), swing(bones, ['lockL'], [0, -0.16, 0], { stiff: 26, drag: 6 }), swing(bones, ['lockR'], [0, -0.16, 0], { stiff: 26, drag: 6 })],
    balls: [[new THREE.Vector3(), 0.148], [new THREE.Vector3(), 0.186]],
  });
  return root;
}
