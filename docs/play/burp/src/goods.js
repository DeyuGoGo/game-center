// 街上店家的貨架：貼標籤的紙盒、罐頭，還有掛在洞洞板上的工具。
import * as THREE from 'three';
import { box, cyl, mesh, group, at, extrude, tileBox, canvasTexture } from './kit.js';
import { slam, pegboard, INK, LIME, CORAL, CREAM, CYAN, PINK, AMBER } from './textures.js';

// 每排四款，一家店用一到兩排；全部畫在同一張圖上，商品再多也只畫一次。
const LABELS = [
  ['螺絲', CORAL], ['燈泡', AMBER], ['膠帶', CYAN], ['油漆', PINK], ['鐵釘', '#8d93a3'], ['鎖頭', '#8a63d6'], ['砂紙', '#c98a4b'], ['水管', '#4a8fe0'],
  ['果醬', PINK], ['蜂蜜', AMBER], ['罐頭', '#5fae6a'], ['果汁', CORAL], ['電池', LIME], ['耳機', '#8a63d6'], ['卡帶', CYAN], ['遙控', '#8d93a3'],
];
export const STOCK = { goods: [0, 8], fruit: [8, 4], tv: [12, 4] };

const sheet = () => new THREE.MeshStandardMaterial({ roughness: 0.62, map: canvasTexture(512, 512, (c) => LABELS.forEach(([text, color], i) => {
  c.save(); c.translate((i % 4) * 128, Math.floor(i / 4) * 128); c.beginPath(); c.rect(0, 0, 128, 128); c.clip();
  c.fillStyle = color; c.fillRect(0, 0, 128, 128);
  c.fillStyle = INK; c.beginPath(); c.moveTo(0, 104); c.lineTo(128, 88); c.lineTo(128, 128); c.lineTo(0, 128); c.fill();
  slam(c, text, 64, 50, 52, { fill: CREAM, edge: INK, width: 11 });
  c.fillStyle = CREAM; c.fillRect(78, 102, 40, 18); c.fillStyle = INK; for (let k = 0; k < 7; k += 1) c.fillRect(82 + k * 5, 104, k % 3 ? 2 : 3, 14);
  c.fillStyle = color; c.fillRect(12, 112, 44, 7);
  c.restore();
})).texture });
let labels = null;
const cut = (geometry, i) => { const { uv } = geometry.attributes; for (let k = 0; k < uv.count; k += 1) uv.setXY(k, (uv.getX(k) + (i % 4)) / 4, 1 - (Math.floor(i / 4) + 1 - uv.getY(k)) / 4); return geometry; };
const sticker = (geometry, i, pos) => { labels = labels ?? sheet(); return mesh(cut(geometry, i), labels, pos); };

const carton = (i, w, h) => { const s = Math.min(w, h) * 0.94; return group(box([w, h, 0.3], [0, h / 2, 0], LABELS[i][1], 0.018), sticker(new THREE.PlaneGeometry(s, s), i, [0, h / 2, 0.153])); };
const tin = (i, r, h) => group(cyl(r, r, h, [0, h / 2, 0], '#aeb4c0', 14), sticker(new THREE.CylinderGeometry(r + 0.004, r + 0.004, h * 0.8, 10, 1, true, -Math.PI / 2, Math.PI), i, [0, h / 2, 0]));
// 一格貨：單盒、疊兩盒，或兩個罐頭。
const lot = (i, r) => {
  const kind = r();
  if (kind < 0.5) return [0.37, [carton(i, 0.34, 0.3 + r() * 0.22)]];
  if (kind < 0.75) return [0.43, [carton(i, 0.4, 0.25), at(carton(i, 0.36, 0.23), 0.01, 0.25, 0, r() * 0.24 - 0.12)]];
  return [0.47, [at(tin(i, 0.108, 0.27), -0.115, 0, 0.03), at(tin(i, 0.108, 0.27), 0.115, 0, 0), ...(r() > 0.5 ? [at(tin(i, 0.108, 0.25), 0, 0.27, 0.02)] : [])]];
};
export function shelfRow(w, y, z, rnd, [first, count]) {
  const out = [box([w - 1.4, 0.06, 0.5], [0, y, z], '#7d5b41', 0.01), box([w - 1.4, 0.05, 0.02], [0, y, z + 0.26], CREAM, 0)];
  let x = -w / 2 + 0.95; let i = first + Math.floor(rnd() * count);
  while (x < w / 2 - 1.2) {
    // 同款會連著擺兩三份，偶爾空一格。
    if (rnd() < 0.42) i = first + Math.floor(rnd() * count);
    const [wide, things] = lot(i, rnd);
    if (rnd() > 0.05) out.push(at(group(...things), x + wide / 2, y + 0.03, z + 0.03));
    x += wide;
  }
  return out;
}

const STEEL = '#b9c0cc';
const TOOLS = [
  () => [cyl(0.018, 0.022, 0.36, [0, -0.06, 0], '#c98a4b', 8), box([0.19, 0.06, 0.06], [0.01, 0.13, 0], STEEL, 0.015), box([0.05, 0.075, 0.075], [0.1, 0.13, 0], '#7d8492', 0.012)],
  () => [box([0.045, 0.32, 0.02], [0, -0.04, 0], STEEL, 0.008), mesh(new THREE.TorusGeometry(0.045, 0.02, 6, 14), STEEL, [0, -0.2, 0]), mesh(new THREE.TorusGeometry(0.055, 0.022, 6, 12, 4.4), STEEL, [0, 0.16, 0])],
  () => [extrude([[-0.2, -0.02], [0.22, 0.03], [0.22, 0.07], [-0.2, 0.12]], 0.012, STEEL, { bevel: 0.002 }), box([0.13, 0.17, 0.035], [-0.24, 0.04, 0], CORAL, 0.02)],
  () => [cyl(0.026, 0.02, 0.15, [0, 0.1, 0], AMBER, 8), cyl(0.009, 0.009, 0.2, [0, -0.07, 0], STEEL, 6)],
  () => [mesh(new THREE.TorusGeometry(0.12, 0.028, 8, 20), '#4a8fe0', [0, 0, 0]), mesh(new THREE.TorusGeometry(0.1, 0.028, 8, 20), '#3b74ba', [0.015, -0.02, 0.05])],
  () => [cyl(0.09, 0.09, 0.075, [0, 0, 0], LIME, 18), cyl(0.045, 0.045, 0.08, [0, 0, 0], INK, 14)].map((m) => { m.rotation.x = Math.PI / 2; return m; }),
];
// 洞洞板掛工具：同一種連掛兩支。
export function toolWall(w, y, z) {
  const board = tileBox([w - 1.6, 0.84, 0.04], [0, y, z], pegboard());
  const n = Math.floor((w - 2.2) / 0.36);
  return [board, box([w - 1.5, 0.05, 0.07], [0, y + 0.44, z], INK, 0.01), box([w - 1.5, 0.05, 0.07], [0, y - 0.44, z], INK, 0.01),
    ...Array.from({ length: n * 2 }, (_, i) => at(group(...TOOLS[(Math.floor((i % n) / 2) + (i < n ? 0 : 3)) % TOOLS.length]()), -((n - 1) * 0.36) / 2 + (i % n) * 0.36, y + (i < n ? 0.2 : -0.2), z + 0.06))];
}
