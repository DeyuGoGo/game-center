// 嗝嗝堡門面：玻璃、遮陽棚、斜招牌、霓虹與屋頂上打嗝的漢堡。
import * as THREE from 'three';
import { box, cyl, ball, group, mat, mesh, canvasTexture, glowMaterial, bake, tileBox, at, wire } from './kit.js';
import * as tex from './textures.js';
import * as prop from './props.js';
import { noInk, paint } from './toon.js';
import { makeFood } from './food.js';
import { buildInterior, INSIDE } from './interior.js';

const { INK, LIME, CORAL, CREAM, AMBER, slam, halftone } = tex;
const { DARK, STEEL, IRON, tube, lit } = prop;
const COAL = mat('#2f313c', { roughness: 0.55 });

// 屋頂上的漢堡：半張眼、一臉不爽，剛打完嗝。
function mascot() {
  const burger = makeFood('chicken'); burger.scale.setScalar(2.3);
  const eye = (s) => [ball(0.24, [s * 0.42, 1.44, 0.98], CREAM, [1.15, 1, 0.45]), ball(0.12, [s * 0.38, 1.4, 1.09], INK, [1, 1.25, 0.4]), ball(0.035, [s * 0.38 - 0.04, 1.45, 1.14], '#ffffff'), (() => { const lid = box([0.66, 0.2, 0.26], [s * 0.42, 1.6, 1.0], '#a8622c', 0.05); lid.rotation.z = s * 0.2; return lid; })()];
  const mouth = ball(0.2, [0.05, 1.02, 1.12], '#6b2430', [1.3, 0.8, 0.35]);
  const bubbles = [[1.3, 1.5, 0.16], [1.7, 1.95, 0.25], [2.3, 2.5, 0.38]].map(([x, y, r]) => ball(r, [x, y, 0.5], mat('#aee9f2', { roughness: 0.06 })));
  bubbles.forEach((b) => { b.castShadow = false; });
  return group(burger, ...eye(-1), ...eye(1), mouth, ...bubbles, ...[-0.5, 0.5].map((x) => box([0.12, 0.5, 0.12], [x, -0.2, 0], IRON, 0)));
}

function bigSign() {
  const [w, h, k] = [9.6, 2.5, 190];
  const { texture } = canvasTexture(w * k, h * k, (c, cw, ch) => {
    c.beginPath(); c.moveTo(cw * 0.05, ch * 0.12); c.lineTo(cw, 0); c.lineTo(cw * 0.96, ch * 0.88); c.lineTo(0, ch); c.closePath(); c.fillStyle = CORAL; c.fill(); c.save(); c.clip();
    halftone(c, cw * 0.46, 0, cw * 0.54, ch, 'rgba(255,206,84,.85)', 30); c.fillStyle = INK; c.beginPath(); c.moveTo(0, ch * 0.78); c.lineTo(cw, ch * 0.6); c.lineTo(cw, ch); c.lineTo(0, ch); c.fill(); c.restore();
    c.lineWidth = 14; c.strokeStyle = CREAM; c.stroke();
    ['嗝', '嗝', '堡'].forEach((t, i) => slam(c, t, cw * (0.2 + i * 0.235), ch * (0.47 - i * 0.045), ch * (0.66 + (i === 2 ? 0.1 : 0)), { fill: CREAM, edge: INK, drop: INK, width: 40, tilt: -0.05 }));
    slam(c, 'BURP!', cw * 0.86, ch * 0.42, ch * 0.24, { fill: LIME, edge: INK, width: 18, tilt: -0.14 }); slam(c, '吃飽再說', cw * 0.5, ch * 0.83, ch * 0.13, { fill: LIME, tilt: -0.05 });
  });
  const board = mesh(new THREE.PlaneGeometry(w, h), lit(glowMaterial(texture, 0.25, { transparent: true, alphaTest: 0.4 }), 0.2, 0.5), [0, 0, 0.16]);
  const back = mesh(new THREE.ExtrudeGeometry(new THREE.Shape([[-w * 0.5, -h * 0.5], [w * 0.46, -h * 0.38], [w * 0.5, h * 0.5], [-w * 0.45, h * 0.38]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.24, bevelEnabled: false }), DARK, [0, 0, -0.1]);
  const edge = wire([[-w * 0.5, -h * 0.5 - 0.09, 0.16], [w * 0.46, -h * 0.38 - 0.09, 0.16]], 0.035, tube(LIME), 2);
  return at(group(back, board, edge), -2.2, 5.0, 0.62);
}

function awning() {
  const stripe = (i) => mat(i % 2 ? '#e2593a' : CREAM, { roughness: 0.85, side: THREE.DoubleSide });
  return Array.from({ length: 18 }, (_, i) => {
    const x = -8.67 + i * 1.02; const slope = box([1.02, 0.05, 1.5], [x, 3.1, 0.82], stripe(i), 0); slope.rotation.x = 0.38;
    return group(slope, box([1.02, 0.26, 0.04], [x, 2.72, 1.52], stripe(i), 0));
  });
}

function facade() {
  const glass = noInk(new THREE.MeshPhysicalMaterial({ color: '#cfeaf2', transparent: true, opacity: 0.13, roughness: 0.03, depthWrite: false }));
  const panes = [-7.1, -3.4, 3.4, 7.1].map((x) => { const p = box([3.6, 2.35, 0.03], [x, 1.86, 0], glass, 0); p.castShadow = false; return p; });
  const sticker = (w, h, draw, x, y) => mesh(new THREE.PlaneGeometry(w, h), tex.decal(Math.round(w * 260), Math.round(h * 260), draw, { side: THREE.DoubleSide }), [x, y, 0.03]);
  const stickers = [sticker(1.5, 0.5, (c, w, h) => { c.fillStyle = LIME; c.beginPath(); c.moveTo(20, 0); c.lineTo(w, 0); c.lineTo(w - 20, h); c.lineTo(0, h); c.fill(); slam(c, '24小時', w / 2, h * 0.55, h * 0.66, { fill: INK, tilt: 0 }); }, 2.5, 0.98), sticker(1.3, 0.34, (c, w, h) => slam(c, '推門進來', w / 2, h * 0.54, h * 0.8, { fill: CREAM, tilt: 0 }), -2.45, 1.0)];
  const ribs = tex.ribbed('#3d404d', 0.8, 0.8, true);
  const slats = [-9, -5.25, -1.55, 1.55, 5.25, 9].map((x) => box([0.17, 3.2, 0.24], [x, 1.7, 0], COAL, 0.02));
  const lamps = [-6.6, 2.4, 6.8].flatMap((x) => [wire([[x, 6.2, 0.4], [x, 6.6, 0.7], [x, 6.6, 1.3]], 0.03, IRON, 8), ball(0.13, [x, 6.55, 1.36], tube(CREAM), [1, 0.7, 1])]);
  return { stickers, solid: [...slats, ...panes, box([18.2, 0.16, 0.26], [0, 3.1, 0], COAL, 0.02), box([18.2, 0.06, 0.05], [0, 2.99, 0.15], tube(CORAL), 0),
    ...[-5.3, 5.3].flatMap((x) => [box([7.45, 0.6, 0.28], [x, 0.36, 0], COAL, 0.02), box([7.46, 0.12, 0.3], [x, 0.5, 0], mat(CORAL), 0), tileBox([7.5, 0.06, 0.38], [x, 0.69, 0], prop.STEEL)]), box([3.1, 0.13, 0.5], [0, 0.055, 0.02], '#8b8790', 0.02),
    ...[-1, 1].map((s) => group(box([0.06, 2.7, 0.06], [s * 1.5, 1.46, 0.1], STEEL, 0), box([0.03, 0.9, 0.05], [s * 1.46, 1.3, 0.16], tube(LIME), 0))),
    tileBox([18.8, 3.0, 14.6], [0, 5.05, -7.2], ribs), box([19, 0.22, 14.8], [0, 6.6, -7.2], COAL, 0.02), box([19.02, 0.2, 0.3], [0, 3.6, 0.2], mat(CORAL), 0.01), box([19.02, 0.09, 0.32], [0, 6.44, 0.22], tube(CREAM), 0),
    ...awning(), bigSign(), ...lamps, at(mascot(), 6.3, 6.95, -0.9, -0.16), at(prop.neonBurger(1.1), 5.9, 4.95, 0.5), at(prop.airCon(1.1), -8.2, 4.1, 0.12), prop.pipe([[8.9, 3.4, 0.24], [8.9, 5.2, 0.24], [8.5, 5.6, 0.24], [8.5, 6.4, 0.24]], '#8d8f98', 0.06),
    ...[[-6.4, -7], [-2.6, -9.5], [2.4, -6]].flatMap(([x, z]) => [box([1.7, 0.85, 1.3], [x, 7.1, z], '#a9abb0', 0.03), cyl(0.42, 0.42, 0.06, [x, 7.55, z], DARK, 20)])] };
}
const outside = () => {
  const board = at(group(box([0.72, 1.06, 0.05], [0, 0.53, 0], DARK, 0.01), mesh(new THREE.PlaneGeometry(0.64, 0.94), new THREE.MeshStandardMaterial({ map: canvasTexture(320, 470, (c, w, h) => { c.fillStyle = INK; c.fillRect(0, 0, w, h); slam(c, '今天有', w / 2, 90, 74, { fill: CREAM }); slam(c, '芋頭派', w / 2, 200, 92, { fill: AMBER }); slam(c, '40', w / 2, 350, 150, { fill: LIME }); halftone(c, 0, 410, w, 60, 'rgba(255,106,61,.8)', 14); }).texture }), [0, 0.53, 0.03])), 3.35, 0.11, 1.15, -0.14); board.rotation.x = -0.14;
  return [board, at(prop.plantPot(11, '#a9503a'), -2.0, 0.11, 0.45), at(prop.plantPot(12, '#4f7470'), 2.0, 0.11, 0.42)];
};

const OBSTACLES = [[-9.2, -1.45, -0.18, 0.2], [1.45, 9.2, -0.18, 0.2], [2.95, 3.75, 0.95, 1.35], [-2.25, -1.75, 0.2, 0.7], [1.75, 2.25, 0.2, 0.7], ...INSIDE];
export function buildShop(scene, photos, room) {
  const root = new THREE.Group();
  const inside = buildInterior(root, photos, room);
  const front = facade();
  root.add(bake(group(...front.solid, ...outside(), ...inside.solid), 0, paint), ...front.stickers);
  const lamps = [[-5.8, -4.2], [4.2, -4.4], [2.6, -10.8]].map(([x, z]) => { const l = new THREE.PointLight('#ffdcae', 10, 15, 1.2); l.position.set(x, 2.8, z); return l; });
  root.add(...lamps);
  scene.add(root);
  return { obstacles: OBSTACLES, setNumber: inside.setNumber, update: inside.update,
    // 鏡頭退到玻璃後面時，窗貼會蓋住畫面，先收起來。
    clear: (eye) => front.stickers.forEach((s) => { s.visible = eye.z > 0.1 || eye.z < -3.2; }), setGlow: (v) => lamps.forEach((l) => { l.intensity = v; }) };
}
