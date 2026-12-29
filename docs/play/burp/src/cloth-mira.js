// 蜜拉競速服的布料：外套、袖子、羅紋背心與短褲，一塊布一張圖。
import * as THREE from 'three';
import { fold, twill, stitch, fade, cloth } from './cloth.js';

export const PINK = '#fb5fa6'; export const HOT = '#ff7ebb'; export const BLACK = '#2a2428'; export const COAL = '#3d363b'; export const PIPE = '#f6f2f7'; export const STEEL = '#c9c8d6';
const FOLD = 'rgba(160,20,100,.55)'; const GLOW = 'rgba(255,196,226,.7)'; const INK = '#17131c'; const DARK = 'rgba(8,6,14,.6)'; const SHEEN = 'rgba(126,116,142,.4)';

// 羅紋：一條一條的直紋，束口和背心都用。
function ribs(c, x, y, w, h, step) {
  for (let i = x; i < x + w; i += step) { c.fillStyle = 'rgba(8,6,14,.55)'; c.fillRect(i, y, step * 0.36, h); c.fillStyle = 'rgba(132,122,150,.26)'; c.fillRect(i + step * 0.5, y, step * 0.2, h); }
}
// 白色滾邊：外圈一道深線，中間白色。
function piping(c, draw, wide = 11) {
  c.lineCap = c.lineJoin = 'round';
  [[wide + 8, INK], [wide, PIPE], [wide * 0.3, '#cfc6d8']].forEach(([w, color]) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); draw(); c.stroke(); });
}
const path = (c, pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); };

// 外套：橫向是繞身體的角度（正中間是背後），縱向從領口到下襬。
export const JACKET = { top: 1.303, low: 1.012 };
function drawJacket(ctx, W, H) {
  const c = ctx; const [w, h] = [2048, 1024]; c.save(); c.scale(W / w, H / h);
  const X = (deg) => ((deg + 180) / 360) * w; const Y = (y) => ((JACKET.top - y) / (JACKET.top - JACKET.low)) * h; const P = (d, y) => [X(d), Y(y)];
  c.fillStyle = fade(c, 0, 0, 0, h, [[0, '#ff6cb0'], [0.45, PINK], [1, '#ee4d96']]); c.fillRect(0, 0, w, h); twill(c, w, h, 8, 'rgba(150,20,80,.1)');
  // 背後下半的黑色拼片，上緣是中間略高的弧線
  const back = [P(-92, 1.02), P(-88, 1.12), P(-74, 1.176), P(-40, 1.187), P(0, 1.191), P(40, 1.187), P(74, 1.176), P(88, 1.12), P(92, 1.02)];
  path(c, back); c.fillStyle = fade(c, 0, Y(1.19), 0, h, [[0, '#302a2e'], [0.5, '#40383d'], [1, '#2a2428']]); c.fill();
  // 前片兩側的黑色拼片：腋下往下襬收
  [-1, 1].forEach((s) => { path(c, [P(s * 92, 1.02), P(s * 90, 1.16), P(s * 104, 1.176), P(s * 121, 1.12), P(s * 129, 1.06), P(s * 131, 1.02)]); c.fillStyle = '#302a2e'; c.fill(); });
  c.save(); c.globalCompositeOperation = 'source-atop';
  [-1, 1].forEach((s) => {
    [[12, 1.185, 30, 1.09, 18, 44], [58, 1.06, 26, 1.1, -20, 48], [84, 1.17, 60, 1.11, 24, 40], [70, 1.035, 44, 1.075, -14, 34], [96, 1.15, 116, 1.06, 18, 30]].forEach(([a, y, b, z, bow, wide]) => fold(c, P(s * a, y), P(s * b, z), s * bow, wide, DARK, SHEEN));
    [[60, 1.27, 88, 1.21, 20, 34], [150, 1.05, 136, 1.12, -20, 40], [104, 1.24, 128, 1.19, 16, 34], [152, 1.15, 134, 1.2, 18, 30], [20, 1.265, 46, 1.215, -16, 30], [148, 1.03, 134, 1.045, 8, 22]].forEach(([a, y, b, z, bow, wide]) => fold(c, P(s * a, y), P(s * b, z), s * bow, wide, FOLD, GLOW));
  });
  c.restore();
  piping(c, () => back.slice(1, -1).forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))), 12);
  [-1, 1].forEach((s) => {
    piping(c, () => { c.moveTo(...P(s * 36, 1.182)); c.quadraticCurveTo(...P(s * 50, 1.1), ...P(s * 47, 1.03)); }, 11);
    piping(c, () => { c.moveTo(...P(s * 97, 1.18)); c.bezierCurveTo(...P(s * 116, 1.16), ...P(s * 127, 1.1), ...P(s * 131, 1.03)); }, 9);
    // 斜口袋與拉鍊頭
    c.strokeStyle = INK; c.lineWidth = 15; c.beginPath(); c.moveTo(...P(s * 137, 1.098)); c.lineTo(...P(s * 131.5, 1.056)); c.stroke(); c.strokeStyle = STEEL; c.lineWidth = 5; c.stroke();
    stitch(c, [P(s * 156, 1.29), P(s * 156, 1.035)], 'rgba(120,14,66,.6)', 3);
  });
  badges(c, P);
  c.fillStyle = 'rgba(90,8,50,.4)'; c.fillRect(0, 0, w, 14);
  // 下襬羅紋束口
  const y0 = Y(1.045); c.fillStyle = '#231f28'; c.fillRect(0, y0, w, h - y0); ribs(c, 0, y0, w, h - y0, 14); c.fillStyle = 'rgba(8,6,14,.8)'; c.fillRect(0, y0 - 5, w, 9);
  c.restore();
}
// 沒有文字的抽象布章：背後橫牌、右胸圓章、左胸三條槓。
function badges(c, P) {
  const plate = (x, y, w, h, r, fill, line = INK, wide = 6) => { c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, r); c.fillStyle = fill; c.fill(); c.strokeStyle = line; c.lineWidth = wide; c.stroke(); };
  const [bx, by] = P(0, 1.236); plate(bx, by, 206, 54, 20, PIPE); plate(bx, by + 9, 176, 20, 8, BLACK, BLACK, 1); plate(bx + 60, by + 9, 40, 20, 5, PINK, PINK, 1);
  const [rx, ry] = P(-138, 1.214); c.beginPath(); c.ellipse(rx, ry, 42, 40, 0, 0, 7); c.fillStyle = BLACK; c.fill(); c.strokeStyle = PIPE; c.lineWidth = 5; c.stroke();
  c.fillStyle = HOT; path(c, [[rx - 26, ry + 6], [rx + 20, ry - 17], [rx + 4, ry - 1], [rx + 26, ry - 4], [rx - 14, ry + 18], [rx - 2, ry + 4]]); c.fill();
  const [lx, ly] = P(138, 1.214); [[-20, PIPE, 88], [2, BLACK, 88], [22, PIPE, 62]].forEach(([dy, color, wide]) => plate(lx - (88 - wide) / 2, ly + dy, wide, 15, 5, color, INK, 4));
}
// 袖子：外側一條黑底雙白線從肩到袖口（u=0.75 是外側），布料在肘彎和袖口上方堆出皺褶。
function drawSleeve(c, w, h) {
  c.fillStyle = fade(c, 0, 0, 0, h, [[0, '#ff6cb0'], [0.5, PINK], [1, '#ea4892']]); c.fillRect(0, 0, w, h); twill(c, w, h, 8, 'rgba(150,20,80,.1)');
  [[0.2, 0.44, 0.5, 0.5, 18, 40], [0.62, 0.42, 0.44, 0.47, -16, 32], [0.12, 0.58, 0.42, 0.62, 16, 40], [0.64, 0.6, 0.46, 0.66, 14, 34], [0.06, 0.76, 0.34, 0.8, 20, 44], [0.64, 0.75, 0.42, 0.84, -18, 40], [0.3, 0.12, 0.42, 0.3, 18, 34], [0.62, 0.08, 0.54, 0.24, -14, 28], [0.02, 0.2, 0.16, 0.36, -16, 34], [0.96, 0.5, 0.86, 0.56, 14, 30], [0.98, 0.72, 0.87, 0.79, -14, 34], [0.2, 0.95, 0.24, 0.86, 8, 26], [0.4, 0.95, 0.38, 0.87, -8, 24], [0.56, 0.95, 0.57, 0.88, 8, 24], [0.95, 0.95, 0.93, 0.88, 8, 24]].forEach(([a, b, d, e, bow, wide]) => fold(c, [a * w, b * h], [d * w, e * h], bow, wide, FOLD, GLOW));
  const x = 0.75 * w; const half = w * 0.086; c.fillStyle = INK; c.fillRect(x - half - 5, 0, half * 2 + 10, h); c.fillStyle = BLACK; c.fillRect(x - half, 0, half * 2, h);
  [-0.6, 0.6].forEach((k) => { c.fillStyle = PIPE; c.fillRect(x + k * half - half * 0.2, 0, half * 0.4, h); });
  [0.44, 0.62, 0.8].forEach((v, i) => fold(c, [x - half, v * h], [x + half, (v + 0.03) * h], i % 2 ? 8 : -8, 18, 'rgba(8,6,14,.45)', 'rgba(255,255,255,.25)'));
}
// 背心：羅紋針織，胸下有橫向的皺褶。
function drawTank(c, w, h) {
  c.fillStyle = fade(c, 0, 0, w, 0, [[0, '#262024'], [0.3, '#30292d'], [0.44, '#4a4146'], [0.56, '#4a4146'], [0.7, '#30292d'], [1, '#262024']]); c.fillRect(0, 0, w, h); ribs(c, 0, 0, w, h, 13);
  c.fillStyle = fade(c, 0, h * 0.34, 0, h * 0.72, [[0, 'rgba(8,6,14,0)'], [0.55, 'rgba(8,6,14,.4)'], [1, 'rgba(8,6,14,0)']]); c.fillRect(0, h * 0.34, w, h * 0.38);
  [[0.38, 0.6, 0.5, 0.66, 12, 22], [0.63, 0.62, 0.53, 0.7, -12, 20], [0.36, 0.78, 0.48, 0.74, -12, 20], [0.64, 0.8, 0.55, 0.77, 10, 18]].forEach(([a, b, d, e, bow, wide]) => fold(c, [a * w, b * h], [d * w, e * h], bow, wide, DARK, SHEEN));
  c.fillStyle = '#17131b'; c.fillRect(0, h * 0.965, w, h);
}
// 短褲：橫向也是繞身體的角度，正面在中間；兩側各兩條桃紅線。
export const SHORTS = { top: 0.935, low: 0.735 };
function drawShorts(c, w, h) {
  const Y = (y) => ((SHORTS.top - y) / (SHORTS.top - SHORTS.low)) * h; const X = (deg) => ((deg + 180) / 360) * w;
  c.fillStyle = fade(c, 0, 0, 0, h, [[0, '#2e282c'], [0.45, '#3c353a'], [1, '#2a2428']]); c.fillRect(0, 0, w, h); twill(c, w, h, 7, 'rgba(124,114,140,.12)');
  const line = (pts, color, wide) => { c.strokeStyle = color; c.lineWidth = wide; c.lineCap = 'round'; c.beginPath(); pts.forEach(([a, y], i) => (i ? c.lineTo(X(a), Y(y)) : c.moveTo(X(a), Y(y)))); c.stroke(); };
  line([[1, 0.93], [2, 0.8]], INK, 7); stitch(c, [[X(5), Y(0.92)], [X(6), Y(0.84)], [X(2), Y(0.815)]], 'rgba(170,160,190,.7)', 3);
  [-1, 1].forEach((s) => {
    [[74, 6], [88, 6]].forEach(([a, wide]) => { const x = X(s * a); c.fillStyle = INK; c.fillRect(x - w * wide / 720 - 5, 0, w * wide / 360 + 10, h); c.fillStyle = PINK; c.fillRect(x - w * wide / 720, 0, w * wide / 360, h); });
    line([[s * 24, 0.925], [s * 34, 0.895], [s * 62, 0.882]], INK, 6); stitch(c, [[X(s * 25), Y(0.918)], [X(s * 35), Y(0.889)], [X(s * 62), Y(0.876)]], 'rgba(170,160,190,.6)', 3);
    [[8, 0.806, 40, 0.838, 16, 30], [9, 0.79, 44, 0.792, -12, 26], [66, 0.76, 48, 0.8, 12, 22], [150, 0.8, 118, 0.83, 16, 28], [166, 0.785, 130, 0.77, -12, 24]].forEach(([a, y, b, z, bow, wide]) => fold(c, [X(s * a), Y(y)], [X(s * b), Y(z)], s * bow, wide, DARK, SHEEN));
  });
  stitch(c, [[0, h - 20], [w, h - 20]], 'rgba(170,160,190,.6)', 3); c.fillStyle = 'rgba(8,6,14,.7)'; c.fillRect(0, h - 7, w, 7);
}
export const racingFabrics = () => ({ jacket: cloth(3072, 1536, drawJacket, { side: THREE.DoubleSide }), sleeve: cloth(1024, 1024, drawSleeve), tank: cloth(1024, 512, drawTank), shorts: cloth(2048, 512, drawShorts) });
