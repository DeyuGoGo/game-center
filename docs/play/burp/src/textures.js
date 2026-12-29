// 程式畫的表面：柏油、地磚、牆面、海報與塗鴉。筆觸偏大塊、顏色偏灰，讓人物和招牌跳出來。
import * as THREE from 'three';
import { canvasTexture, seeded, FONT } from './kit.js';

export const INK = '#16171d'; export const LIME = '#d9ff3f'; export const CORAL = '#ff6a3d'; export const CREAM = '#f7f1e3'; export const CYAN = '#3fd3ea'; export const PINK = '#ff5a92'; export const AMBER = '#ffc22e';

const tiled = (size, draw, [rx, ry], extra = {}) => {
  const { texture } = canvasTexture(size, size, draw);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(rx, ry);
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.92, ...extra });
};
// 大塊不規則筆觸；重複畫在九宮格位置，接縫才不會露出來。
const dabs = (c, w, h, n, colors, r, [min, max], squash = 0.6) => {
  for (let i = 0; i < n; i += 1) {
    const x = r() * w; const y = r() * h; const s = min + r() * (max - min); const a = r() * 3;
    const shape = Array.from({ length: 9 }, (_, k) => { const t = (k / 9) * Math.PI * 2; const d = s * (0.6 + r() * 0.5); return [Math.cos(t) * d, Math.sin(t) * d * squash]; });
    c.fillStyle = colors[Math.floor(r() * colors.length)];
    [-w, 0, w].forEach((dx) => [-h, 0, h].forEach((dy) => { c.save(); c.translate(x + dx, y + dy); c.rotate(a); c.beginPath(); shape.forEach(([px, py], k) => (k ? c.lineTo(px, py) : c.moveTo(px, py))); c.fill(); c.restore(); }));
  }
};
// 斜體粗字：招牌、海報和塗鴉都用這一套。
export function slam(c, text, x, y, size, { fill = CREAM, edge, width = size * 0.12, drop, skew = -0.16, tilt = -0.06, max, align = 'center', weight = 900 } = {}) {
  c.save();
  c.translate(x, y); c.transform(1, tilt, skew, 1, 0, 0);
  c.font = `${weight} ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (drop) { c.fillStyle = drop; c.strokeStyle = drop; c.lineWidth = width; c.strokeText(text, size * 0.07, size * 0.09, max); c.fillText(text, size * 0.07, size * 0.09, max); }
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.strokeText(text, 0, 0, max); }
  c.fillStyle = fill; c.fillText(text, 0, 0, max);
  c.restore();
}
export const halftone = (c, x, y, w, h, color, step = 12, dir = 1) => {
  c.fillStyle = color;
  for (let j = 0; j * step < h; j += 1) for (let i = 0; i * step < w; i += 1) { const t = dir > 0 ? i * step / w : 1 - i * step / w; c.beginPath(); c.arc(x + i * step + (j % 2) * step * 0.5, y + j * step, step * 0.46 * t, 0, 7); c.fill(); }
};
export const hazard = (c, x, y, w, h, step = 40, a = AMBER, b = INK) => {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = a; c.fillRect(x, y, w, h); c.fillStyle = b;
  for (let i = -h; i < w + h; i += step) { c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + step / 2, y + h); c.lineTo(x + i + step / 2 + h, y); c.lineTo(x + i + h, y); c.fill(); }
  c.restore();
};
const poly = (c, color, pts) => { c.fillStyle = color; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill(); };

/* ---------- 地面 ---------- */
export const asphalt = (rx, ry) => tiled(1024, (c, w, h) => {
  const r = seeded(4);
  c.fillStyle = '#50545f'; c.fillRect(0, 0, w, h);
  dabs(c, w, h, 34, ['rgba(38,40,52,.16)', 'rgba(122,126,136,.12)', 'rgba(64,70,86,.2)'], r, [70, 230], 0.45);
  dabs(c, w, h, 260, ['rgba(30,32,42,.16)', 'rgba(150,152,158,.12)'], r, [4, 15], 0.6);
  c.strokeStyle = 'rgba(30,31,40,.75)'; c.lineCap = 'round';
  for (let i = 0; i < 5; i += 1) {
    let x = 150 + r() * 600; let y = 150 + r() * 600; c.lineWidth = 2 + r() * 5;
    c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 7; k += 1) { x += (r() - 0.35) * 60; y += (r() - 0.5) * 70; c.lineTo(x, y); }
    c.stroke();
  }
}, [rx, ry]);

export const slabs = (rx, ry, base = [30, 5, 55]) => tiled(1024, (c, w, h) => {
  const r = seeded(9); const [hue, sat, light] = base;
  c.fillStyle = `hsl(${hue + 200} 7% ${light - 11}%)`; c.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y += 1) for (let x = -1; x < 4; x += 1) {
    const px = x * 256 + (y % 2) * 128; const tone = seeded(y * 31 + ((x + 4) % 4) * 7 + 3)();
    c.fillStyle = `hsl(${hue + tone * 14} ${sat + tone * 4}% ${light + tone * 8 - 3}%)`; c.fillRect(px + 3, y * 128 + 3, 250, 122);
    c.fillStyle = 'rgba(255,250,240,.2)'; c.fillRect(px + 3, y * 128 + 3, 250, 5); c.fillRect(px + 3, y * 128 + 3, 4, 122);
    c.fillStyle = 'rgba(30,26,44,.09)'; c.fillRect(px + 3, y * 128 + 119, 250, 6);
  }
  dabs(c, w, h, 24, ['rgba(60,52,70,.1)', 'rgba(255,248,235,.08)'], r, [40, 130]);
  dabs(c, w, h, 90, ['rgba(50,44,60,.22)', 'rgba(250,240,225,.16)'], r, [3, 9]);
}, [rx, ry]);

export const lawn = (rx, ry) => tiled(1024, (c, w, h) => {
  const r = seeded(21);
  c.fillStyle = '#6d9a4a'; c.fillRect(0, 0, w, h);
  dabs(c, w, h, 46, ['rgba(74,122,62,.5)', 'rgba(150,176,84,.34)', 'rgba(94,142,66,.5)'], r, [50, 170], 0.5);
  for (let i = 0; i < 1500; i += 1) { const x = r() * w; const y = r() * h; c.strokeStyle = r() < 0.5 ? 'rgba(52,96,52,.5)' : 'rgba(176,200,100,.45)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 8, y - 7 - r() * 8); c.stroke(); }
}, [rx, ry], { roughness: 1 });

export const checker = (rx, ry, a = '#3a3c47', b = '#e9e0cf') => tiled(1024, (c, w, h) => {
  const r = seeded(12);
  for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) {
    c.fillStyle = (x + y) % 2 ? a : b; c.fillRect(x * 128, y * 128, 128, 128);
    c.fillStyle = `rgba(${(x + y) % 2 ? '255,255,255' : '90,70,90'},${0.02 + r() * 0.05})`; c.fillRect(x * 128, y * 128, 128, 128);
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x * 128 + 2, y * 128 + 2, 124, 4);
    c.strokeStyle = 'rgba(20,20,30,.2)'; c.lineWidth = 3; c.strokeRect(x * 128, y * 128, 128, 128);
  }
  dabs(c, w, h, 26, ['rgba(255,255,255,.07)', 'rgba(60,40,70,.07)'], r, [40, 150], 0.4);
}, [rx, ry], { roughness: 0.26 });

export const roadPaint = (color = 'rgba(244,240,228,.95)') => {
  const { texture } = canvasTexture(512, 512, (c, w, h) => {
    const r = seeded(6);
    c.fillStyle = color; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-out';
    dabs(c, w, h, 90, ['rgba(0,0,0,.5)', 'rgba(0,0,0,.28)', 'rgba(0,0,0,.8)'], r, [3, 17], 0.4);
    dabs(c, w, h, 12, ['rgba(0,0,0,.16)'], r, [40, 110], 0.4);
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.45, 0.45);
  return new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
};
// 單張貼花：畫什麼就貼什麼，貼在路面或牆上。
export const decal = (w, h, draw, extra = {}) => new THREE.MeshStandardMaterial({ map: canvasTexture(w, h, draw).texture, transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, ...extra });

/* ---------- 畫上去的光澤：金屬、玻璃桶、皮椅 ---------- */
const bands = (c, w, h, list) => list.forEach(([x, wide, color]) => { c.fillStyle = color; c.fillRect(x * w, 0, wide * w, h); });
// 直向亮帶包在圓柱上，看起來就是不鏽鋼。
export const steel = (tone = '#b4bac7') => tiled(256, (c, w, h) => {
  const r = seeded(31); c.fillStyle = tone; c.fillRect(0, 0, w, h);
  bands(c, w, h, [[0.05, 0.1, 'rgba(255,255,255,.5)'], [0.18, 0.025, 'rgba(255,255,255,.4)'], [0.28, 0.17, 'rgba(44,50,78,.34)'], [0.52, 0.075, 'rgba(255,255,255,.68)'], [0.63, 0.02, 'rgba(255,255,255,.4)'], [0.74, 0.17, 'rgba(44,50,78,.4)'], [0.95, 0.05, 'rgba(255,255,255,.24)']]);
  for (let i = 0; i < 80; i += 1) { c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '40,44,66'},${r() * 0.1})`; c.fillRect(0, r() * h, w, 1 + r() * 2); }
}, [1, 1], { roughness: 0.35 });
// 飲料桶：上面留一截空氣，液面浮著冰塊。
export const tank = (tone) => tiled(256, (c, w, h) => {
  const r = seeded(tone.length + tone.charCodeAt(2)); c.fillStyle = tone; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,.62)'; c.fillRect(0, 0, w, h * 0.2); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(0, h * 0.2, w, 6); c.fillStyle = 'rgba(40,16,30,.22)'; c.fillRect(0, h * 0.84, w, h * 0.16);
  for (let i = 0; i < 13; i += 1) { c.save(); c.translate(i * 20 + r() * 8, h * 0.21 + r() * 26); c.rotate(r() * 2); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.roundRect(-10, -10, 20, 20, 4); c.fill(); c.restore(); }
  for (let i = 0; i < 24; i += 1) { c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(r() * w, h * (0.4 + r() * 0.5), 1.5 + r() * 3, 0, 7); c.fill(); }
  bands(c, w, h, [[0.07, 0.05, 'rgba(255,255,255,.55)'], [0.3, 0.16, 'rgba(40,16,30,.2)'], [0.55, 0.085, 'rgba(255,255,255,.6)'], [0.67, 0.02, 'rgba(255,255,255,.45)'], [0.8, 0.14, 'rgba(40,16,30,.22)']]);
}, [1, 1], { roughness: 0.2 });
// 一條一條鼓起來的皮椅。
export const tufted = (tone) => tiled(256, (c, w, h) => {
  c.fillStyle = tone; c.fillRect(0, 0, w, h);
  const k = w / 5;
  for (let i = 0; i < 5; i += 1) { const g = c.createLinearGradient(i * k, 0, (i + 1) * k, 0); [[0, 'rgba(60,10,20,.5)'], [0.1, 'rgba(60,10,20,.1)'], [0.3, 'rgba(255,220,190,.34)'], [0.5, 'rgba(255,220,190,0)'], [0.86, 'rgba(60,10,20,.12)'], [1, 'rgba(60,10,20,.5)']].forEach((s) => g.addColorStop(...s)); c.fillStyle = g; c.fillRect(i * k, 0, k, h); }
}, [1, 1], { roughness: 0.4 });

/* ---------- 牆面 ---------- */
export const wallTiles = (color, grout, rx, ry) => tiled(512, (c) => {
  const r = seeded(5);
  c.fillStyle = grout; c.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 8; y += 1) for (let x = -1; x < 4; x += 1) {
    const px = x * 128 + (y % 2) * 64; const v = seeded(y * 13 + ((x + 4) % 4) * 5)();
    c.fillStyle = color; c.fillRect(px + 3, y * 64 + 3, 122, 58);
    c.fillStyle = `rgba(${v > 0.5 ? '255,255,255' : '40,20,60'},${v * 0.09})`; c.fillRect(px + 3, y * 64 + 3, 122, 58);
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(px + 3, y * 64 + 3, 122, 4);
  }
  dabs(c, 512, 512, 8, ['rgba(60,40,70,.05)'], r, [40, 120]);
}, [rx, ry], { roughness: 0.4 });

export const wood = (base, dark, rx = 1, ry = 1) => tiled(512, (c, w, h) => {
  const r = seeded(17);
  c.fillStyle = base; c.fillRect(0, 0, w, h); c.strokeStyle = dark;
  for (let i = 0; i < 46; i += 1) { const y = r() * h; c.globalAlpha = 0.1 + r() * 0.24; c.lineWidth = 1.5 + r() * 4; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 24, w * 0.7, y + (r() - 0.5) * 24, w, y); c.stroke(); }
  c.globalAlpha = 0.75; c.lineWidth = 4;
  [0, 128, 256, 384].forEach((y) => { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); });
}, [rx, ry], { roughness: 0.7 });

export const pegboard = () => tiled(128, (c) => {
  c.fillStyle = '#cfa56c'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#86623c';
  [32, 96].forEach((x) => [32, 96].forEach((y) => { c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }));
}, [5, 5]);
export const ribbed = (color, rx = 1, ry = 1, vertical = false) => tiled(256, (c) => {
  if (vertical) { c.translate(256, 0); c.rotate(Math.PI / 2); }
  for (let y = 0; y < 8; y += 1) {
    c.fillStyle = color; c.fillRect(0, y * 32, 256, 32);
    c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(0, y * 32 + 2, 256, 6);
    c.fillStyle = 'rgba(20,16,34,.24)'; c.fillRect(0, y * 32 + 20, 256, 9); c.fillStyle = 'rgba(20,16,34,.5)'; c.fillRect(0, y * 32 + 29, 256, 3);
  }
}, [rx, ry], { roughness: 0.55 });

const COURSES = {
  brick: { w: 0.24, h: 0.085, gap: 0.012, vary: 7 }, tile: { w: 0.13, h: 0.065, gap: 0.008, vary: 4 }, panel: { w: 1.5, h: 1.1, gap: 0.03, vary: 3 },
};
// 每棟樓一張專屬牆面：磚縫、筆觸、窗下水痕、剝落、色帶與噴漆字。
export function facade(w, h, { hue, sat, light, kind = 'tile', seed = 1, band, drips = [], mark }) {
  const k = 104; const { texture } = canvasTexture(Math.round(w * k), Math.round(h * k), (c, cw, ch) => {
    const r = seeded(seed); const g = COURSES[kind];
    c.fillStyle = `hsl(${hue} ${sat * 0.8}% ${light - 13}%)`; c.fillRect(0, 0, cw, ch);
    for (let y = 0; y * g.h < h; y += 1) for (let x = -1; x * g.w < w; x += 1) {
      const v = r() * 2 - 1; c.fillStyle = `hsl(${hue + v * 5} ${sat + v * 3}% ${light + v * g.vary * 0.5}%)`;
      c.fillRect((x * g.w + (y % 2) * g.w * 0.5) * k, y * g.h * k, (g.w - g.gap) * k, (g.h - g.gap) * k);
    }
    dabs(c, cw, ch, 26, [`hsla(${hue + 25},30%,${light + 14}%,.13)`, `hsla(${hue + 230},26%,${light - 24}%,.13)`], r, [70, 260], 0.5);
    if (band) { c.globalAlpha = 0.86; c.fillStyle = band; c.fillRect(0, ch - 3.05 * k, cw, 0.32 * k); c.fillRect(0, ch - 2.62 * k, cw, 0.1 * k); c.globalAlpha = 1; }
    drips.forEach(([x, y, dw]) => { for (let i = 0; i < 9; i += 1) { const px = (x + w / 2 + (r() - 0.5) * dw) * k; const len = (0.5 + r() * 1.5) * k; const s = c.createLinearGradient(0, ch - y * k, 0, ch - y * k + len); s.addColorStop(0, 'rgba(40,30,52,.34)'); s.addColorStop(1, 'rgba(40,30,52,0)'); c.fillStyle = s; c.fillRect(px, ch - y * k, 5 + r() * 12, len); } });
    const top = c.createLinearGradient(0, 0, 0, ch); top.addColorStop(0, 'rgba(255,246,226,.2)'); top.addColorStop(0.45, 'rgba(255,246,226,0)'); top.addColorStop(1, 'rgba(34,26,56,.32)'); c.fillStyle = top; c.fillRect(0, 0, cw, ch);
    if (mark) slam(c, mark[0], cw * mark[1], ch - mark[2] * k, mark[3] * k, { fill: mark[4], tilt: 0, skew: 0 });
  });
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.85 });
}

/* ---------- 海報：八張合成一張圖集 ---------- */
const POSTERS = [
  (c, w, h) => { c.fillStyle = CORAL; c.fillRect(0, 0, w, h); halftone(c, 0, h * 0.5, w, h * 0.5, 'rgba(255,220,120,.7)', 18); poly(c, INK, [[0, h * 0.62], [w, h * 0.5], [w, h * 0.8], [0, h * 0.92]]); slam(c, '嗝！', w * 0.5, h * 0.28, 150, { edge: INK, drop: INK }); slam(c, '吃飽才有力氣', w * 0.5, h * 0.71, 46, { fill: LIME, tilt: -0.11 }); },
  (c, w, h) => { c.fillStyle = INK; c.fillRect(0, 0, w, h); [CYAN, PINK, LIME].forEach((v, i) => { c.strokeStyle = v; c.lineWidth = 16; c.beginPath(); c.arc(w * 0.5, h * 0.46, 70 + i * 36, 0.5 + i, 5 + i); c.stroke(); }); slam(c, '夜貓樂團', w * 0.5, h * 0.46, 74, { edge: INK }); slam(c, '禮拜五 頂樓', w * 0.5, h * 0.84, 44, { fill: LIME }); },
  (c, w, h) => { c.fillStyle = AMBER; c.fillRect(0, 0, w, h); hazard(c, 0, 0, w, 46, 48); hazard(c, 0, h - 46, w, 46, 48); slam(c, '急徵', w * 0.5, h * 0.3, 130, { fill: INK }); slam(c, '跑腿的', w * 0.5, h * 0.55, 96, { fill: INK }); slam(c, '腳程快、嘴巴緊', w * 0.5, h * 0.77, 38, { fill: '#8c2b12' }); },
  (c, w, h) => { c.fillStyle = '#ece6d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a4e59'; c.beginPath(); c.ellipse(w * 0.5, h * 0.5, 96, 80, 0, 0, 7); c.fill(); poly(c, '#4a4e59', [[w * 0.26, h * 0.46], [w * 0.29, h * 0.24], [w * 0.46, h * 0.38]]); poly(c, '#4a4e59', [[w * 0.74, h * 0.46], [w * 0.71, h * 0.24], [w * 0.54, h * 0.38]]); c.fillStyle = LIME; [0.41, 0.59].forEach((x) => { c.beginPath(); c.ellipse(w * x, h * 0.48, 15, 20, 0, 0, 7); c.fill(); }); slam(c, '尋貓', w * 0.5, h * 0.13, 82, { fill: '#c5301c', tilt: 0, skew: 0 }); slam(c, '叫「大福」會回頭', w * 0.5, h * 0.82, 42, { fill: INK, tilt: 0, skew: 0 }); },
  (c, w, h) => { c.fillStyle = CYAN; c.fillRect(0, 0, w, h); poly(c, CREAM, [[0, h * 0.2], [w, h * 0.05], [w, h * 0.62], [0, h * 0.78]]); poly(c, PINK, [[0, h * 0.82], [w, h * 0.66], [w, h * 0.72], [0, h * 0.88]]); slam(c, '冰的', w * 0.5, h * 0.4, 150, { fill: INK, drop: 'rgba(63,211,234,.6)', tilt: -0.12 }); slam(c, '冬瓜檸檬 35', w * 0.52, h * 0.89, 46, { fill: INK }); },
  (c, w, h) => { c.fillStyle = '#5b3f7d'; c.fillRect(0, 0, w, h); halftone(c, 0, 0, w, h, 'rgba(255,90,146,.55)', 22, -1); slam(c, '本日', w * 0.36, h * 0.24, 96, { edge: INK }); slam(c, '芋頭派', w * 0.5, h * 0.5, 112, { fill: AMBER, edge: INK, drop: INK }); slam(c, '賣完就收', w * 0.6, h * 0.78, 60, { edge: INK }); },
  (c, w, h) => { c.fillStyle = '#d8d3c6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d0321e'; c.lineWidth = 26; c.beginPath(); c.arc(w / 2, h * 0.4, 112, 0, 7); c.moveTo(w / 2 - 78, h * 0.4 - 78); c.lineTo(w / 2 + 78, h * 0.4 + 78); c.stroke(); slam(c, '勿停車', w * 0.5, h * 0.78, 92, { fill: '#d0321e', tilt: 0, skew: 0 }); },
  (c, w, h) => { c.fillStyle = LIME; c.fillRect(0, 0, w, h); poly(c, INK, [[0, 0], [w, 0], [w, h * 0.34], [0, h * 0.5]]); slam(c, '二手', w * 0.5, h * 0.23, 130, { fill: LIME }); slam(c, '唱片換漢堡', w * 0.5, h * 0.64, 68, { fill: INK }); halftone(c, 0, h * 0.78, w, h * 0.22, INK, 20); },
];
let atlas = null;
export function posterSheet() {
  if (atlas) return atlas;
  const [w, h] = [400, 540];
  const { texture } = canvasTexture(w * 4, h * 2, (c) => {
    const r = seeded(44);
    POSTERS.forEach((draw, i) => {
      c.save(); c.translate((i % 4) * w, Math.floor(i / 4) * h); c.beginPath(); c.rect(0, 0, w, h); c.clip(); draw(c, w, h);
      c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 3; [0.33, 0.66].forEach((t) => { c.beginPath(); c.moveTo(0, h * t); c.lineTo(w, h * t + 4); c.stroke(); });
      dabs(c, w, h, 8, ['rgba(40,30,50,.08)', 'rgba(255,250,235,.1)'], r, [30, 120]);
      c.restore();
    });
  });
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  atlas = { material, uv: (i) => [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 2, 1 / 4, 1 / 2] };
  return atlas;
}

/* ---------- 公園南側的塗鴉牆 ---------- */
const burger = (c, x, y, s) => {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = 9; c.strokeStyle = INK; c.lineJoin = 'round';
  const part = (color, draw) => { c.fillStyle = color; c.beginPath(); draw(); c.fill(); c.stroke(); };
  part('#e08a3a', () => c.roundRect(-120, 52, 240, 52, [10, 10, 40, 40])); part('#5b2f22', () => c.roundRect(-130, 14, 260, 44, 22));
  part('#8ec63f', () => { c.moveTo(-136, 8); for (let i = 0; i <= 8; i += 1) c.quadraticCurveTo(-136 + i * 34 - 17, i % 2 ? 40 : 28, -136 + i * 34, 8); c.lineTo(130, -10); c.lineTo(-130, -10); c.closePath(); });
  part(AMBER, () => { c.moveTo(-128, -10); c.lineTo(128, -10); c.lineTo(60, 26); c.lineTo(20, -2); c.closePath(); });
  part('#f0a04b', () => { c.moveTo(-126, -14); c.bezierCurveTo(-124, -140, 124, -140, 126, -14); c.closePath(); });
  c.fillStyle = CREAM; [[-62, -72], [-18, -98], [34, -88], [70, -58], [2, -60]].forEach(([a, b]) => { c.beginPath(); c.ellipse(a, b, 9, 6, a, 0, 7); c.fill(); });
  c.fillStyle = INK; [-44, 44].forEach((a) => { c.beginPath(); c.moveTo(a - 22, -46); c.lineTo(a + 22, -46 + (a > 0 ? -9 : 9) * -1); c.lineTo(a + 14, -26); c.lineTo(a - 14, -26); c.fill(); });
  c.restore();
};
const bubble = (c, x, y, r, color) => { c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = r * 0.14; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.13, -0.6, 0, 7); c.fill(); };
export function mural() {
  const { texture } = canvasTexture(4096, 640, (c, w, h) => {
    const r = seeded(70);
    c.fillStyle = '#7b7a85'; c.fillRect(0, 0, w, h); dabs(c, w, h, 40, ['rgba(50,46,66,.2)', 'rgba(200,196,200,.14)'], r, [60, 240]);
    poly(c, '#2b2e3f', [[260, 0], [1720, 0], [1520, h], [60, h]]); poly(c, CORAL, [[620, 0], [1500, 0], [1330, h], [420, h]]); halftone(c, 560, 0, 720, h, 'rgba(255,214,90,.75)', 30);
    burger(c, 980, 380, 2.05); [[1290, 200, 44, CYAN], [1370, 118, 30, LIME], [1428, 60, 20, CREAM]].forEach((b) => bubble(c, ...b));
    slam(c, '嗝！', 1660, 300, 330, { fill: LIME, edge: INK, drop: INK, width: 44 });
    poly(c, CYAN, [[2020, 0], [2260, 0], [2080, h], [1840, h]]); poly(c, '#33284f', [[2260, 0], [3180, 0], [3000, h], [2080, h]]);
    [PINK, AMBER, CYAN].forEach((v, i) => { c.strokeStyle = v; c.lineWidth = 34; c.beginPath(); c.arc(2620, h + 60, 250 + i * 88, Math.PI, 0); c.stroke(); });
    slam(c, '走路看車', 2640, 420, 190, { fill: CREAM, edge: INK, drop: PINK, width: 34 });
    poly(c, LIME, [[3240, 0], [3860, 0], [3700, h], [3080, h]]); halftone(c, 3160, h * 0.55, 560, h * 0.45, INK, 30, -1);
    c.fillStyle = INK; c.beginPath(); c.ellipse(3440, 380, 170, 150, 0, 0, 7); c.fill(); poly(c, INK, [[3282, 330], [3300, 120], [3440, 250]]); poly(c, INK, [[3598, 330], [3580, 120], [3440, 250]]);
    c.fillStyle = CORAL; [3380, 3500].forEach((x) => { c.beginPath(); c.ellipse(x, 360, 26, 40, 0, 0, 7); c.fill(); }); c.strokeStyle = CORAL; c.lineWidth = 12; c.beginPath(); c.moveTo(3400, 440); c.quadraticCurveTo(3420, 470, 3440, 440); c.quadraticCurveTo(3460, 470, 3480, 440); c.stroke();
    slam(c, '吃飽沒', 3890, 300, 130, { fill: CREAM, edge: INK, tilt: -0.1 }); slam(c, 'GEGE', 150, 250, 130, { fill: PINK, edge: INK }); slam(c, '到此一遊', 200, 520, 60, { fill: CREAM });
    dabs(c, w, h, 60, ['rgba(120,118,130,.22)', 'rgba(60,54,74,.12)'], r, [16, 90]);
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0.6, 'rgba(30,24,50,0)'); g.addColorStop(1, 'rgba(30,24,50,.5)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 });
}
