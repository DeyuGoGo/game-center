// 店內：櫃台、廚房、點餐機、飲料、沾醬、座位和牆上的東西。店內範圍 x -9..9、z -14..0。
import * as THREE from 'three';
import { box, cyl, ball, lathe, group, mat, mesh, canvasTexture, glowMaterial, floorPlane, tileBox, at, wire } from './kit.js';
import * as tex from './textures.js';
import * as prop from './props.js';
import { makePerson, sit, animatePerson, turnTo } from './figure.js';
import { makeFood, makeBag, hold } from './food.js';
import { MENU } from './orders.js';

const { INK, LIME, CORAL, CREAM, CYAN, PINK, AMBER, slam, halftone } = tex;
const { DARK, STEEL, IRON, tube } = prop;
const WOOD = tex.wood('#c98a55', '#6f4025', 0.5, 0.5);
const COAL = mat('#33353f', { roughness: 0.55 });
const RED = mat('#d9532f', { roughness: 0.5 }); const METAL = tex.steel(); const LEATHER = tex.tufted('#d2502f');
const face = (w, h, material, [x, y, z], ry = 0, rx = 0) => { const m = mesh(new THREE.PlaneGeometry(w, h), material, [x, y, z]); m.rotation.set(rx, ry, 0, 'YXZ'); m.castShadow = false; return m; };
const print = (w, h, k, draw, extra = {}) => new THREE.MeshStandardMaterial({ map: canvasTexture(Math.round(w * k), Math.round(h * k), draw).texture, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, ...extra });

/* ---------- 牆、地、天花板 ---------- */
// 沿著屋頂走的風管。
function ducts() {
  const [x, y, south, turn, r] = [-2.6, 3.17, -1.3, -7.9, 0.19];
  const along = (m) => { m.rotation.x = Math.PI / 2; return m; };
  const across = (m) => { m.rotation.z = Math.PI / 2; return m; };
  // 南端彎上天花板；北端在櫃台上方轉一個彎，不擋菜單。
  const up = mesh(new THREE.TorusGeometry(0.24, r, 16, 12, Math.PI / 2), METAL, [x, y + 0.24, south]); up.rotation.set(0, -Math.PI / 2, -Math.PI / 2);
  const bend = mesh(new THREE.TorusGeometry(0.3, r, 16, 14, Math.PI / 2), METAL, [x + 0.3, y, turn]); bend.rotation.set(Math.PI / 2, 0, Math.PI);
  return [up, bend, cyl(r, r, 0.2, [x, 3.5, south + 0.24], METAL, 18), cyl(0.25, 0.25, 0.05, [x, 3.52, south + 0.24], IRON, 20), along(cyl(r, r, south - turn, [x, y, (south + turn) / 2], METAL, 20)), ...[south, -3.5, -5.7, turn].map((z) => along(cyl(r + 0.02, r + 0.02, 0.07, [x, y, z], IRON, 20))),
    across(cyl(r, r, 6.2, [x + 3.4, y, turn - 0.3], METAL, 20)), ...[0.3, 2.4, 4.5, 6.5].map((d) => across(cyl(r + 0.02, r + 0.02, 0.07, [x + d, y, turn - 0.3], IRON, 20))), ...[1.4, 3.5, 5.6].map((d) => box([0.44, 0.08, 0.3], [x + d, y - r - 0.02, turn - 0.3], IRON, 0.02))];
}
function structure(room) {
  const floor = tex.checker(1 / 4, 1 / 4); floor.envMap = room; floor.envMapIntensity = 0.7;
  const cream = tex.wallTiles('#efe6d4', '#b5a99a', 1 / 1.2, 1 / 1.2); const coral = tex.wallTiles('#d9583a', '#8f3222', 1 / 0.9, 1 / 0.9);
  const metal = tex.ribbed('#4a4d5a', 0.9, 0.9, true);
  const sideWall = [-9, 9].flatMap((x) => { const s = -Math.sign(x); return [tileBox([0.24, 3.6, 14], [x, 1.8, -7], cream), tileBox([0.05, 1.12, 13.8], [x + s * 0.14, 0.58, -7], coral), box([0.08, 0.08, 13.8], [x + s * 0.15, 1.17, -7], CREAM, 0), box([0.1, 0.16, 13.8], [x + s * 0.14, 0.1, -7], DARK, 0)]; });
  const beams = [-11.4, -8.2, -5, -1.8].map((z) => box([18, 0.26, 0.22], [0, 3.42, z], COAL, 0.01));
  const lamps = [[-6.4, -2.9], [-6.4, -7], [4.4, -4.2], [0.3, -3.4], [0.3, -6.4]].flatMap(([x, z]) => [box([0.16, 0.09, 2.2], [x, 2.92, z], DARK, 0.02), box([0.11, 0.03, 2.1], [x, 2.865, z], tube(CREAM), 0), ...[-0.9, 0.9].map((d) => cyl(0.009, 0.009, 0.5, [x, 3.2, z + d], IRON, 5))]);
  const pendant = [[2.6, -2.1], [6.1, -2.1], [2.2, -6.3], [5.6, -6.3]].flatMap(([x, z]) => [lathe([[0.02, 0.24], [0.06, 0.2], [0.24, 0.02], [0.25, 0]], RED, 20), ball(0.075, [0, 0.0, 0], tube(AMBER)), cyl(0.008, 0.008, 1.2, [0, 0.8, 0], IRON, 5)].map((m) => { m.position.x += x; m.position.y += 2.06; m.position.z += z; return m; }));
  return [tileBox([18.3, 3.6, 0.24], [0, 1.8, -14], cream), ...sideWall, floorPlane(17.8, 13.9, 0, -6.95, 0.03, floor), tileBox([18.2, 0.1, 14], [0, 3.6, -7], metal), ...beams, ...ducts(), ...lamps, ...pendant,
    box([2.6, 0.03, 1.2], [0, 0.045, -0.95], mat('#3b3d49', { roughness: 1 }), 0), face(2.2, 0.8, tex.decal(512, 186, (c) => slam(c, '回來啦', 256, 100, 118, { fill: LIME, tilt: 0 })), [0, 0.062, -0.95], 0, -Math.PI / 2)];
}

/* ---------- 菜單、點餐機 ---------- */
function menuBoards(photos) {
  const pages = [['main', '漢堡', CORAL, CREAM], ['side', '點心', AMBER, INK], ['drink', '飲料', CYAN, INK], ['dessert', '甜的', PINK, CREAM]];
  return pages.map(([kind, title, bg, fg], i) => {
    const items = MENU.filter((m) => m.kind === kind);
    const { texture } = canvasTexture(780, 420, (c, w, h) => {
      c.fillStyle = INK; c.fillRect(0, 0, w, h); halftone(c, 0, h * 0.5, w, h * 0.5, 'rgba(255,255,255,.07)', 16);
      c.fillStyle = bg; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, 62); c.lineTo(0, 104); c.fill();
      slam(c, title, 104, 52, 76, { fill: fg, tilt: -0.05 });
      const cw = w / items.length;
      items.forEach((m, k) => {
        c.drawImage(photos.canvases[m.id], k * cw + (cw - 240) / 2, 96, 240, 196);
        slam(c, m.name, k * cw + cw / 2, 316, 38, { fill: CREAM, tilt: 0, skew: 0, max: cw - 14 }); slam(c, `${m.price}`, k * cw + cw / 2, 376, 62, { fill: bg, tilt: 0 });
      });
    });
    const board = face(3.1, 1.67, glowMaterial(texture, 0.45), [0, 0, 0.09]);
    const g = at(group(box([3.24, 1.81, 0.14], [0, 0, 0], DARK, 0.02), board), -3.1 + i * 3.35, 2.55, -13.5);
    g.rotation.x = 0.16;
    return g;
  });
}
function kiosk(x, photos) {
  const { texture } = canvasTexture(300, 440, (c) => {
    c.fillStyle = INK; c.fillRect(0, 0, 300, 440); c.fillStyle = CORAL; c.beginPath(); c.moveTo(0, 0); c.lineTo(300, 0); c.lineTo(300, 76); c.lineTo(0, 116); c.fill(); slam(c, '點餐', 116, 56, 70, { fill: CREAM });
    [CORAL, AMBER, CYAN, PINK].forEach((v, i) => { const [px, py] = [20 + (i % 2) * 134, 128 + Math.floor(i / 2) * 116]; c.fillStyle = '#2c2f3b'; c.fillRect(px, py, 126, 106); c.fillStyle = v; c.fillRect(px, py + 80, 126, 26); c.drawImage(photos.canvases[['chicken', 'sweetfries', 'melon', 'softserve'][i]], px + 13, py - 1, 100, 82); slam(c, ['漢堡', '點心', '飲料', '甜的'][i], px + 63, py + 94, 20, { fill: i === 3 ? CREAM : INK, tilt: 0, skew: 0 }); });
    c.fillStyle = LIME; c.beginPath(); c.roundRect(20, 372, 260, 50, 25); c.fill(); slam(c, '開始', 150, 398, 34, { fill: INK, tilt: 0, skew: 0 });
  });
  const art = print(0.98, 0.5, 200, (c, w, h) => { tex.hazard(c, 0, 0, w, h, 44, CORAL, INK); });
  // 投幣口：離手最近的一側，付錢時她就站在這裡。
  const plate = print(0.17, 0.44, 800, (c, w, h) => { c.fillStyle = '#d5d9e0'; c.fillRect(0, 0, w, h); c.fillStyle = INK; c.fillRect(0, 0, w, h * 0.2); slam(c, '投幣', w / 2, h * 0.105, h * 0.14, { fill: LIME, tilt: 0, skew: 0 }); c.fillStyle = '#aeb4c0'; c.fillRect(0, h * 0.2, w, 5); c.fillStyle = CORAL; c.beginPath(); c.moveTo(w * 0.36, h * 0.56); c.lineTo(w * 0.64, h * 0.56); c.lineTo(w * 0.5, h * 0.64); c.fill(); c.fillStyle = '#2a2c36'; c.beginPath(); c.roundRect(w * 0.16, h * 0.72, w * 0.68, h * 0.18, 14); c.fill(); });
  const ring = cyl(0.036, 0.04, 0.014, [0.6, 1.26, 0.106], tube(LIME), 24); ring.rotation.x = Math.PI / 2;
  const slot = [box([0.2, 0.5, 0.2], [0.6, 1.2, 0], COAL, 0.02), face(0.17, 0.44, plate, [0.6, 1.2, 0.102]), ring, box([0.007, 0.046, 0.004], [0.6, 1.26, 0.114], '#0c0d12', 0), box([0.1, 0.02, 0.05], [0.6, 1.035, 0.12], METAL, 0.005)];
  return at(group(box([1.0, 1.46, 0.2], [0, 1.42, 0], COAL, 0.03), box([1.06, 0.14, 0.26], [0, 2.17, 0], tube(LIME), 0.01), box([0.4, 0.8, 0.18], [0, 0.42, -0.02], STEEL, 0.02), box([1.05, 0.07, 0.66], [0, 0.07, 0.04], DARK, 0.01), face(0.94, 0.24, art, [0, 0.8, 0.106]), ...slot, box([0.3, 0.2, 0.14], [0.26, 0.62, 0.1], DARK, 0.02), box([0.2, 0.02, 0.05], [0.26, 0.6, 0.18], CREAM, 0), face(0.84, 1.23, glowMaterial(texture, 0.3), [0, 1.42, 0.106])), x, 0, -5);
}

/* ---------- 櫃台與廚房 ---------- */
function counter() {
  const front = print(12, 0.92, 110, (c, w, h) => { c.fillStyle = '#d9532f'; c.fillRect(0, 0, w, h); c.fillStyle = '#b63d20'; for (let x = 0; x < w; x += 70) c.fillRect(x, 0, 35, h); c.fillStyle = INK; c.beginPath(); c.moveTo(w * 0.36, 0); c.lineTo(w * 0.66, 0); c.lineTo(w * 0.6, h); c.lineTo(w * 0.3, h); c.fill(); slam(c, '嗝嗝堡', w * 0.48, h * 0.52, h * 0.78, { fill: LIME, tilt: 0 }); halftone(c, w * 0.7, 0, w * 0.3, h, 'rgba(255,214,90,.5)', 13); });
  const tills = [-1.8, 0.8].flatMap((x) => { const s = box([0.52, 0.36, 0.04], [x, 1.42, -10.0], DARK, 0.02); s.rotation.x = 0.28; const f = box([0.44, 0.28, 0.01], [x, 1.42, -10.03], tube(CYAN), 0); f.rotation.x = 0.28; return [s, f, box([0.34, 0.1, 0.3], [x, 1.14, -10.0], DARK, 0.02)]; });
  const trays = Array.from({ length: 7 }, (_, i) => box([0.62, 0.028, 0.44], [3.1, 1.09 + i * 0.03, -9.95], i % 2 ? '#e07d57' : AMBER, 0.012));
  const bags = [4.9, 5.42].map((x, i) => { const g = at(makeBag(), x, 1.07, -10.0, 0.15 - i * 0.4); g.scale.setScalar(0.85); return g; });
  const warmer = [box([2.5, 0.09, 0.75], [5.6, 2.06, -10.25], COAL, 0.02), ...[4.42, 6.78].map((x) => box([0.06, 1, 0.06], [x, 1.55, -10.4], STEEL, 0.01)), box([2.2, 0.03, 0.12], [5.6, 2.0, -10.2], tube(CORAL), 0)];
  const jar = at(group(cyl(0.12, 0.12, 0.26, [0, 0.13, 0], mat('#cfe3ea', { roughness: 0.1 }), 16), cyl(0.13, 0.13, 0.04, [0, 0.28, 0], CORAL, 16)), -0.4, 1.07, -9.85);
  return [box([12, 0.96, 0.8], [2.9, 0.5, -10], COAL, 0.02), face(12, 0.9, front, [2.9, 0.55, -9.594]), tileBox([12.2, 0.09, 1.02], [2.9, 1.02, -10], WOOD), box([12, 0.05, 0.03], [2.9, 0.96, -9.55], CREAM, 0), box([12, 0.1, 0.72], [2.9, 0.07, -9.98], DARK, 0.01), ...tills, ...trays, ...bags, ...warmer, jar];
}
function kitchen() {
  const fryer = [-0.6, 0.1, 0.8].flatMap((x) => [box([0.5, 0.08, 0.5], [x, 1.0, -13.05], mat('#d9a441', { roughness: 0.15 }), 0.01), ...Array.from({ length: 8 }, (_, i) => box([0.05, 0.05, 0.24], [x - 0.16 + (i % 4) * 0.1, 1.07 + Math.floor(i / 4) * 0.04, -13.05 + (i % 3) * 0.05], '#e6a13d', 0)), box([0.03, 0.03, 0.4], [x, 1.18, -12.72], DARK, 0)]);
  const shelf = [1.62, 1.98].flatMap((y) => [box([2.6, 0.04, 0.4], [6.9, y - 0.16, -13.6], STEEL, 0), ...Array.from({ length: 7 }, (_, i) => cyl(0.1, 0.085, 0.26, [5.9 + i * 0.34, y - 0.01, -13.6], [CREAM, CORAL, AMBER, CYAN][(i + (y > 1.8 ? 2 : 0)) % 4], 14))]);
  const hood = [box([4.6, 0.5, 1.1], [1.2, 2.0, -13.3], METAL, 0.03), box([4.7, 0.08, 1.2], [1.2, 1.76, -13.28], DARK, 0.01)];
  return [...Array.from({ length: 6 }, (_, i) => box([1.9, 0.92, 0.8], [-1.93 + i * 1.932, 0.48, -13.3], METAL, 0.02)), ...fryer, ...shelf, ...hood.slice(1), box([1.3, 0.42, 0.62], [3.1, 1.16, -13.2], DARK, 0.03), ...[2.75, 3.1, 3.45].map((x) => cyl(0.13, 0.13, 0.05, [x, 1.4, -13.2], '#6b3b22', 18)), box([0.9, 1.75, 0.75], [-1.9, 0.9, -13.25], '#d5d8dd', 0.03), box([0.05, 0.7, 0.05], [-1.6, 1.05, -12.85], DARK, 0.01), ...prop.posters([[4, -2.05, 1.35, 0.4, 0.06]], -12.868)];
}

/* ---------- 自助區 ---------- */
const badge = (text, bg, fg) => prop.sign(text, 1.9, 0.52, { bg, fg, accent: INK, day: 0.3, night: 0.45, depth: 0.08 });
function drinkBar() {
  const taps = [['#d9a83c', -0.72, '冬瓜'], ['#8a3d1a', 0, '紅茶'], ['#d3a27a', 0.72, '奶茶']].flatMap(([c, x, t]) => [
    cyl(0.24, 0.24, 0.62, [x, 2.02, 0.05], tex.tank(c), 28), ...[2.36, 1.69].map((y) => cyl(0.262, 0.262, 0.07, [x, y, 0.05], METAL, 28)), ball(0.05, [x, 2.42, 0.05], DARK, [1, 0.7, 1]), ...[1.86, 2.0, 2.14].map((y) => box([0.05, 0.006, 0.01], [x + 0.13, y, 0.255], INK, 0)),
    box([0.15, 0.13, 0.2], [x, 1.63, 0.25], STEEL, 0.02), cyl(0.03, 0.03, 0.05, [x, 1.545, 0.33], DARK, 16), cyl(0.021, 0.015, 0.075, [x, 1.49, 0.33], METAL, 16),
    face(0.34, 0.2, print(0.34, 0.2, 500, (k, w, h) => { k.fillStyle = CREAM; k.fillRect(0, 0, w, h); slam(k, t, w / 2, h * 0.54, h * 0.7, { fill: INK, tilt: 0, skew: 0 }); }), [x - 0.02, 1.98, 0.3])]);
  // 機身正面：三塊面板的接縫、按鈕與指示燈；下面是接水的格柵。
  const panelArt = print(2.28, 0.53, 460, (k, w, h) => { k.fillStyle = '#c3c8d2'; k.fillRect(0, 0, w, h); [0.12, 0.44, 0.76].forEach((x) => { const g = k.createLinearGradient(w * x, 0, w * (x + 0.2), 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = g; k.fillRect(w * x, 0, w * 0.2, h); }); k.strokeStyle = '#5b6172'; k.lineWidth = 5; [0.342, 0.658].forEach((x) => { k.beginPath(); k.moveTo(w * x, 0); k.lineTo(w * x, h); k.stroke(); }); [0.184, 0.5, 0.816].forEach((x, i) => { k.fillStyle = INK; k.beginPath(); k.roundRect(w * x - 104, h * 0.3, 208, 74, 14); k.fill(); [CYAN, CREAM, CORAL].forEach((v, j) => { k.fillStyle = v; k.beginPath(); k.arc(w * x - 62 + j * 62, h * 0.3 + 37, 20, 0, 7); k.fill(); }); k.fillStyle = i === 1 ? LIME : '#7bf7d3'; k.fillRect(w * x - 30, h * 0.3 - 20, 60, 8); }); });
  const grate = print(2, 0.4, 300, (k, w, h) => { k.fillStyle = '#8f95a3'; k.fillRect(0, 0, w, h); k.fillStyle = '#1a1c24'; for (let x = 8; x < w; x += 16) k.fillRect(x, 10, 9, h - 20); });
  const cups = [-1.14].flatMap((x) => Array.from({ length: 6 }, (_, i) => cyl(0.1, 0.075, 0.18, [x, 1.13 + i * 0.05, 0.22], i % 2 ? CREAM : CORAL, 16)));
  return at(group(box([2.6, 0.95, 0.95], [0, 0.48, 0], COAL, 0.03), face(2.5, 0.8, print(2.5, 0.8, 200, (c, w, h) => { c.fillStyle = '#1f7f93'; c.fillRect(0, 0, w, h); halftone(c, 0, 0, w, h, 'rgba(255,255,255,.25)', 20); slam(c, '冰的自己倒', w / 2, h * 0.52, h * 0.44, { fill: CREAM, edge: INK, width: 12 }); }), [0, 0.5, 0.482]), tileBox([2.7, 0.07, 1.05], [0, 0.98, 0], WOOD), box([2.3, 0.62, 0.4], [0, 1.33, -0.12], METAL, 0.03), face(2.28, 0.53, panelArt, [0, 1.32, 0.082]), box([2, 0.04, 0.4], [0, 1.04, 0.24], DARK, 0.01), face(1.96, 0.36, grate, [0, 1.0612, 0.24], 0, -Math.PI / 2), ...taps, ...cups, at(badge('飲料', CYAN, CREAM), 0, 2.72, 0.1)), -7.1, 0, -10.7);
}
function sauceBar() {
  const pots = [['#efe3b4', '蒜蓉'], ['#ee8a3f', '酸甜'], ['#c5301f', '辣椒']].flatMap(([c, t], i) => {
    const z = -0.85 + i * 0.85;
    const lip = mesh(new THREE.TorusGeometry(0.244, 0.014, 8, 32), METAL, [0, 1.29, z]); lip.rotation.x = Math.PI / 2;
    return [cyl(0.25, 0.22, 0.34, [0, 1.12, z], METAL, 28), lip, cyl(0.232, 0.232, 0.02, [0, 1.272, z], mat(c, { roughness: 0.18 }), 28), box([0.02, 0.05, 0.1], [-0.262, 1.17, z], DARK, 0.006), wire([[0.03, 1.27, z - 0.05], [0.1, 1.42, z - 0.09], [0.2, 1.6, z - 0.12]], 0.014, DARK, 6),
      face(0.46, 0.24, print(0.46, 0.24, 420, (k, w, h) => { k.fillStyle = c; k.fillRect(0, 0, w, h); slam(k, t, w / 2, h * 0.54, h * 0.74, { fill: i === 2 ? CREAM : INK, tilt: 0 }); }), [-0.497, 0.66, z], -Math.PI / 2)];
  });
  const sign = at(badge('沾醬', AMBER, CREAM), 0.4, 2.3, 0, -Math.PI / 2);
  return at(group(box([0.98, 0.9, 2.9], [0, 0.46, 0], COAL, 0.03), tileBox([1.08, 0.07, 3], [0, 0.94, 0], WOOD), ...pots, box([0.3, 0.12, 0.34], [0.2, 1.03, 1.28], CREAM, 0.02), sign), 8.25, 0, -5);
}

/* ---------- 座位與客人 ---------- */
// pose：各做各的，餐廳才不會像複製貼上。
const GUESTS = [
  { x: 2.6, z: -2.1, side: 1, food: 'mushroom', pose: 'chin', look: { style: 'spiky', hair: '#2a2c36', top: { kind: 'hoodie', color: '#4f78b5', trim: CREAM }, bottom: { kind: 'pants', color: '#33363f' }, hat: ['headphones', INK, CORAL] } },
  { x: 6.1, z: -2.1, side: -1, food: 'softserve', pose: 'phone', look: { sex: 'f', style: 'long', hair: '#6a4028', top: { kind: 'jacket', color: AMBER, trim: INK }, bottom: { kind: 'skirt', color: '#4a4e66' }, extras: ['phone'] } },
  { x: 2.2, z: -6.3, side: -1, food: 'melon', pose: 'table', look: { sex: 'f', style: 'bun', hair: '#8a4a6a', top: { kind: 'shirt', color: '#d9609a' }, bottom: { kind: 'pants', color: '#3b4058' }, extras: ['glasses'] } },
  { x: 5.6, z: -6.3, side: 1, food: 'chicken', pose: 'bite', look: { style: 'short', hair: '#22242c', top: { kind: 'tee', color: '#3f8f7f', trim: LIME }, bottom: { kind: 'shorts', color: '#4a4e59' }, hat: ['cap', CORAL, CREAM] } },
];
function dining(root) {
  const people = [];
  const solid = GUESTS.flatMap(({ x, z, side, food, pose, look }, i) => {
    const booth = [-1, 1].flatMap((s) => [box([0.5, 0.42, 1.2], [x + s * 1.0, 0.24, z], LEATHER, 0.05), box([0.17, 1.02, 1.26], [x + s * 1.32, 0.54, z], LEATHER, 0.05), box([0.19, 0.06, 1.28], [x + s * 1.32, 1.06, z], DARK, 0.01)]);
    const guest = at(sit(makePerson({ ...look, seated: true }), 0.45), x + side * 0.94, 0.03, z, (-side * Math.PI) / 2);
    root.add(guest); people.push({ guest, pose });
    // 正在咬的那個，漢堡在手上，不在桌上。
    if (pose === 'bite') hold(guest, food);
    const meal = at(makeFood(food), x + side * 0.22, 0.79, z); meal.scale.setScalar(pose === 'bite' ? 0 : 0.17);
    const fries = at(makeFood('sweetfries'), x + side * 0.1, 0.79, z - 0.28, i); fries.scale.setScalar(0.155);
    return [...booth, tileBox([1.05, 0.06, 1.05], [x, 0.74, z], WOOD), box([1.09, 0.03, 1.09], [x, 0.74, z], STEEL, 0), cyl(0.05, 0.05, 0.7, [x, 0.37, z], STEEL, 12), cyl(0.26, 0.28, 0.04, [x, 0.05, z], DARK, 20), box([0.6, 0.02, 0.44], [x + side * 0.2, 0.78, z - 0.08], AMBER, 0.008), meal, fries];
  });
  return { solid, people };
}

/* ---------- 牆上與角落 ---------- */
function decor(photos) {
  const poster = (id, text, z, bg, fg, wall) => {
    const art = print(1.25, 1.66, 300, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); halftone(c, 0, h * 0.5, w, h * 0.5, 'rgba(22,23,29,.28)', 20); c.fillStyle = INK; c.beginPath(); c.moveTo(0, h * 0.8); c.lineTo(w, h * 0.7); c.lineTo(w, h); c.lineTo(0, h); c.fill(); c.drawImage(photos.canvases[id], w * 0.02, h * 0.22, w * 0.96, w * 0.785); slam(c, text, w / 2, h * 0.13, h * 0.13, { fill: fg, edge: INK, width: 14, max: w * 0.9 }); slam(c, '現在就吃', w / 2, h * 0.88, h * 0.085, { fill: LIME }); });
    const s = Math.sign(wall); return [face(1.25, 1.66, art, [wall - s * 0.18, 2.18, z], -s * (Math.PI / 2)), box([0.05, 1.76, 1.35], [wall - s * 0.15, 2.18, z], DARK, 0)];
  };
  const bin = at(group(box([0.62, 1.05, 0.55], [0, 0.55, 0], COAL, 0.03), box([0.36, 0.16, 0.02], [0, 0.86, 0.28], INK, 0.01), face(0.5, 0.3, print(0.5, 0.3, 300, (c, w, h) => { c.fillStyle = LIME; c.fillRect(0, 0, w, h); slam(c, '吃完丟', w / 2, h * 0.54, h * 0.5, { fill: INK, tilt: 0 }); }), [0, 0.5, 0.281]), box([0.66, 0.05, 0.6], [0, 1.1, 0], WOOD, 0.01)), -8.45, 0, -1.0);
  const sticker = (text, x, z, bg, r = 0.6) => face(r * 2, r * 2, tex.decal(256, 256, (c) => { c.fillStyle = bg; c.beginPath(); c.arc(128, 128, 122, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.arc(128, 128, 106, 0, 7); c.stroke(); slam(c, text, 128, 132, 92, { fill: INK }); }), [x, 0.036, z], 0, -Math.PI / 2);
  const stickers = [sticker('取餐', 5.4, -8.6, CORAL), sticker('點餐', -5.35, -3.2, LIME), sticker('飲料', -7.1, -8.7, CYAN), sticker('沾醬', 6.55, -5, AMBER, 0.46)];
  const planter = [box([0.5, 0.62, 3.2], [-1.9, 0.35, -6.2], COAL, 0.03), tileBox([0.56, 0.05, 3.26], [-1.9, 0.68, -6.2], WOOD), ...Array.from({ length: 6 }, (_, i) => at(prop.plantPot(i + 60, i % 2 ? '#a9503a' : '#4f7470'), -1.9, 0.7, -7.5 + i * 0.52, i))];
  const arcade = at(group(box([0.8, 1.9, 0.8], [0, 0.96, 0], mat('#5b3f7d', { roughness: 0.5 }), 0.03), face(0.62, 0.5, glowMaterial(canvasTexture(248, 200, (c) => { c.fillStyle = '#10142a'; c.fillRect(0, 0, 248, 200); [CORAL, AMBER, LIME, CYAN].forEach((v, r) => { for (let i = 0; i < 6; i += 1) { c.fillStyle = v; c.fillRect(20 + i * 36, 40 + r * 22, 26, 13); } }); c.fillStyle = CREAM; c.fillRect(100, 178, 52, 9); c.fillStyle = PINK; c.fillRect(140, 146, 10, 10); }).texture, 1.1), [0, 1.42, 0.406]), box([0.76, 0.1, 0.34], [0, 1.02, 0.42], DARK, 0.02), ...[[-0.2, CORAL], [0.08, LIME], [0.24, CYAN]].map(([x, c]) => ball(0.035, [x, 1.08, 0.46], tube(c))), box([0.78, 0.24, 0.12], [0, 1.82, 0.38], tube(PINK), 0.01), face(0.76, 1.84, print(0.76, 1.84, 280, (c, w, h) => { c.fillStyle = '#4a2f73'; c.fillRect(0, 0, w, h); c.fillStyle = PINK; c.beginPath(); c.moveTo(0, h * 0.24); c.lineTo(w, h * 0.1); c.lineTo(w, h * 0.62); c.lineTo(0, h * 0.76); c.fill(); halftone(c, 0, h * 0.5, w, h * 0.5, 'rgba(16,20,42,.4)', 16); ['打', '漢', '堡'].forEach((t, i) => slam(c, t, w / 2, h * (0.22 + i * 0.25), w * 0.66, { fill: i === 1 ? LIME : CREAM, edge: INK, width: 14 })); }), [0.402, 0.96, 0], Math.PI / 2)), 8.3, 0, -8.6, -Math.PI / 2);
  const burger = at(prop.neonBurger(0.72), -8.8, 2.16, -8.1, Math.PI / 2); const strip = (y, c) => box([0.05, 0.05, 7.6], [-8.8, y, -7.4], tube(c), 0);
  return [...stickers, ...planter, bin, arcade, burger, strip(3.2, CORAL), ...poster('mushroom', '滿滿的菇', -3.0, CORAL, CREAM, -9), ...poster('softserve', '會化要快', -7.2, '#5b3f7d', AMBER, -9), ...poster('chicken', '大口咬', -2.2, AMBER, CREAM, 9), ...prop.posters([[1, 0, 2.3, 1.2, 0.03], [2, 0, 2.25, 1.1, -0.05]]).map((m, i) => { m.position.set(8.86, 2.3, -6.9 - i * 0.86); m.rotation.y = -Math.PI / 2; return m; }), at(prop.plantPot(3, '#a9503a'), 8.4, 0.03, -0.75), at(prop.plantPot(9), -8.45, 0.03, -2.2)];
}

const CREW = [{ x: -1.8, z: -10.95, skin: '#f0c4a2' }, { x: 0.8, z: -10.95, skin: '#d49a72', hair: '#1f1d26' }, { x: 4.05, z: -10.95, sex: 'f', style: 'bun', hair: '#4a2f3a' }, { x: 2.6, z: -12.2, sex: 'f', style: 'tail', hair: '#c9793a', runner: true }];
function crew(root) {
  return CREW.map(({ x, z, runner, ...look }) => {
    const p = at(makePerson({ ...look, top: { kind: 'tee', color: CREAM, trim: CORAL, apron: CORAL }, bottom: { kind: 'pants', color: '#2f323d' }, hat: ['cap', INK, LIME] }), x, 0.03, z, runner ? Math.PI / 2 : 0);
    root.add(p);
    return { p, runner, dir: 1, wait: 0 };
  });
}
function moveCrew(c, dt) {
  if (!c.runner) { animatePerson(c.p, dt, 0, 'work'); return; }
  if (c.wait > 0) { c.wait -= dt; turnTo(c.p, Math.PI, dt * 0.6); animatePerson(c.p, dt, 0, 'work'); return; }
  c.p.position.x += c.dir * dt * 1.7;
  turnTo(c.p, (c.dir * Math.PI) / 2, dt);
  animatePerson(c.p, dt, 1.7, 'carry');
  if (c.p.position.x > 6.4 || c.p.position.x < -1) { c.dir = -c.dir; c.wait = 2.4; c.p.position.x = Math.max(-1, Math.min(6.4, c.p.position.x)); }
}
function numberBoard() {
  const { texture, redraw } = canvasTexture(440, 220, (c, w, h, number, ready) => {
    c.fillStyle = INK; c.fillRect(0, 0, w, h); if (ready) halftone(c, 0, 0, w, h, 'rgba(217,255,63,.25)', 16);
    slam(c, ready ? '請取餐' : '準備中', 110, 40, 46, { fill: ready ? LIME : '#8d93a5', tilt: 0 });
    c.font = '900 140px "Avenir Next Condensed","Impact",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ready ? LIME : CORAL; c.fillText(number ?? '---', w / 2, 142);
  });
  const screen = face(1.8, 0.9, glowMaterial(texture, 1.0), [7.75, 2.2, -9.72]); screen.userData.live = true;
  return { redraw, screen, solid: [box([1.94, 1.04, 0.12], [7.75, 2.2, -9.8], DARK, 0.02), box([0.08, 0.7, 0.08], [7.75, 1.36, -9.85], STEEL, 0)] };
}

export const INSIDE = [
  [-9.3, -8.85, -14, 0], [8.85, 9.3, -14, 0], [-3.2, 9, -14, -9.45], [-9, -3.2, -14, -10.25], [-7.05, -5.75, -5.35, -4.7], [-4.75, -3.45, -5.35, -4.7], [7.7, 9, -6.6, -3.4], [-4.5, -3.9, -4.7, -4.1],
  [-8.8, -8.1, -1.35, -0.6], [8.1, 8.8, -1.1, -0.4], [-8.7, -8.2, -2.5, -1.9], [7.8, 8.9, -9.1, -8.1], [-2.2, -1.6, -7.9, -4.5], ...GUESTS.map(({ x, z }) => [x - 1.42, x + 1.42, z - 0.64, z + 0.64]),
];

export function buildInterior(root, photos, room) {
  const seats = dining(root); const board = numberBoard();
  const solid = [...structure(room), ...menuBoards(photos), kiosk(-6.5, photos), kiosk(-4.2, photos), ...counter(), ...kitchen(), drinkBar(), sauceBar(), ...seats.solid, ...decor(photos), ...board.solid];
  const team = crew(root);
  const slow = at(makePerson({ sex: 'f', style: 'bob', hair: '#3a3f58', top: { kind: 'jacket', color: '#c65d8b', trim: LIME }, bottom: { kind: 'pants', color: '#4a4f66' }, extras: ['backpack'] }), -4.2, 0.03, -4.39, Math.PI);
  root.add(slow, board.screen);
  return { solid, setNumber: board.redraw, update: (dt) => { seats.people.forEach(({ guest, pose }) => animatePerson(guest, dt, 0, pose)); animatePerson(slow, dt, 0, 'touch'); team.forEach((c) => moveCrew(c, dt)); } };
}
