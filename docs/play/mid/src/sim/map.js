// 原創單線地圖：西南東軍、東北西軍，中央河道，兩側各兩處野怪營地。
import { MAP_HALF, CELL, GRID } from '../data.js';

const P = (x, y) => ({ x, y });
const flip = p => P(-p.x, -p.y);

export const LANE = [
  [-2350, -2350], [-1900, -1850], [-1300, -1150], [-650, -550], [0, 0],
  [650, 550], [1300, 1150], [1900, 1850], [2350, 2350],
].map(([x, y]) => P(x, y));
export const LANE_HALF = 340;

export const BASES = [P(-2500, -2500), P(2500, 2500)];
export const PLAZA_R = 760;
export const FOUNTAINS = [P(-2930, -2930), P(2930, 2930)];
export const SHOPS = [P(-2960, -2180), P(2960, 2180)];

const TOWERS_EAST = [P(-1206, -750), P(-2056, -1681)];
export const TOWERS = [TOWERS_EAST, TOWERS_EAST.map(flip)];

const CAMPS_EAST = [P(-1900, -300), P(-300, -1950)];
export const CAMPS = [...CAMPS_EAST, ...CAMPS_EAST.map(flip)];
export const CLEARING_R = 430;

const PATHS_EAST = [
  [P(-1900, -300), P(-1350, -1060)],
  [P(-1900, -300), P(-650, 650)],
  [P(-1900, -300), P(-2200, -1850)],
  [P(-300, -1950), P(-850, -760)],
  [P(-300, -1950), P(650, -650)],
  [P(-300, -1950), P(-1800, -2250)],
];
export const PATHS = [...PATHS_EAST, ...PATHS_EAST.map(([a, b]) => [flip(a), flip(b)])];
export const PATH_HALF = 170;

export const RIVER = { a: P(-2700, 2700), b: P(2700, -2700), half: 170, ford: 950 };

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function segmentInfo(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
  const t = len2 ? clamp(((px - a.x) * dx + (py - a.y) * dy) / len2, 0, 1) : 0;
  const nx = a.x + dx * t, ny = a.y + dy * t;
  return { d: Math.hypot(px - nx, py - ny), t, x: nx, y: ny };
}

export function distToLane(x, y) {
  let best = Infinity;
  for (let i = 1; i < LANE.length; i++) best = Math.min(best, segmentInfo(x, y, LANE[i - 1], LANE[i]).d);
  return best;
}

export function distToPaths(x, y) {
  let best = Infinity;
  for (const [a, b] of PATHS) best = Math.min(best, segmentInfo(x, y, a, b).d);
  return best;
}

export function distToClearing(x, y) {
  let best = Infinity;
  for (const c of CAMPS) best = Math.min(best, Math.hypot(x - c.x, y - c.y) - CLEARING_R);
  return best;
}

export function distToPlaza(x, y) {
  return Math.min(...BASES.map(b => Math.hypot(x - b.x, y - b.y) - PLAZA_R));
}

const RIVER_LEN = dist(RIVER.a, RIVER.b);
export function riverInfo(x, y) {
  const s = segmentInfo(x, y, RIVER.a, RIVER.b);
  return { d: s.d, along: s.t * RIVER_LEN - RIVER_LEN / 2 };
}

export function isWater(x, y) {
  return riverInfo(x, y).d < RIVER.half;
}

export function isWalkablePoint(x, y) {
  if (Math.abs(x) > MAP_HALF - 140 || Math.abs(y) > MAP_HALF - 140) return false;
  if (distToPlaza(x, y) < 0) return true;
  if (distToLane(x, y) < LANE_HALF) return true;
  if (distToClearing(x, y) < 0) return true;
  if (distToPaths(x, y) < PATH_HALF) return true;
  const r = riverInfo(x, y);
  return r.d < RIVER.half + 40 && Math.abs(r.along) < RIVER.ford;
}

// 行走格與「距離可走區幾格」的距離場（地形高度、樹木密度用）。
export const walk = new Uint8Array(GRID * GRID);
export const water = new Uint8Array(GRID * GRID);
export const cellCenter = i => P(-MAP_HALF + ((i % GRID) + 0.5) * CELL, -MAP_HALF + (Math.floor(i / GRID) + 0.5) * CELL);
for (let i = 0; i < GRID * GRID; i++) {
  const c = cellCenter(i);
  walk[i] = isWalkablePoint(c.x, c.y) ? 1 : 0;
  water[i] = isWater(c.x, c.y) ? 1 : 0;
}

export const openDistance = (() => {
  const d = new Int16Array(GRID * GRID).fill(-1);
  const queue = [];
  for (let i = 0; i < d.length; i++) if (walk[i] || water[i]) { d[i] = 0; queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], x = i % GRID, y = Math.floor(i / GRID);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
      const j = ny * GRID + nx;
      if (d[j] < 0) { d[j] = d[i] + 1; queue.push(j); }
    }
  }
  return d;
})();

export function cellIndex(x, y) {
  const ix = Math.floor((x + MAP_HALF) / CELL), iy = Math.floor((y + MAP_HALF) / CELL);
  if (ix < 0 || iy < 0 || ix >= GRID || iy >= GRID) return -1;
  return iy * GRID + ix;
}

export function isOpen(x, y) {
  const i = cellIndex(x, y);
  return i >= 0 && walk[i] === 1;
}

export function clearLine(a, b) {
  const steps = Math.ceil(dist(a, b) / 24);
  for (let i = 1; i <= steps; i++) {
    if (!isOpen(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)) return false;
  }
  return true;
}

export function nearestOpen(x, y) {
  if (isOpen(x, y)) return P(x, y);
  for (let r = 32; r < 1200; r += 32) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (isOpen(px, py)) return P(px, py);
    }
  }
  return P(x, y);
}

// 往前走一步；被擋時沿牆滑動。
export function stepToward(u, tx, ty, maxStep) {
  const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
  if (d < 1) return true;
  const s = Math.min(d, maxStep), mx = (dx / d) * s, my = (dy / d) * s;
  if (isOpen(u.x + mx, u.y + my)) { u.x += mx; u.y += my; }
  else if (isOpen(u.x + mx, u.y)) u.x += Math.sign(mx) * Math.min(Math.abs(mx) + Math.abs(my) * 0.6, s);
  else if (isOpen(u.x, u.y + my)) u.y += Math.sign(my) * Math.min(Math.abs(my) + Math.abs(mx) * 0.6, s);
  return d <= maxStep;
}

class MinHeap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }
  push(node, score) {
    const a = this.items;
    a.push([score, node]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top[1];
  }
}

const NEIGHBORS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

function nearestOpenCell(i) {
  const p = cellCenter(i), q = nearestOpen(p.x, p.y);
  return cellIndex(q.x, q.y);
}

export function findPath(from, to) {
  let start = cellIndex(from.x, from.y), goal = cellIndex(to.x, to.y);
  if (start < 0 || goal < 0) return [];
  if (!walk[start]) start = nearestOpenCell(start);
  if (!walk[goal]) goal = nearestOpenCell(goal);
  const gx = goal % GRID, gy = Math.floor(goal / GRID);
  const cost = new Float32Array(GRID * GRID).fill(Infinity);
  const parent = new Int32Array(GRID * GRID).fill(-1);
  const heap = new MinHeap();
  cost[start] = 0;
  heap.push(start, 0);
  let found = false;
  for (let iter = 0; heap.size && iter < 9000; iter++) {
    const i = heap.pop();
    if (i === goal) { found = true; break; }
    const x = i % GRID, y = Math.floor(i / GRID);
    for (const [dx, dy, w] of NEIGHBORS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
      const j = ny * GRID + nx;
      if (!walk[j] || (dx && dy && (!walk[y * GRID + nx] || !walk[ny * GRID + x]))) continue;
      const c = cost[i] + w;
      if (c >= cost[j]) continue;
      cost[j] = c;
      parent[j] = i;
      heap.push(j, c + Math.hypot(nx - gx, ny - gy));
    }
  }
  if (!found) return [];
  const cells = [];
  for (let i = goal; i !== -1 && i !== start; i = parent[i]) cells.push(cellCenter(i));
  cells.reverse();
  return smoothPath(from, cells, to);
}

function smoothPath(from, cells, to) {
  const points = [...cells];
  if (points.length && isOpen(to.x, to.y)) points[points.length - 1] = P(to.x, to.y);
  const out = [];
  let anchor = from;
  for (let i = 0; i < points.length; i++) {
    const next = points[i + 1];
    if (next && clearLine(anchor, next)) continue;
    out.push(points[i]);
    anchor = points[i];
  }
  return out;
}

// 兵線參數：把點投影到兵線上（0 = 東軍端，1 = 西軍端）。
const LANE_SEGMENTS = [];
let laneTotal = 0;
for (let i = 1; i < LANE.length; i++) {
  const len = dist(LANE[i - 1], LANE[i]);
  LANE_SEGMENTS.push({ a: LANE[i - 1], b: LANE[i], start: laneTotal, len });
  laneTotal += len;
}
export const LANE_LENGTH = laneTotal;

export function laneProgress(x, y) {
  let best = Infinity, s = 0;
  for (const seg of LANE_SEGMENTS) {
    const info = segmentInfo(x, y, seg.a, seg.b);
    if (info.d < best) { best = info.d; s = seg.start + info.t * seg.len; }
  }
  return s;
}

export function lanePoint(s) {
  const t = clamp(s, 0, LANE_LENGTH);
  const seg = LANE_SEGMENTS.find(sg => t <= sg.start + sg.len) ?? LANE_SEGMENTS.at(-1);
  const k = (t - seg.start) / seg.len;
  return P(seg.a.x + (seg.b.x - seg.a.x) * k, seg.a.y + (seg.b.y - seg.a.y) * k);
}
