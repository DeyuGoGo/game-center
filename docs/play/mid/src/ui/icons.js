// 像素圖示與頭像：逐格繪製，自動描邊與明暗。所有圖示 24×24、頭像 32×32。
const OUTLINE = '#120b07';

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hex([r, g, b]) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
export function shade(h, k) {
  const c = rgb(h);
  return hex(k >= 0 ? c.map(v => v + (255 - v) * k) : c.map(v => v * (1 + k)));
}

function painter(size) {
  const fg = new Array(size * size).fill(null);
  const P = {
    size, fg,
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < size && y < size) fg[y * size + x] = c; },
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P.set(x + i, y + j, c); },
    circle(cx, cy, r, c) {
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
          if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * 0.4) P.set(x, y, c);
    },
    ring(cx, cy, r, c, a0 = -Math.PI, a1 = Math.PI, th = 1.2) {
      for (let y = Math.floor(cy - r - th); y <= Math.ceil(cy + r + th); y++)
        for (let x = Math.floor(cx - r - th); x <= Math.ceil(cx + r + th); x++) {
          const d = Math.hypot(x - cx, y - cy);
          if (Math.abs(d - r) > th / 2 + 0.25) continue;
          let a = Math.atan2(y - cy, x - cx);
          while (a < a0) a += Math.PI * 2;
          if (a <= a1) P.set(x, y, c);
        }
    },
    line(x0, y0, x1, y1, c, th = 1) {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) || 1;
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
        if (th <= 1) P.set(x, y, c); else P.circle(x, y, th / 2, c);
      }
    },
    poly(pts, c) {
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
        for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
          let inside = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i], [xj, yj] = pts[j];
            if (yi > y + 0.5 !== yj > y + 0.5 && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside;
          }
          if (inside) P.set(x, y, c);
        }
    },
  };
  return P;
}

function background(ctx, size, top, bottom) {
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const t = (y + x * 0.35) / (size * 1.35);
      const d = ((x + y) & 1) === 0 ? 0.06 : -0.06;
      ctx.fillStyle = t + d < 0.5 ? top : bottom;
      ctx.fillRect(x, y, 1, 1);
    }
  ctx.fillStyle = shade(top, 0.35);
  ctx.fillRect(0, 0, size, 1);
  ctx.fillRect(0, 0, 1, size);
  ctx.fillStyle = shade(bottom, -0.55);
  ctx.fillRect(0, size - 1, size, 1);
  ctx.fillRect(size - 1, 0, 1, size);
}

function render(size, draw, bg) {
  const P = painter(size);
  draw(P);
  const at = (x, y) => (x < 0 || y < 0 || x >= size || y >= size ? null : P.fg[y * size + x]);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  background(ctx, size, bg[0], bg[1]);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const c = at(x, y);
      if (!c) {
        if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) { ctx.fillStyle = OUTLINE; ctx.fillRect(x, y, 1, 1); }
        continue;
      }
      let k = 0;
      if (!at(x, y - 1) || !at(x - 1, y)) k = 0.28;
      else if (!at(x, y + 1) || !at(x + 1, y)) k = -0.3;
      ctx.fillStyle = k ? shade(c, k) : c;
      ctx.fillRect(x, y, 1, 1);
    }
  return canvas;
}

const C = {
  steel: '#c9d1da', dark: '#3a3f48', wood: '#7a5230', gold: '#e8bf4f', red: '#d23a2e', fire: '#ff9a2a', yellow: '#ffe066',
  violet: '#a98bff', lilac: '#e6dcff', jade: '#4fd58a', green: '#2f8a48', skin: '#e2b089', white: '#f1ede4', black: '#1e1a18',
  blue: '#4aa8ff', cream: '#e9d9b0', purple: '#7a4fc0', grey: '#8d8a82',
};

const BG = {
  hanzo: ['#2b2140', '#120e1c'], huang: ['#4a2618', '#1c0f0a'], guan: ['#1e3a26', '#0c1a10'], dosetsu: ['#2a2148', '#100c1e'],
  item: ['#3a2c1c', '#171009'], cmd: ['#283240', '#10151c'], unit: ['#2a3328', '#11160f'],
};

function arrow(P, x0, y0, x1, y1, head = C.steel, shaft = C.wood) {
  P.line(x0, y0, x1, y1, shaft, 1);
  const a = Math.atan2(y1 - y0, x1 - x0);
  P.poly([[x1 + Math.cos(a) * 3, y1 + Math.sin(a) * 3], [x1 + Math.cos(a + 2.2) * 3, y1 + Math.sin(a + 2.2) * 3], [x1 + Math.cos(a - 2.2) * 3, y1 + Math.sin(a - 2.2) * 3]], head);
  P.line(x0, y0, x0 + Math.cos(a + 2.5) * 3, y0 + Math.sin(a + 2.5) * 3, C.white);
  P.line(x0, y0, x0 + Math.cos(a - 2.5) * 3, y0 + Math.sin(a - 2.5) * 3, C.white);
}

function bolt(P, x, y, scale, color = C.yellow) {
  P.poly([[x, y], [x + 4 * scale, y], [x + 2 * scale, y + 5 * scale], [x + 5 * scale, y + 5 * scale], [x - 1 * scale, y + 13 * scale], [x + 1 * scale, y + 7 * scale], [x - 2 * scale, y + 7 * scale]], color);
}

function blade(P, x0, y0, x1, y1, color = C.steel, hilt = C.black) {
  const a = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
  const hx = x0 + Math.cos(a) * len * 0.28, hy = y0 + Math.sin(a) * len * 0.28;
  P.line(x0, y0, hx, hy, hilt, 2);
  P.line(hx + Math.cos(a + Math.PI / 2) * 2, hy + Math.sin(a + Math.PI / 2) * 2, hx - Math.cos(a + Math.PI / 2) * 2, hy - Math.sin(a + Math.PI / 2) * 2, C.gold, 1);
  P.line(hx, hy, x1, y1, color, 2);
}

function face(P, cx, cy, r, skin) {
  P.circle(cx, cy, r, skin);
}

const ICONS = {
  hook: [BG.hanzo, P => {
    for (let i = 0; i < 6; i++) P.rect(3 + i * 2, 20 - i * 2, 2, 2, i % 2 ? C.grey : C.steel);
    P.line(14, 10, 17, 13, C.wood, 2);
    P.ring(15, 8, 6, C.steel, -Math.PI * 0.95, Math.PI * 0.15, 2);
  }],
  kunai: [BG.hanzo, P => {
    for (const a of [-0.35, -0.8, -1.25]) {
      const x0 = 4 + Math.cos(a) * 2, y0 = 20 + Math.sin(a) * 2;
      const x1 = 4 + Math.cos(a) * 17, y1 = 20 + Math.sin(a) * 17;
      blade(P, x0, y0, x1, y1, C.steel, C.dark);
    }
    P.ring(4, 20, 2, C.grey, -Math.PI, Math.PI, 1);
  }],
  execute: [BG.hanzo, P => {
    P.line(4, 20, 20, 4, C.red, 3);
    P.line(6, 18, 19, 5, '#ffd0c8', 1);
    P.circle(17, 15, 1.4, C.red);
    P.circle(15, 19, 1, C.red);
  }],
  stitch: [BG.hanzo, P => {
    P.circle(12, 13, 5, '#2a2036');
    P.circle(12, 8, 3, '#2a2036');
    P.line(4, 4, 20, 20, C.violet, 2);
    P.line(20, 4, 4, 20, C.violet, 2);
    P.line(6, 6, 18, 18, C.lilac, 1);
  }],
  fireArrow: [BG.huang, P => {
    P.circle(17, 7, 4, C.fire);
    P.circle(18, 6, 2.4, C.yellow);
    arrow(P, 4, 20, 17, 7, C.yellow);
  }],
  volley: [BG.huang, P => {
    arrow(P, 2, 15, 13, 4);
    arrow(P, 6, 19, 17, 8);
    arrow(P, 10, 22, 21, 11);
  }],
  veteran: [BG.huang, P => {
    face(P, 12, 10, 5, C.skin);
    P.rect(7, 4, 10, 3, C.white);
    P.rect(7, 7, 10, 1, C.red);
    P.poly([[8, 13], [16, 13], [12, 22]], C.white);
    P.set(10, 10, C.black); P.set(14, 10, C.black);
  }],
  dingjun: [BG.huang, P => {
    P.poly([[1, 22], [8, 12], [13, 18], [17, 13], [23, 22]], '#4a6a3a');
    P.ring(16, 8, 4, C.red, -Math.PI, Math.PI, 1);
    arrow(P, 2, 8, 19, 8, C.gold, C.gold);
  }],
  dragSlash: [BG.guan, P => {
    P.ring(12, 13, 8, C.jade, -Math.PI * 0.9, Math.PI * 0.1, 3);
    P.ring(12, 13, 8, '#c8ffe0', -Math.PI * 0.7, -Math.PI * 0.1, 1);
    P.line(4, 21, 17, 8, C.wood, 1);
  }],
  leap: [BG.guan, P => {
    P.rect(2, 19, 20, 3, '#5a4a34');
    for (const [dx, dy] of [[-6, -3], [6, -3], [-3, -5], [3, -5]]) P.line(12, 19, 12 + dx, 19 + dy, C.yellow);
    P.poly([[9, 4], [15, 4], [15, 10], [18, 10], [12, 16], [6, 10], [9, 10]], C.jade);
  }],
  wusheng: [BG.guan, P => {
    face(P, 12, 10, 5, '#c0452f');
    P.rect(7, 3, 10, 4, C.green);
    P.poly([[8, 13], [16, 13], [13, 23], [11, 23]], C.black);
    P.set(10, 10, C.black); P.set(14, 10, C.black);
  }],
  charge: [BG.guan, P => {
    for (let i = 0; i < 4; i++) P.line(2, 7 + i * 4, 9 + (i % 2) * 3, 7 + i * 4, C.jade);
    P.line(8, 14, 20, 14, C.wood, 1);
    P.poly([[17, 9], [23, 13], [17, 16]], C.steel);
  }],
  strike: [BG.dosetsu, P => {
    P.circle(8, 6, 4, C.grey);
    P.circle(14, 5, 5, C.grey);
    P.circle(18, 7, 3.5, C.grey);
    bolt(P, 11, 9, 1, C.lilac);
  }],
  bind: [BG.dosetsu, P => {
    P.ring(12, 12, 8, C.violet, -Math.PI, Math.PI, 2);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; P.rect(12 + Math.cos(a) * 8 - 1, 12 + Math.sin(a) * 8 - 1, 2, 2, C.lilac); }
    bolt(P, 10, 6, 0.9, C.yellow);
  }],
  raikiri: [BG.dosetsu, P => {
    blade(P, 4, 20, 20, 4, C.lilac, C.black);
    P.line(9, 9, 12, 12, C.yellow); P.line(12, 12, 10, 15, C.yellow); P.line(15, 6, 18, 9, C.yellow); P.line(18, 9, 16, 12, C.yellow);
  }],
  storm: [BG.dosetsu, P => {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 - Math.PI / 2; P.circle(12 + Math.cos(a) * 8, 12 + Math.sin(a) * 8, 2, C.gold); }
    bolt(P, 11, 5, 1, C.lilac);
  }],
  move: [BG.cmd, P => {
    P.poly([[8, 4], [14, 4], [14, 15], [20, 17], [20, 21], [6, 21], [6, 16], [8, 15]], '#8a5a34');
    P.rect(6, 19, 14, 2, '#4a2e1a');
  }],
  stop: [BG.cmd, P => {
    P.poly([[8, 3], [16, 3], [21, 8], [21, 16], [16, 21], [8, 21], [3, 16], [3, 8]], C.red);
    P.rect(7, 10, 10, 4, C.white);
  }],
  hold: [BG.cmd, P => {
    P.poly([[4, 4], [20, 4], [20, 12], [12, 21], [4, 12]], '#5a7aa8');
    P.poly([[7, 7], [17, 7], [17, 12], [12, 17], [7, 12]], C.steel);
  }],
  attack: [BG.cmd, P => {
    blade(P, 4, 20, 20, 4, C.steel, C.wood);
    blade(P, 20, 20, 4, 4, C.steel, C.wood);
  }],
  learn: [BG.cmd, P => {
    P.circle(12, 12, 8, C.gold);
    P.rect(10, 6, 4, 12, C.red);
    P.rect(6, 10, 12, 4, C.red);
  }],
  potion: [BG.item, P => {
    P.circle(12, 15, 6, C.red);
    P.rect(10, 5, 4, 6, '#d8e2ea');
    P.rect(9, 3, 6, 2, C.wood);
    P.set(9, 13, '#ffb0a8');
  }],
  ether: [BG.item, P => {
    P.circle(12, 15, 6, C.blue);
    P.rect(10, 5, 4, 6, '#d8e2ea');
    P.rect(9, 3, 6, 2, C.wood);
  }],
  scroll: [BG.item, P => {
    P.rect(5, 7, 14, 10, C.cream);
    P.rect(3, 5, 3, 14, C.wood);
    P.rect(18, 5, 3, 14, C.wood);
    P.circle(12, 12, 2, C.blue);
  }],
  claws: [BG.item, P => {
    for (let i = 0; i < 3; i++) P.ring(9 + i * 4, 16, 9, C.fire, -Math.PI * 0.75, -Math.PI * 0.45, 2);
  }],
  amulet: [BG.item, P => {
    P.line(6, 2, 12, 8, C.gold); P.line(18, 2, 12, 8, C.gold);
    P.poly([[6, 9], [18, 9], [18, 15], [12, 21], [6, 15]], C.steel);
    P.circle(12, 14, 2, C.blue);
  }],
  sandals: [BG.item, P => {
    P.poly([[9, 3], [15, 3], [17, 10], [16, 20], [8, 20], [7, 10]], '#d9b06a');
    P.line(8, 9, 16, 9, C.red, 1); P.line(12, 4, 12, 9, C.red, 1);
  }],
  ring: [BG.item, P => {
    P.ring(12, 14, 6, C.gold, -Math.PI, Math.PI, 2);
    P.circle(12, 7, 3, C.jade);
  }],
  sash: [BG.item, P => {
    P.rect(2, 9, 20, 6, C.red);
    P.rect(9, 8, 6, 8, C.gold);
    P.rect(11, 10, 2, 4, C.dark);
  }],
  gem: [BG.item, P => {
    P.circle(11, 10, 6, C.jade);
    P.poly([[14, 13], [17, 17], [12, 21], [10, 15]], C.jade);
    P.circle(10, 9, 1.5, '#0e3a20');
  }],
  blade: [BG.item, P => {
    blade(P, 4, 20, 20, 4, '#e6b8b8', C.red);
    P.circle(18, 6, 1.6, C.red);
  }],
  odachi: [BG.item, P => {
    blade(P, 2, 22, 22, 2, C.steel, '#3a2a4a');
  }],
  plate: [BG.item, P => {
    P.poly([[5, 5], [19, 5], [21, 10], [18, 21], [6, 21], [3, 10]], '#8a2a24');
    for (let y = 9; y < 21; y += 4) P.line(5, y, 19, y, C.gold);
    P.rect(10, 5, 4, 4, C.dark);
  }],
  melee: [BG.unit, P => {
    face(P, 12, 13, 5, C.skin);
    P.poly([[2, 10], [22, 10], [12, 4]], '#3a3028');
    P.line(19, 22, 21, 2, C.wood); P.poly([[21, 0], [23, 4], [19, 4]], C.steel);
  }],
  ranged: [BG.unit, P => {
    face(P, 12, 13, 5, C.skin);
    P.poly([[2, 10], [22, 10], [12, 4]], '#3a3028');
    P.ring(19, 13, 7, C.wood, -Math.PI / 2, Math.PI / 2, 1.5);
  }],
  siege: [BG.unit, P => {
    P.rect(3, 13, 18, 4, C.wood);
    P.circle(6, 19, 3, C.dark); P.circle(18, 19, 3, C.dark);
    P.line(8, 13, 18, 3, C.wood, 2);
    P.circle(18, 3, 2, C.grey);
  }],
  wolf: [BG.unit, P => {
    P.poly([[5, 6], [8, 2], [10, 8], [14, 8], [16, 2], [19, 6], [19, 14], [12, 21], [5, 14]], '#7a6f62');
    P.poly([[9, 14], [15, 14], [12, 20]], '#b5a690');
    P.set(9, 11, C.yellow); P.set(15, 11, C.yellow);
  }],
  alpha: [BG.unit, P => {
    P.poly([[5, 6], [8, 2], [10, 8], [14, 8], [16, 2], [19, 6], [19, 14], [12, 21], [5, 14]], '#3e3a40');
    P.poly([[9, 14], [15, 14], [12, 20]], '#2a262c');
    P.set(9, 11, C.red); P.set(15, 11, C.red);
  }],
  tower: [BG.unit, P => {
    P.rect(7, 14, 10, 8, C.grey);
    P.rect(8, 8, 8, 6, C.wood);
    P.poly([[4, 9], [20, 9], [12, 2]], '#2c3038');
    P.rect(11, 10, 2, 3, C.fire);
  }],
  base: [BG.unit, P => {
    P.rect(4, 17, 16, 5, C.grey);
    P.rect(7, 11, 10, 6, C.white);
    P.poly([[3, 12], [21, 12], [12, 6]], '#2a3040');
    P.rect(9, 5, 6, 3, C.white);
    P.poly([[7, 6], [17, 6], [12, 2]], '#2a3040');
  }],
  fountain: [BG.unit, P => {
    P.rect(4, 16, 16, 5, C.grey);
    P.rect(10, 8, 4, 8, C.steel);
    P.circle(12, 6, 3, '#9fe8ff');
  }],
  shop: [BG.unit, P => {
    P.poly([[2, 9], [22, 9], [19, 4], [5, 4]], '#d9b25a');
    P.rect(4, 9, 2, 12, C.wood); P.rect(18, 9, 2, 12, C.wood);
    P.rect(6, 15, 12, 6, C.wood);
    P.circle(12, 13, 2, C.gold);
  }],
};

// 頭像 32×32
const PORTRAITS = {
  hanzo: [BG.hanzo, P => {
    P.poly([[3, 32], [6, 24], [26, 24], [29, 32]], '#262c3c');
    P.rect(10, 22, 12, 4, '#c3352b');
    P.circle(16, 14, 9, '#1c2030');
    P.rect(9, 12, 14, 4, C.skin);
    P.rect(11, 13, 3, 1, C.white); P.rect(18, 13, 3, 1, C.white);
    P.set(12, 13, C.black); P.set(19, 13, C.black);
    P.line(24, 4, 30, 30, C.steel, 1);
  }],
  huang: [BG.huang, P => {
    P.poly([[2, 32], [5, 24], [27, 24], [30, 32]], '#8a5a2c');
    P.rect(13, 22, 6, 3, C.gold);
    P.circle(16, 13, 8, C.skin);
    P.circle(16, 7, 6, C.white);
    P.rect(8, 9, 16, 2, C.red);
    P.poly([[10, 16], [22, 16], [19, 27], [13, 27]], C.white);
    P.rect(12, 13, 2, 1, C.black); P.rect(18, 13, 2, 1, C.black);
    P.rect(11, 11, 4, 1, C.white); P.rect(17, 11, 4, 1, C.white);
    P.ring(28, 16, 12, C.wood, Math.PI * 0.6, Math.PI * 1.4, 1.5);
  }],
  guan: [BG.guan, P => {
    P.poly([[2, 32], [5, 24], [27, 24], [30, 32]], '#2f6b3a');
    P.line(6, 25, 26, 25, C.gold);
    P.circle(16, 13, 8, '#c0452f');
    P.rect(8, 3, 16, 6, C.green);
    P.rect(13, 1, 6, 3, C.green);
    P.poly([[10, 17], [22, 17], [18, 31], [14, 31]], C.black);
    P.line(11, 12, 14, 13, C.black); P.line(21, 12, 18, 13, C.black);
    P.rect(11, 10, 4, 1, C.black); P.rect(17, 10, 4, 1, C.black);
  }],
  dosetsu: [BG.dosetsu, P => {
    P.poly([[2, 32], [5, 24], [27, 24], [30, 32]], '#2e2440');
    P.rect(4, 23, 7, 4, '#3a2e52'); P.rect(21, 23, 7, 4, '#3a2e52');
    P.circle(16, 15, 7, C.skin);
    P.poly([[6, 12], [9, 5], [16, 3], [23, 5], [26, 12]], '#231c30');
    P.rect(5, 12, 22, 2, '#231c30');
    P.ring(16, 6, 6, C.gold, -Math.PI, 0, 1.5);
    P.rect(12, 15, 2, 1, C.black); P.rect(18, 15, 2, 1, C.black);
    P.rect(13, 19, 6, 1, C.black);
    P.line(27, 2, 30, 30, C.lilac, 1);
  }],
};

const cache = new Map();
export function icon(key) {
  if (!cache.has(key)) {
    const spec = ICONS[key];
    cache.set(key, spec ? render(24, spec[1], spec[0]).toDataURL() : '');
  }
  return cache.get(key);
}

export function portrait(key) {
  const k = `p:${key}`;
  if (!cache.has(k)) {
    const spec = PORTRAITS[key];
    cache.set(k, spec ? render(32, spec[1], spec[0]).toDataURL() : icon(key));
  }
  return cache.get(k);
}

// 像素游標：一般、攻擊、施法目標。
export function cursors() {
  const make = (draw, hx, hy) => {
    const P = painter(24);
    draw(P);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext('2d');
    const at = (x, y) => (x < 0 || y < 0 || x >= 24 || y >= 24 ? null : P.fg[y * 24 + x]);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
      const c = at(x, y);
      if (!c && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) { ctx.fillStyle = OUTLINE; ctx.fillRect(x * 2, y * 2, 2, 2); }
      else if (c) { ctx.fillStyle = !at(x, y - 1) || !at(x - 1, y) ? shade(c, 0.3) : c; ctx.fillRect(x * 2, y * 2, 2, 2); }
    }
    return `url(${canvas.toDataURL()}) ${hx * 2} ${hy * 2}, auto`;
  };
  return {
    normal: make(P => { P.poly([[1, 1], [1, 15], [5, 11], [8, 17], [10, 16], [7, 10], [12, 10]], '#e6c27a'); }, 1, 1),
    attack: make(P => { P.line(2, 2, 14, 14, '#e8edf2', 2); P.line(2, 2, 6, 2, '#ff5a4a', 1); P.line(2, 2, 2, 6, '#ff5a4a', 1); P.line(12, 16, 16, 12, '#c9a24a', 2); }, 2, 2),
    target: make(P => { P.ring(11, 11, 8, '#ffd36a', -Math.PI, Math.PI, 1.5); P.line(11, 0, 11, 6, '#ffd36a'); P.line(11, 16, 11, 22, '#ffd36a'); P.line(0, 11, 6, 11, '#ffd36a'); P.line(16, 11, 22, 11, '#ffd36a'); }, 11, 11),
    enemy: make(P => { P.poly([[1, 1], [1, 15], [5, 11], [8, 17], [10, 16], [7, 10], [12, 10]], '#ff6a5a'); }, 1, 1),
  };
}
