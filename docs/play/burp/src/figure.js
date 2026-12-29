// 人物共用：骨架比例、衣服零件、路人組合與動作。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createRig, loft, tube, ellipsoid, move, smooth, mix } from './rig.js';
import { styledHair, hairMaterial } from './hair.js';
import { skull, HEAD, faceMaterial } from './face.js';

const [THIGH, SHIN] = [0.4, 0.36];
const SIDES = [['L', 1], ['R', -1]];
export const joints = (wide = 1) => ({
  hips: [null, 0, 0.86, 0], spine: ['hips', 0, 0.98, 0], chest: ['spine', 0, 1.1, 0], neck: ['chest', 0, 1.3, -0.008], head: ['neck', 0, 1.362, 0],
  ...Object.assign({}, ...SIDES.map(([s, k]) => ({
    [`arm${s}`]: ['chest', k * 0.118 * wide, 1.25, -0.008], [`fore${s}`]: [`arm${s}`, k * (0.07 + 0.118 * wide), 1.025, 0], [`hand${s}`]: [`fore${s}`, k * (0.13 + 0.118 * wide), 0.808, 0.012],
    [`leg${s}`]: ['hips', k * 0.083, 0.835, 0], [`shin${s}`]: [`leg${s}`, k * 0.088, 0.435, 0.004], [`foot${s}`]: [`shin${s}`, k * 0.09, 0.075, -0.008],
  }))),
});

// 主角專用的指節：食指一組、其他三指一組，每組兩節。
export const knuckles = Object.fromEntries(SIDES.flatMap(([s, k]) => [['point', 0.033], ['curl', 0.006]].flatMap(([n, z]) => [[`${n}${s}0`, [`hand${s}`, k * 0.2505, 0.757, z]], [`${n}${s}1`, [`${n}${s}0`, k * 0.249, 0.731, z]]])));
const fingerSkin = (s, n) => (x, y) => {
  if (y > 0.745) { const w = smooth(y, 0.75, 0.764); return [[`hand${s}`, w], [`${n}${s}0`, 1 - w]]; }
  const w = smooth(y, 0.724, 0.738); return [[`${n}${s}0`, w], [`${n}${s}1`, 1 - w]];
};

/* ---------- 各部位跟著哪根骨頭動 ---------- */
export const legSkin = (s) => (x, y) => {
  if (y > 0.6) { const w = smooth(y, 0.79, 0.9); return [['hips', w], [`leg${s}`, 1 - w]]; }
  if (y > 0.2) { const w = smooth(y, 0.39, 0.48); return [[`leg${s}`, w], [`shin${s}`, 1 - w]]; }
  const w = smooth(y, 0.06, 0.11); return [[`shin${s}`, w], [`foot${s}`, 1 - w]];
};
export const trunkSkin = (x, y) => {
  if (y < 1.03) { const w = smooth(y, 0.9, 1.02); return [['hips', 1 - w], ['spine', w]]; }
  if (y < 1.25) { const w = smooth(y, 1.04, 1.17); return [['spine', 1 - w], ['chest', w]]; }
  const w = smooth(y, 1.295, 1.34); return [['chest', 1 - w], ['neck', w]];
};
export const armSkin = (s) => (x, y) => {
  if (y > 1.14) { const w = smooth(Math.abs(x), 0.084, 0.146); return [['chest', 1 - w], [`arm${s}`, w]]; }
  if (y > 0.9) { const w = smooth(y, 0.975, 1.075); return [[`fore${s}`, 1 - w], [`arm${s}`, w]]; }
  const w = smooth(y, 0.792, 0.826); return [[`hand${s}`, 1 - w], [`fore${s}`, w]];
};

/* ---------- 身體零件 ---------- */
const ARM = [[0.106, 1.2575, 0.003], [0.108, 1.2555, 0.0125], [0.1115, 1.2495, 0.0225], [0.117, 1.2405, 0.0305], [0.1235, 1.23, 0.0355], [0.1315, 1.216, 0.0378], [0.147, 1.17, 0.038], [0.161, 1.12, 0.0365], [0.175, 1.07, 0.0352], [0.189, 1.022, 0.035], [0.202, 0.975, 0.0355], [0.217, 0.92, 0.0342], [0.232, 0.865, 0.031], [0.243, 0.828, 0.0268], [0.248, 0.806, 0.0242]];
export function sleeve(add, s, k, color, { fat = 1, grow = 0, end = 0.8, start = 2, wide = 1, seg = 14, flare = 0 } = {}, layer) {
  const rows = ARM.filter(([, y]) => y >= end && y <= start);
  add(loft(rows.map(([x, y, r], i) => { const q = r * fat + grow + (i === rows.length - 1 ? flare : 0); return [k * (x + 0.118 * (wide - 1)), y, y > 1.1 ? -0.008 : 0.004, q, q]; }), seg), color, armSkin(s), layer);
}
export function hand(add, s, k, color, wide = 1, bend = false) {
  const X = (x) => k * (x - 0.003 + 0.118 * (wide - 1)); const skin = `hand${s}`;
  const finger = (t) => 0.0088 * Math.sqrt(Math.max(0.03, 1 - (t * 0.985) ** 4));
  add(loft([[X(0.2535), 0.752, 0.013, 0.01, 0.024], [X(0.253), 0.765, 0.013, 0.0145, 0.029], [X(0.2515), 0.79, 0.013, 0.0155, 0.0275], [X(0.2505), 0.812, 0.012, 0.0165, 0.0195], [X(0.249), 0.828, 0.012, 0.0175, 0.018]], 10, { power: 2.5 }), color, skin);
  [-0.021, -0.007, 0.007, 0.0205].forEach((z, i) => add(tube([[X(0.2535), 0.76, 0.013 + z], [X(0.252), 0.732, 0.014 + z], [X(0.243), i % 3 ? 0.7 : 0.708, 0.014 + z * 0.95]], finger, bend ? 8 : 6, bend ? 9 : 4), color, bend ? fingerSkin(s, i === 3 ? 'point' : 'curl') : skin));
  add(tube([[X(0.2515), 0.797, 0.032], [X(0.249), 0.772, 0.05], [X(0.2445), 0.75, 0.054]], finger, 6, 4), color, skin);
}
export function shoe(add, s, k, color, sole, thick = 0.014, seg = 14) {
  const rows = [[-0.064, 0.02, 0.045], [-0.054, 0.029, 0.07], [-0.022, 0.034, 0.09], [0.02, 0.035, 0.086], [0.055, 0.037, 0.064], [0.095, 0.04, 0.052], [0.13, 0.035, 0.042], [0.152, 0.023, 0.032], [0.161, 0.008, 0.02]];
  const lie = (list, power) => loft(list, seg, { power }).rotateX(Math.PI / 2);
  add(move(lie(rows.map(([z, w, h]) => [0, z, -h / 2, w, h / 2]), 2.5), k * 0.09, thick * 0.7, -0.008), color, `foot${s}`);
  add(move(lie(rows.map(([z, w]) => [0, z * 1.03, -thick / 2, w * 1.09, thick / 2]), 5), k * 0.09, 0, -0.008), sole, `foot${s}`);
}
const LEG = [[0.86, 0.08, 0], [0.8, 0.08, 0], [0.76, 0.0785, 0], [0.7, 0.0735, 0.002], [0.62, 0.0655, 0.003], [0.54, 0.057, 0.004], [0.48, 0.051, 0.005], [0.44, 0.0448, 0.009], [0.4, 0.0438, 0.003], [0.34, 0.0512, -0.013], [0.29, 0.0522, -0.019], [0.22, 0.042, -0.018], [0.16, 0.0315, -0.013], [0.11, 0.0265, -0.009], [0.065, 0.029, -0.008]];
export const legX = (y) => (y > 0.435 ? mix(0.088, 0.083, (y - 0.435) / 0.4) : mix(0.09, 0.088, (y - 0.075) / 0.36) + 0.0045 * Math.exp(-(((y - 0.29) / 0.07) ** 2)));
export function leg(add, s, k, color, { from = 0.86, to = 0.06, grow = 0, seg = 18 } = {}, layer) {
  add(loft(LEG.filter(([y]) => y <= from + 0.001 && y >= to - 0.001).map(([y, r, z]) => [k * legX(y), y, z, r + grow, r + grow]), seg), color, legSkin(s), layer);
}
export function headParts(add, { skin, shade, seg, jaw = 1, big = 1 }) {
  const place = (g) => g.scale(big, big, big).translate(...HEAD);
  const { front, back, line } = skull(seg, jaw);
  add(place(line), skin, 'head', 'faceLine');
  add(place(front), null, 'head', 'face');
  add(place(back), skin, 'head');
  SIDES.forEach(([, k]) => add(place(ellipsoid(0.012, 0.027, 0.018, [k * 0.084, -0.03, -0.006], 10, 8)), skin, 'head'));
  add(loft([[0, 1.27, -0.012, 0.043, 0.041], [0, 1.31, -0.01, 0.039, 0.038], [0, 1.35, -0.004, 0.037, 0.038], [0, 1.385, 0.004, 0.037, 0.039]], 16), (x, y) => (y > 1.33 ? shade : skin), trunkSkin);
  return place;
}

/* ---------- 路人 ---------- */
const TRUNK = {
  m: [[0.86, 0.156, 0.118, 0], [0.93, 0.15, 0.112, 0], [1.02, 0.146, 0.106, 0.002], [1.1, 0.15, 0.108, 0.004], [1.18, 0.15, 0.11, 0.004], [1.225, 0.139, 0.097, 0], [1.256, 0.124, 0.079, -0.005], [1.28, 0.1, 0.064, -0.008], [1.302, 0.07, 0.053, -0.01], [1.32, 0.052, 0.047, -0.01]],
  f: [[0.87, 0.15, 0.115, 0], [0.94, 0.134, 0.104, 0], [1.02, 0.121, 0.094, 0], [1.09, 0.121, 0.096, 0.006], [1.16, 0.127, 0.108, 0.012], [1.21, 0.121, 0.099, 0.006], [1.25, 0.108, 0.078, -0.004], [1.277, 0.088, 0.062, -0.008], [1.3, 0.066, 0.052, -0.01], [1.318, 0.051, 0.046, -0.01]],
};
const rbox = (w, h, d, r = 0.015) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.05, h / 2.05, d / 2.05));

function wearTop(add, { kind = 'tee', color, trim = '#f3efe6', stripe, apron }, { wide, sex, skin, seated }) {
  const long = ['hoodie', 'jacket', 'shirt'].includes(kind);
  const puff = kind === 'hoodie' ? 1.07 : kind === 'jacket' ? 1.1 : 1;
  const hem = TRUNK[sex][0];
  // 坐著時衣襬收短，才不會和大腿穿插。
  const rows = [...(seated ? [] : [[0.815, hem[1] + 0.02, hem[2] + 0.018, 0]]), [hem[0], hem[1] + 0.012, hem[2] + 0.012, 0], ...TRUNK[sex].slice(1)].map(([y, rx, rz, cz]) => { return [0, y - (long && y < 0.9 ? 0.02 : 0), cz, rx * (1 + (wide - 1) * smooth(y, 0.95, 1.2)) * puff, rz * puff]; });
  add(loft(rows, 22), stripe ? (x, y) => (Math.floor(y * 22) % 2 ? stripe : color) : color, trunkSkin);
  SIDES.forEach(([s, k]) => {
    sleeve(add, s, k, color, { wide, fat: long ? 1.08 * puff : 1.12, end: long ? 0.83 : 1.12, flare: long ? 0 : 0.004 });
    if (long) sleeve(add, s, k, trim, { wide, fat: 1.12, end: 0.81, start: 0.84, grow: 0.002 });
    else sleeve(add, s, k, skin, { wide, fat: 0.84, end: 0.81, start: 1.2 });
    hand(add, s, k, skin, wide);
  });
  add(loft([[0, 1.302, -0.01, 0.062, 0.053], [0, 1.322, -0.01, 0.052, 0.046], [0, 1.334, -0.009, 0.049, 0.045]], 16), trim, trunkSkin);
  if (kind === 'hoodie') { add(tube([[0.085, 1.29, 0.03], [0.1, 1.33, -0.045], [0, 1.345, -0.095], [-0.1, 1.33, -0.045], [-0.085, 1.29, 0.03]], (t) => 0.02 + 0.022 * Math.sin(t * Math.PI), 8, 14), color, trunkSkin); add(move(rbox(0.17, 0.09, 0.02), 0, 0.99, 0.112), trim, trunkSkin); [-1, 1].forEach((k) => add(tube([[k * 0.026, 1.3, 0.05], [k * 0.03, 1.24, 0.105], [k * 0.03, 1.18, 0.118]], 0.004, 5, 5), trim, trunkSkin)); }
  if (kind === 'jacket' || kind === 'shirt') add(move(rbox(0.012, 0.4, 0.012), 0, 1.07, 0.112 * puff), trim, trunkSkin);
  if (apron) {
    add(loft([[0, 0.66, 0, 0.165, 0.135], [0, 0.8, 0, 0.162, 0.13], [0, 0.94, 0, 0.142, 0.115]], 22), apron, (x, y) => { const w = smooth(y, 0.66, 0.86); const q = smooth(x, -0.08, 0.08); return [['hips', w], ['legL', (1 - w) * q], ['legR', (1 - w) * (1 - q)]]; });
    add(move(rbox(0.19, 0.24, 0.016), 0, 1.06, 0.117), apron, trunkSkin); add(move(rbox(0.05, 0.05, 0.012), 0.05, 1.12, 0.128), trim, trunkSkin);
  }
}

function wearBottom(add, { kind = 'pants', color, fat = 1 }, skin) {
  if (kind === 'skirt') {
    add(loft([[0, 0.6, 0, 0.205, 0.18], [0, 0.7, 0, 0.18, 0.155], [0, 0.82, 0, 0.152, 0.126], [0, 0.9, 0, 0.118, 0.094]], 22), color, (x, y) => { const w = smooth(y, 0.62, 0.86); const q = smooth(x, -0.09, 0.09); return [['hips', w], ['legL', (1 - w) * q], ['legR', (1 - w) * (1 - q)]]; });
    SIDES.forEach(([s, k]) => leg(add, s, k, skin, { from: 0.7, seg: 12 }));
    return;
  }
  const end = kind === 'shorts' ? 0.5 : 0.09;
  const rows = [[0.85, 0.054], [0.805, 0.078], [0.75, 0.0845], [0.7, 0.081], [0.6, 0.074], [0.5, 0.068], [0.44, 0.064], [0.36, 0.061], [0.26, 0.058], [0.16, 0.056], [0.09, 0.057]].filter(([y]) => y >= end);
  add(loft([[0, 0.752, 0, 0.06, 0.07], [0, 0.785, 0, 0.13, 0.1], [0, 0.82, 0, 0.147, 0.111], [0, 0.86, 0, 0.138, 0.104], [0, 0.9, 0, 0.118, 0.09]], 20), color, (x, y) => { const w = smooth(y, 0.75, 0.84); const q = smooth(x, -0.05, 0.05); return [['hips', w], ['legL', (1 - w) * q], ['legR', (1 - w) * (1 - q)]]; });
  SIDES.forEach(([s, k]) => { add(loft(rows.map(([y, r]) => [k * legX(y), y, -0.003, r * (y < 0.6 ? fat : 1), r * (y < 0.6 ? fat : 1)]), 14), color, legSkin(s)); if (end > 0.2) leg(add, s, k, skin, { from: 0.55, seg: 12 }); });
}

const HATS = {
  cap: (add, at, c, trim) => { add(at(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, 1.5).scale(0.121, 0.13, 0.129).translate(0, 0.028, -0.008)), c, 'head'); add(at(loft([[0, 0, 0, 0.088, 0.004], [0, 0.035, 0.004, 0.084, 0.005], [0, 0.075, 0.002, 0.058, 0.005], [0, 0.092, 0, 0.02, 0.004]], 16, { power: 2.4 }).rotateX(Math.PI / 2 + 0.16).translate(0, 0.043, 0.1)), trim, 'head'); add(at(ellipsoid(0.01, 0.007, 0.01, [0, 0.158, -0.008], 8, 6)), trim, 'head'); },
  beanie: (add, at, c, trim) => { add(at(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, 1.45).scale(0.123, 0.152, 0.132).translate(0, 0.024, -0.01)), c, 'head'); add(at(loft([[0, 0.024, -0.008, 0.125, 0.134], [0, 0.044, -0.008, 0.128, 0.137], [0, 0.066, -0.008, 0.122, 0.131]], 24)), trim, 'head'); },
  helmet: (add, at, c, trim) => { add(at(new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, 1.78).scale(0.138, 0.148, 0.148).translate(0, 0.022, -0.012)), c, 'head'); add(at(new THREE.SphereGeometry(1, 22, 8, Math.PI / 2 - 1.05, 2.1, 1.2, 0.44).scale(0.143, 0.153, 0.154).translate(0, 0.022, -0.01)), '#1b2430', 'head'); add(at(loft([[0, 0.125, -0.012, 0.03, 0.104], [0, 0.172, -0.012, 0.016, 0.05]], 12)), trim, 'head'); },
  headphones: (add, at, c, trim) => { add(at(tube([[0.118, -0.02, -0.006], [0.116, 0.09, -0.006], [0, 0.156, -0.006], [-0.116, 0.09, -0.006], [-0.118, -0.02, -0.006]], 0.011, 8, 18)), c, 'head'); [1, -1].forEach((k) => { add(at(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 18).rotateZ(Math.PI / 2).translate(k * 0.122, -0.022, -0.004)), c, 'head'); add(at(new THREE.CylinderGeometry(0.022, 0.022, 0.034, 14).rotateZ(Math.PI / 2).translate(k * 0.126, -0.022, -0.004)), trim, 'head'); }); },
  ears: (add, at, c, trim) => [1, -1].forEach((k) => { const cone = (r, h, z, color) => add(at(new THREE.ConeGeometry(r, h, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.45).rotateZ(-k * 0.3).translate(k * 0.066, 0.148, z)), color, 'head'); cone(0.046, 0.085, -0.004, c); cone(0.028, 0.055, 0.009, trim); }),
};

const EXTRAS = {
  glasses: (add, at) => { [1, -1].forEach((k) => add(at(new THREE.TorusGeometry(0.031, 0.0022, 6, 22).scale(1.08, 0.98, 1).rotateY(k * 0.3).translate(k * 0.04, -0.02, 0.106)), '#3a3d48', 'head')); add(at(new THREE.CylinderGeometry(0.0028, 0.0028, 0.022, 6).rotateZ(Math.PI / 2).translate(0, -0.012, 0.117)), '#1d2026', 'head'); },
  shades: (add, at) => { [1, -1].forEach((k) => add(at(rbox(0.058, 0.034, 0.008, 0.006).rotateY(k * 0.28).rotateX(-0.55).translate(k * 0.036, 0.075, 0.105)), '#16181d', 'head')); },
  backpack: (add, at, c = '#2b3038') => { add(move(rbox(0.25, 0.31, 0.13, 0.04), 0, 1.12, -0.17), c, trunkSkin); add(move(rbox(0.18, 0.11, 0.04, 0.015), 0, 1.05, -0.245), '#d9ff3f', trunkSkin); [1, -1].forEach((k) => add(tube([[k * 0.09, 1.27, -0.1], [k * 0.1, 1.31, -0.01], [k * 0.105, 1.22, 0.1], [k * 0.12, 1.05, 0.08], [k * 0.12, 1.0, -0.09]], 0.012, 6, 12), c, trunkSkin)); },
  phone: (add) => { add(move(rbox(0.066, 0.13, 0.009, 0.004), -0.243, 0.735, 0.05), '#1d2026', 'handR'); add(move(rbox(0.056, 0.112, 0.004, 0.0015), -0.243, 0.735, 0.0555), '#c4ecf6', 'handR'); },
  scarf: (add, at, c = '#e0532f') => add(tube([[0, 1.32, 0.062], [0.07, 1.325, 0.01], [0, 1.33, -0.06], [-0.07, 1.325, 0.01], [0, 1.315, 0.066]], 0.026, 8, 18), c, trunkSkin),
};

const HAIR = hairMaterial();
export function makePerson({ sex = 'm', skin = '#f3cdb2', hair = '#2c2a33', style = 'short', top = { color: '#d8d2c4' }, bottom = { color: '#2f3542' }, shoe: shoes = '#ece8df', sole = '#f7f5ee', height = 1.68, head = 1, wide = sex === 'm' ? 1.12 : 1, hat, extras = [], face = {}, seated = false } = {}) {
  const rig = createRig(joints(wide));
  const { add } = rig;
  const shade = new THREE.Color(skin).multiply(new THREE.Color('#f0c4bd')).getStyle();
  const at = headParts(add, { skin, shade, seg: 24, jaw: sex === 'm' ? 0.7 : 0.9, big: head });
  const look = { skin, shade, brow: hair, ...face };
  const covered = hat && ['cap', 'beanie', 'helmet'].includes(hat[0]);
  styledHair(style, hair).forEach((g) => add(at(covered ? g.scale(0.97, 0.92, 0.97) : g), null, 'head', 'hair'));
  wearBottom(add, bottom, skin);
  wearTop(add, top, { wide, sex, skin, seated });
  SIDES.forEach(([s, k]) => shoe(add, s, k, shoes, sole, 0.024, 10));
  if (hat) HATS[hat[0]](add, (g) => at(g.scale(0.9, 1, 1)), hat[1], hat[2] ?? '#f3efe6');
  extras.forEach((e) => { const [name, c] = [e].flat(); EXTRAS[name](add, at, c); });
  const meshes = rig.build({ face: faceMaterial(look, 'open', 0.32), hair: HAIR });
  rig.root.scale.setScalar(height / 1.6);
  rig.root.userData = figureState(rig.bones, height / 1.6, (kind) => { meshes.face.material = faceMaterial(look, kind, 0.32); });
  return rig.root;
}

/* ---------- 動作 ---------- */
export const figureState = (bones, size, setFace, more = {}) => ({ bones, size, setFace, phase: Math.random() * 6, blink: 1 + Math.random() * 4, mood: 'open', settle: 1, stride: [0, 0], poke: 0, press: 0, ...more });
const both = (arm, fore, more = {}) => ({ armL: arm, armR: [arm[0], -arm[1], -arm[2]], foreL: fore, foreR: [fore[0], -fore[1], -fore[2]], ...more });
const REST = both([0.05, 0, -0.1], [-0.2, 0, -0.06]);
// beat：站著時的小動作 [骨頭, 軸, 幅度, 快慢]；legs、spread 是左右腿的彎曲與張開。
const LEAN = { hips: [0, 0, 0.055], spine: [0, 0, -0.08], chest: [0, 0, -0.03], head: [0, 0, 0.055], legs: [0, 0.02, 0.12, 0.26], spread: [0.05, -0.07] };
// touch 到 bag：手臂角度是對著機台的實際位置反算的，換站位或搬機台要重算。
const POSES = {
  stand: { ...REST, ...LEAN },
  carry: { ...REST, armL: [-0.32, 0, 0.0], foreL: [-1.45, 0, -0.28], keep: ['armL', 'foreL'] },
  touch: { ...REST, ...LEAN, armR: [-1.249, 0, 0.235], foreR: [-0.734, 0, 0.027], head: [0.06, -0.12, 0.04] },
  pay: { ...REST, ...LEAN, armR: [-0.858, 0, -0.035], foreR: [-0.902, 0, 0.18], head: [0.12, -0.16, 0.04] },
  pour: { ...REST, armL: [-0.799, 0, -0.082], foreL: [-0.772, 0, -0.486], armR: [-1.536, 0, 0.474], foreR: [-1.023, 0, 0.198], push: { armR: [-1.678, 0, 0.401], foreR: [-0.757, 0, 0.19] }, head: [0.12, -0.1, 0.03], legs: [0, 0.02, 0.1, 0.22], spread: [0.05, -0.07] },
  dip: { ...REST, ...LEAN, armR: [-0.745, 0, 0.105], foreR: [-0.651, 0, 0.044], head: [0.26, -0.1, 0.05], spine: [0.08, 0, -0.06] },
  bag: { ...REST, armL: [-1.153, 0, -0.066], foreL: [-0.389, 0, -0.101], armR: [-1.153, 0, 0.066], foreR: [-0.389, 0, 0.101], head: [0.24, -0.08, 0.05], legs: [0, 0.02, 0.1, 0.22], spread: [0.05, -0.07] },
  table: both([-0.62, 0, -0.06], [-1.0, 0, -0.25], { head: [0.1, 0, 0] }),
  ride: both([-0.95, 0, 0.12], [-0.5, 0, -0.2], { spine: [0.12, 0, 0], head: [-0.1, 0, 0] }),
  work: both([-0.55, 0, -0.08], [-1.05, 0, -0.2], { head: [0.18, 0, 0], beat: [['foreL', 0, 0.16, 3], ['foreR', 0, -0.16, 3]] }),
  phone: { ...REST, armR: [-0.42, 0, 0.05], foreR: [-1.85, 0, 0.25], head: [0.22, -0.12, 0], keep: ['armR', 'foreR'] },
  hip: { ...REST, armL: [0.28, 0, 0.62], foreL: [0.1, 0, -1.72], armR: [0.0, 0, 0.12], foreR: [-0.28, 0, 0.05], hips: [0, 0.1, 0.12], spine: [0, -0.02, -0.16], chest: [0, -0.06, -0.08], head: [0.03, 0.06, 0.16], legs: [-0.02, 0.02, 0.18, 0.4], spread: [0.08, -0.14] },
  sad: both([-0.14, 0, -0.08], [-0.3, 0, -0.12], { hips: [0, 0, 0.03], spine: [0.13, 0, 0], chest: [0.12, 0, -0.03], head: [0.36, 0.05, 0.06], legs: [0, 0.05, 0.05, 0.16] }),
  cheer: both([-2.75, 0, 0.35], [-0.35, 0, -0.1], { head: [-0.12, 0, 0], beat: [['armL', 0, 0.13, 5.4], ['armR', 0, 0.13, 5.4]] }),
  clap: both([-0.62, 0, -0.1], [-1.5, 0, -0.52], { head: [-0.02, 0, 0.09], beat: [['foreL', 2, 0.16, 10], ['foreR', 2, -0.16, 10]] }),
  bite: both([-0.62, 0, -0.06], [-2.02, 0, -0.46], { head: [0.12, 0, 0], beat: [['head', 0, 0.05, 4.6]] }),
  bang: both([-0.5, 0, 0.02], [-1.3, 0, -0.12], { head: [-0.06, 0, -0.08], beat: [['armL', 0, 0.2, 8], ['armR', 0, 0.2, 8]] }),
  chin: { ...REST, armL: [-0.98, 0, -0.24], foreL: [-1.95, 0, -0.34], armR: [-0.6, 0, 0.08], foreR: [-1.05, 0, 0.5], head: [0.1, 0.12, 0.13], spine: [0.1, 0, 0] },
  fall: both([-1.2, 0, 0.7], [-0.7, 0, 0], { legs: [0.9, 1.1, 0.2, 0.5], head: [0.3, 0, 0] }),
};
const ZERO = [0, 0, 0];
const BODY = ['hips', 'spine', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR'];

// 一條腿在步伐中的角度：大腿往前為正，膝蓋彎曲為正。
function step(phase, run) {
  const [s, c] = [Math.sin(phase), Math.cos(phase)];
  const swing = Math.max(0, -(s * 0.94 + c * 0.34));
  return { thigh: c * mix(0.4, 0.74, run) + mix(0.03, 0.2, run), knee: mix(0.09, 0.3, run) + swing ** 1.3 * mix(0.66, 1.6, run), swing };
}

export function animatePerson(p, dt, speed, pose = 'stand') {
  const u = p.userData; const b = u.bones; const spec = POSES[pose];
  const go = speed > 0.1; const run = smooth(speed, 2, 4.4);
  if (pose !== u.pose || go !== u.go) Object.assign(u, { pose, go, settle: 0 });
  u.settle = Math.min(1, u.settle + dt * 3.4);
  const k = 1 - Math.exp(-dt * (9 + 90 * u.settle ** 3));
  u.phase += dt * (go ? (speed * mix(5, 2.45, run)) / u.size : 1.7);
  const [s, c] = [Math.sin(u.phase), Math.cos(u.phase)];
  const lean = go ? mix(0.04, 0.2, run) : 0;
  const goal = Object.fromEntries(BODY.map((n) => [n, [...(spec[n] ?? ZERO)]]));
  if (go) {
    goal.hips = [lean, c * 0.13, s * mix(0.04, 0.06, run)]; goal.spine = [0.02, -c * 0.1, -s * 0.03]; goal.chest = [0, -c * mix(0.12, 0.24, run), 0]; goal.head = [-lean * 0.8, c * 0.16, 0];
    [['R', 1], ['L', -1]].forEach(([n, q]) => {
      if (spec.keep?.includes(`arm${n}`)) return;
      goal[`arm${n}`] = [q * c * mix(0.5, 0.95, run) + mix(0, 0.12, run), 0, q * mix(0.08, -0.06, run)];
      goal[`fore${n}`] = [-mix(0.32, 1.5, run) + q * c * 0.22, 0, q * mix(0.04, 0.3, run)];
    });
  } else { goal.chest[0] += s * 0.012; goal.armL[2] += s * 0.012; goal.armR[2] -= s * 0.012; goal.head[0] += s * 0.014; spec.beat?.forEach(([n, i, amp, rate]) => { goal[n][i] += Math.sin(u.phase * rate) * amp; }); }
  // 按一下（poke）手先縮再點出去；press 是按著拉桿不放。
  if (u.poke > 0) { goal.foreR[0] -= Math.sin(u.poke * Math.PI) * 0.22; u.poke = Math.max(0, u.poke - dt * 4.5); }
  if (u.press && spec.push) Object.assign(goal, Object.fromEntries(Object.entries(spec.push).map(([n, v]) => [n, [...v]])));
  BODY.forEach((n) => goal[n].forEach((v, i) => { const e = b[n].rotation; const axis = 'xyz'[i]; e[axis] += (v - e[axis]) * k; }));

  if (!u.seated) {
    const still = spec.legs ?? ZERO;
    const reach = [['L', Math.PI, 0], ['R', 0, 2]].map(([n, shift, i]) => {
      const w = go ? step(u.phase + shift, run) : { thigh: still[i], knee: still[i + 1] ?? 0, swing: 0 };
      const [leg, shin, foot] = [b[`leg${n}`].rotation, b[`shin${n}`].rotation, b[`foot${n}`].rotation];
      leg.x += (-w.thigh - lean - leg.x) * k; shin.x += (w.knee - shin.x) * k;
      leg.z += ((go ? 0 : spec.spread?.[i / 2] ?? 0) - goal.hips[2] - leg.z) * k;
      const planted = 1 - Math.min(1, w.swing * 2.4);
      foot.x += (planted * (w.thigh - w.knee) + (1 - planted) * 0.4 + 0.5 * smooth(-w.thigh, 0.1, 0.55) * (go ? 1 : 0) - foot.x) * k;
      const t = -leg.x - b.hips.rotation.x;
      u.stride[i / 2] = t;
      return THIGH * Math.cos(t) + SHIN * Math.cos(t - shin.x);
    });
    // 骨盆高度由踩在地上的那隻腳決定，腳才不會陷進地板或滑行。
    b.hips.position.y = 0.86 + Math.max(...reach) - THIGH - SHIN + (go ? run * 0.05 * Math.abs(c) ** 1.6 : 0);
  }
  u.blink -= dt;
  const kind = u.mood !== 'open' ? u.mood : u.blink < 0.12 ? 'blink' : 'open';
  if (kind !== u.shown) { u.setFace(kind); u.shown = kind; }
  if (u.blink < 0) u.blink = 2 + Math.random() * 3.5;
}

// 坐下：seat 是椅面高度（公尺）。
export function sit(p, seat = 0.45, { thigh = 1.5, knee = 1.45 } = {}) {
  const u = p.userData;
  u.seated = true;
  SIDES.forEach(([s, k]) => { u.bones[`leg${s}`].rotation.set(-thigh, 0, k * 0.05); u.bones[`shin${s}`].rotation.x = knee; });
  u.bones.hips.position.y = 0.86 + seat / p.scale.y + 0.08 - 0.835;
  return p;
}

const SPIN = 10;
export function turnTo(obj, angle, dt) {
  const d = THREE.MathUtils.euclideanModulo(angle - obj.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
  obj.rotation.y += Math.sign(d) * Math.min(Math.abs(d) * Math.min(1, dt * 13), dt * SPIN);
  return d;
}
