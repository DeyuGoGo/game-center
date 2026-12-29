// 星奈制服的布料：全部用畫布畫，一塊布一張圖。
import * as THREE from 'three';
import { canvasTexture } from './kit.js';
import { figureMaterial } from './toon.js';

export const NAVY = '#2c2659'; export const LAPEL = '#3a3170'; export const WHITE = '#fbf8fd'; export const GOLD = '#f6bd3a'; export const RED = '#cc2434';
const SEAM = '#17163c'; const SHADE = 'rgba(16,12,44,.46)'; const LIT = 'rgba(122,112,196,.26)';

// 一道皺褶：從受力點往外變細的深色塊，旁邊貼一條細亮邊。
export function fold(c, [x0, y0], [x1, y1], bow, width, dark = SHADE, lit = LIT) {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1; const [nx, ny] = [-(y1 - y0) / l, (x1 - x0) / l]; const [mx, my] = [(x0 + x1) / 2 + nx * bow, (y0 + y1) / 2 + ny * bow];
  const blade = (off, w, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(x0 + nx * off, y0 + ny * off); c.quadraticCurveTo(mx + nx * (off + w), my + ny * (off + w), x1, y1); c.quadraticCurveTo(mx + nx * (off - w * 0.3), my + ny * (off - w * 0.3), x0 + nx * off, y0 + ny * off); c.fill(); };
  blade(0, width, dark); blade(-width * 0.3, width * 0.2, lit);
}
// 斜紋織紋：遠看只是布的質感，近看才看得到線。
export function twill(c, w, h, step, color) { c.strokeStyle = color; c.lineWidth = step * 0.36; c.beginPath(); for (let x = -h; x < w; x += step) { c.moveTo(x, h); c.lineTo(x + h, 0); } c.stroke(); }
export function stitch(c, pts, color = 'rgba(150,140,216,.7)', wide = 2.4) { c.save(); c.strokeStyle = color; c.lineWidth = wide; c.setLineDash([9, 6]); c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); c.restore(); }
export const fade = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, v]) => g.addColorStop(t, v)); return g; };

// 校徽：盾形外框、三對葉子，底下一條緞帶。
function crest(c, x, y) {
  c.save(); c.translate(x, y); c.strokeStyle = GOLD; c.fillStyle = GOLD; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, -62); c.bezierCurveTo(16, -48, 34, -46, 44, -48); c.bezierCurveTo(50, 4, 34, 38, 0, 56); c.bezierCurveTo(-34, 38, -50, 4, -44, -48); c.bezierCurveTo(-34, -46, -16, -48, 0, -62); c.stroke();
  c.lineWidth = 5; c.beginPath(); c.moveTo(0, 38); c.lineTo(0, -14); c.stroke();
  [-1, 1].forEach((s) => [[22, 24], [4, 25], [-13, 20]].forEach(([h, l]) => { c.beginPath(); c.moveTo(0, h); c.quadraticCurveTo(s * l * 0.9, h - 4, s * l, h - 20); c.quadraticCurveTo(s * l * 0.2, h - 18, 0, h); c.fill(); }));
  c.beginPath(); for (let i = 0; i < 10; i += 1) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const r = i % 2 ? 5 : 12; c.lineTo(Math.cos(a) * r, -32 + Math.sin(a) * r); } c.fill();
  c.lineWidth = 9; c.beginPath(); c.moveTo(-44, 70); c.quadraticCurveTo(0, 90, 44, 70); c.stroke();
  c.restore();
}
function drawBlazer(ctx, W, H) {
  const c = ctx; const [w, h] = [2048, 1024]; c.save(); c.scale(W / w, H / h);
  const X = (m) => w / 2 + m * (w / 0.86); const Y = (y) => ((1.303 - y) / 0.448) * h; const at = (list) => list.map(([x, y]) => [X(x), Y(y)]);
  const poly = (fill, pts, line, wide = 5) => { c.beginPath(); at(pts).forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fillStyle = fill; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = wide; c.stroke(); } };
  const line = (pts, color = SEAM, wide = 5) => { c.strokeStyle = color; c.lineWidth = wide; c.beginPath(); at(pts).forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); };
  const crease = (a, b, bow, width, ...o) => fold(c, ...at([a, b]), bow, width, ...o);
  c.lineJoin = c.lineCap = 'round'; c.fillStyle = fade(c, 0, 0, 0, h, [[0, '#332c66'], [0.4, NAVY], [0.8, '#282252'], [1, '#231d4a']]); c.fillRect(0, 0, w, h);
  // 腰側和腋下壓暗，胸口最亮，腰身才立體
  [-1, 1].forEach((s) => { const x = X(s * 0.2); c.fillStyle = fade(c, x - 150, 0, x + 150, 0, [[0, 'rgba(18,14,48,0)'], [0.5, 'rgba(18,14,48,.42)'], [1, 'rgba(18,14,48,0)']]); c.fillRect(x - 150, 0, 300, h); });
  twill(c, w, h, 7, 'rgba(120,110,190,.1)');
  // 襯衫
  poly(WHITE, [[-0.062, 1.31], [0.062, 1.31], [0.004, 1.082], [-0.004, 1.082]]);
  poly('#e3daee', [[-0.062, 1.31], [-0.034, 1.31], [-0.004, 1.082]]); poly('#eee7f5', [[0.062, 1.31], [0.044, 1.31], [0.003, 1.09]]);
  [[-0.03, 1.27, -0.008, 1.2], [0.034, 1.25, 0.014, 1.17], [-0.02, 1.22, -0.008, 1.14]].forEach(([a, b, d, e]) => crease([a, b], [d, e], 10, 16, 'rgba(178,164,206,.55)', 'rgba(255,255,255,.9)'));
  [-0.0085, 0.0085].forEach((x) => line([[x, 1.27], [x * 0.4, 1.1]], '#cdc2dd', 2.6));
  [1.222, 1.178, 1.134].forEach((y) => { c.fillStyle = '#b9adcd'; c.beginPath(); c.arc(X(0.0) + 1, Y(y) + 2, 8, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(X(0.0), Y(y), 6.4, 0, 7); c.fill(); });
  // 翻領：底下先壓一道影子，領面往外漸亮，邊緣一條細亮線加車線
  [-1, 1].forEach((s) => {
    const lapel = [[0.05, 1.31], [0.084, 1.272], [0.062, 1.246], [0.081, 1.23], [0.004, 1.076], [0.0, 1.09]].map(([x, y]) => [s * x, y]);
    c.save(); c.shadowColor = 'rgba(8,6,30,.8)'; c.shadowBlur = 26; c.shadowOffsetY = 12; poly(LAPEL, lapel); c.restore();
    poly(fade(c, X(0), 0, X(s * 0.084), 0, [[0, '#2f2862'], [0.55, LAPEL], [1, '#4b4288']]), lapel, SEAM);
    line([[s * 0.0785, 1.2285], [s * 0.0075, 1.086]], 'rgba(148,138,222,.75)', 3); stitch(c, at([[s * 0.0705, 1.2265], [s * 0.0075, 1.1]]));
    line([[s * 0.041, 1.262], [s * 0.062, 1.246]], SEAM, 4); line([[s * 0.054, 1.226], [s * 0.066, 1.231]], 'rgba(150,140,216,.8)', 3);
  });
  // 前襟、公主線、袋蓋
  line([[0.002, 1.08], [0.006, 0.93], [0.03, 0.85]]); line([[0.0045, 1.075], [0.0085, 0.93], [0.032, 0.852]], 'rgba(130,120,204,.6)', 2.6); stitch(c, at([[0.0095, 1.07], [0.0135, 0.93], [0.037, 0.855]]));
  [-1, 1].forEach((s) => {
    line([[s * 0.085, 1.15], [s * 0.086, 1.08], [s * 0.09, 0.98], [s * 0.098, 0.85]], SEAM, 4); line([[s * 0.0868, 1.15], [s * 0.0878, 1.08], [s * 0.0918, 0.98], [s * 0.0998, 0.85]], 'rgba(120,110,194,.4)', 2.4);
    c.save(); c.shadowColor = 'rgba(8,6,30,.75)'; c.shadowBlur = 14; c.shadowOffsetY = 9; poly('#2f285f', [[s * 0.052, 0.946], [s * 0.117, 0.952], [s * 0.116, 0.929], [s * 0.053, 0.923]], SEAM, 4); c.restore();
    line([[s * 0.054, 0.9445], [s * 0.115, 0.95]], 'rgba(140,130,212,.6)', 2.6); stitch(c, at([[s * 0.056, 0.9285], [s * 0.1135, 0.934]]));
    // 扣子拉扯與腰部的皺褶
    [[0.012, 1.05, 0.088, 1.086, -24, 30], [0.014, 0.986, 0.08, 1.012, -14, 20], [0.205, 1.075, 0.095, 1.03, 34, 52], [0.208, 1.02, 0.115, 0.985, 26, 40], [0.205, 1.185, 0.12, 1.21, -30, 40], [0.15, 0.853, 0.118, 0.965, 18, 34], [0.24, 1.07, 0.35, 1.045, -30, 50], [0.31, 0.853, 0.28, 0.98, 20, 36], [0.37, 1.24, 0.29, 1.14, 26, 40]].forEach(([a, b, d, e, bow, wide]) => crease([s * a, b], [s * d, e], s * bow, wide));
  });
  line([[0.43, 1.3], [0.43, 0.85]]); line([[-0.43, 1.3], [-0.43, 0.85]]);
  stitch(c, [[0, h - 16], [w, h - 16]]); c.fillStyle = 'rgba(10,8,34,.5)'; c.fillRect(0, h - 6, w, 6);
  c.save(); c.shadowColor = 'rgba(8,6,30,.8)'; c.shadowBlur = 5; c.shadowOffsetY = 4; crest(c, X(0.094), Y(1.184)); c.restore();
  c.restore();
}
// 袖子：肘彎的折痕集中在內側，袖口有兩道車線。
function drawSleeve(c, w, h) {
  c.fillStyle = fade(c, 0, 0, 0, h, [[0, '#352e69'], [0.35, NAVY], [1, '#262050']]); c.fillRect(0, 0, w, h); twill(c, w, h, 7, 'rgba(120,110,190,.1)');
  [0.25, 0.75].forEach((u) => { c.fillStyle = 'rgba(16,12,44,.75)'; c.fillRect(u * w - 2, 0, 4, h); c.fillStyle = 'rgba(130,120,204,.35)'; c.fillRect(u * w + 3, 0, 2.4, h); });
  [[0.3, 0.47, 0.52, 0.43, -16, 30], [0.72, 0.49, 0.5, 0.455, 18, 32], [0.3, 0.55, 0.47, 0.58, 14, 26], [0.7, 0.57, 0.55, 0.61, -14, 24], [0.05, 0.5, 0.24, 0.47, -14, 26], [0.96, 0.53, 0.78, 0.5, 14, 26], [0.36, 0.1, 0.5, 0.24, 16, 30], [0.66, 0.08, 0.56, 0.2, -14, 24], [0.35, 0.86, 0.5, 0.8, -12, 22], [0.68, 0.84, 0.58, 0.77, 12, 20], [0.12, 0.14, 0.04, 0.3, 14, 24], [0.88, 0.16, 0.95, 0.3, -14, 24]].forEach(([a, b, d, e, bow, wide]) => fold(c, [a * w, b * h], [d * w, e * h], bow, wide));
  [h - 12, h - 84].forEach((y) => stitch(c, [[0, y], [w, y]])); c.fillStyle = 'rgba(14,10,40,.8)'; c.fillRect(0, h - 78, w, 4); c.fillStyle = 'rgba(130,120,204,.4)'; c.fillRect(0, h - 73, w, 2.4);
}
// 百褶裙：格紋上再壓每一褶的明暗。
const PLEATS = 24;
function drawSkirt(c, w, h) {
  c.fillStyle = '#d02a38'; c.fillRect(0, 0, w, h); const cell = w / 12; const p = w / PLEATS;
  const bands = (draw) => { for (let i = 0; i < 12; i += 1) draw(i * cell, true); [0.02, 0.62].forEach((v) => draw(v * h, false)); };
  const bar = (v, size, across, color) => { c.fillStyle = color; if (across) c.fillRect(v, 0, size, h); else c.fillRect(0, v, w, size); };
  bands((v, a) => { bar(v + cell * 0.12, cell * 0.24, a, 'rgba(34,24,62,.62)'); bar(v + cell * 0.62, cell * 0.09, a, 'rgba(34,24,62,.6)'); bar(v + cell * 0.78, cell * 0.05, a, 'rgba(24,60,62,.55)'); });
  bands((v, a) => { bar(v + cell * 0.235, cell * 0.016, a, 'rgba(255,214,120,.8)'); bar(v + cell * 0.5, cell * 0.02, a, 'rgba(255,242,238,.88)'); bar(v + cell * 0.9, cell * 0.012, a, 'rgba(255,242,238,.55)'); });
  twill(c, w, h, 6, 'rgba(60,8,30,.12)');
  for (let i = 0; i < PLEATS; i += 1) { const x = i * p; c.fillStyle = fade(c, x, 0, x + p, 0, [[0, 'rgba(46,8,40,.72)'], [0.16, 'rgba(46,8,40,.36)'], [0.42, 'rgba(46,8,40,0)'], [0.8, 'rgba(255,190,180,0)'], [0.96, 'rgba(255,196,186,.3)'], [1, 'rgba(255,214,206,.55)']]); c.fillRect(x, 0, p, h); }
  c.fillStyle = fade(c, 0, 0, 0, h * 0.3, [[0, 'rgba(36,8,40,.62)'], [1, 'rgba(36,8,40,0)']]); c.fillRect(0, 0, w, h * 0.3);
  stitch(c, [[0, h - 18], [w, h - 18]], 'rgba(255,190,186,.6)', 2.4); c.fillStyle = 'rgba(60,8,30,.55)'; c.fillRect(0, h - 5, w, 5);
}
// 過膝襪：正面撐開的地方透一點膚色，邊緣最深，小腿一道硬邊的亮。
function drawSock(c, w, h) {
  c.fillStyle = '#2f2733'; c.fillRect(0, 0, w, h);
  c.fillStyle = fade(c, 0, 0, w, 0, [[0, 'rgba(142,100,104,.2)'], [0.2, 'rgba(142,100,104,0)'], [0.36, 'rgba(158,110,112,.22)'], [0.5, 'rgba(172,120,120,.52)'], [0.64, 'rgba(158,110,112,.22)'], [0.8, 'rgba(142,100,104,0)'], [1, 'rgba(142,100,104,.2)']]); c.fillRect(0, 0, w, h);
  c.fillStyle = fade(c, 0, 0, 0, h, [[0, 'rgba(30,22,36,0)'], [0.3, 'rgba(210,150,146,.13)'], [0.42, 'rgba(30,22,36,.1)'], [0.8, 'rgba(30,22,36,.22)'], [1, 'rgba(24,18,30,.6)']]); c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(20,14,26,.2)'; for (let x = 0; x < w; x += 6) c.fillRect(x, 0, 2, h);
  [[0.45, 0.02, 0.44, 0.3], [0.455, 0.43, 0.465, 0.84]].forEach(([a, b, d, e]) => fold(c, [a * w, b * h], [d * w, e * h], 8, 15, 'rgba(236,196,196,.3)', 'rgba(0,0,0,0)'));
  [[0.3, 0.355, 0.46, 0.385], [0.7, 0.36, 0.55, 0.395], [0.1, 0.365, 0.24, 0.35], [0.88, 0.37, 0.76, 0.35], [0.34, 0.95, 0.5, 0.925], [0.68, 0.955, 0.54, 0.935]].forEach(([a, b, d, e], i) => fold(c, [a * w, b * h], [d * w, e * h], i % 2 ? 8 : -8, 11, 'rgba(18,12,24,.55)', 'rgba(190,140,142,.28)'));
}
// 蝴蝶結：皺褶從中間的結往外散開，外緣一道車線。
function drawBow(c, w, h) {
  c.fillStyle = fade(c, 0, h, 0, 0, [[0, '#7d1230'], [0.2, '#b51d33'], [0.6, '#d62a3b'], [1, '#c92436']]); c.fillRect(0, 0, w, h); twill(c, w, h, 7, 'rgba(110,10,40,.16)');
  for (let i = 0; i < 14; i += 1) { const u = (i + 0.5) / 14; const reach = 0.42 + ((i * 7) % 5) * 0.085; fold(c, [(u + Math.sin(i * 2.3) * 0.012) * w, h], [(u + Math.sin(i * 1.7) * 0.03) * w, h * (1 - reach)], i % 2 ? 9 : -9, 26, 'rgba(104,10,44,.62)', 'rgba(255,128,124,.5)'); }
  stitch(c, [[0, h * 0.13], [w, h * 0.13]], 'rgba(255,170,160,.6)', 2.6); c.fillStyle = 'rgba(110,10,40,.5)'; c.fillRect(0, h * 0.09, w, 4);
}
export const cloth = (w, h, draw, extra) => figureMaterial({ map: canvasTexture(w, h, draw).texture, ...extra });
export const fabrics = () => ({ blazer: cloth(3072, 1536, drawBlazer), sleeve: cloth(1024, 1024, drawSleeve), sock: cloth(512, 1024, drawSock), bow: cloth(1024, 512, drawBow), skirt: cloth(3072, 512, drawSkirt, { side: THREE.DoubleSide }) });
