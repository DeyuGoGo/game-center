// 遊戲規則用的數學。每台電腦要算出一模一樣的結果，所以不用各家瀏覽器可能有出入的 Math.sin、Math.atan2。
export const RATE = 30, DT = 1 / RATE, TAU = 6.283185307179586;

export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
export const len = (x, z) => Math.sqrt(x * x + z * z);
export const gap = (a, b) => len(a.x - b.x, a.z - b.z);
export const near = (a, x, z, r) => { const dx = a.x - x, dz = a.z - z; return dx * dx + dz * dz <= r * r; };

export function sin(angle) {
  let x = angle - TAU * Math.floor(angle / TAU + .5); // 收進 -π～π
  if (x > TAU / 4) x = TAU / 2 - x; else if (x < -TAU / 4) x = -TAU / 2 - x;
  const y = x * x;
  return x * (1 + y * (-1 / 6 + y * (1 / 120 + y * (-1 / 5040 + y / 362880))));
}
export const cos = angle => sin(angle + TAU / 4);

// 朝向目標的單位向量；重疊時用備用方向。
export function toward(ax, az, bx, bz, fx = 1, fz = 0) {
  const dx = bx - ax, dz = bz - az, l = len(dx, dz);
  return l > 1e-5 ? [dx / l, dz / l, l] : [fx, fz, 0];
}
export const turn = (x, z, angle) => { const c = cos(angle), s = sin(angle); return [x * c - z * s, x * s + z * c]; };

// 固定亂數：state 存在世界裡，回傳 0～1。
export function random(world) {
  world.seed = (world.seed + 0x6D2B79F5) | 0;
  let t = Math.imul(world.seed ^ (world.seed >>> 15), 1 | world.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (world, a, b) => a + (b - a) * random(world);
export const pick = (world, list) => list[Math.floor(random(world) * list.length)];

// 點到線段的距離。
export function toSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 > 0 ? clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1) : 0;
  return len(px - ax - dx * t, pz - az - dz * t);
}

export const far2 = (u, x, z) => (u.x - x) * (u.x - x) + (u.z - z) * (u.z - z); // 距離的平方，排序用
