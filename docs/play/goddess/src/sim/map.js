// 地圖：女神在正中間，四個角落出兵。每條路都是 S 形，要轉三個彎才走得到女神。
// x 往右、z 往下（靠近鏡頭），角色大約 2 單位高。四條路是同一條路轉 90 度，四邊一樣長。
import { clamp, len } from './math.js';

export const HALF = 57, ALTAR = 5.6, POOL = [7.4, 12.6]; // 活動範圍、女神床的半徑、淺水池的內外圈
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

// 以右上角（春）畫一條，其他三條每次轉 90 度：右下夏、左下秋、左上冬。
const TRAIL = [[53, -51], [46, -51.5], [37, -50], [29, -46], [24.5, -39.5], [26, -32.5], [32, -28.5], [38.5, -24.5], [40, -18], [35, -12.8], [27, -12.6], [19.5, -15], [13.4, -13], [8.4, -8.4], [4.6, -4.5]];
const spin = ([x, z], times) => { for (let i = 0; i < times; i++) [x, z] = [-z, x]; return [x + 0, z + 0]; };
export const around = (point, season) => spin(point, SEASONS.indexOf(season));

// 用平滑曲線把轉折點接起來，大約每 1.6 單位一點。
function smooth(points) {
  const out = [], at = i => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.max(2, Math.round(len(c[0] - b[0], c[1] - b[1]) / 1.6));
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
    }
  }
  return [...out, points[points.length - 1]];
}
const LINE = smooth(TRAIL);
export const LANES = Object.fromEntries(SEASONS.map((season, i) => [season, LINE.map(p => spin(p, i))]));
export const GATES = Object.fromEntries(SEASONS.map(season => [season, LANES[season][0]]));
// 從每一點走到底還有多遠，用來判斷誰離女神最近。
export const LEFT = LINE.map((_, i) => LINE.slice(i + 1).reduce((sum, p, j) => sum + len(p[0] - LINE[i + j][0], p[1] - LINE[i + j][1]), 0));
export const LANE_LENGTH = LEFT[0];

// 夜燈：每條路外、中、內各一盞，擺在路旁。
const LAMP_SPOTS = [['outer', [27.6, -37.6]], ['middle', [35.6, -21.2]], ['inner', [16.6, -10.6]]];
export const LAMPS = SEASONS.flatMap(season => LAMP_SPOTS.map(([ring, p]) => ({ season, ring, at: around(p, season) })));

// 四邊的空地：寶箱會出現在這裡。
export const CLEARINGS = [[6, -36], [36, 6], [-6, 36], [-36, -6]];

// 擋路的石堆與樹叢（圓形）。每個彎的內側都有一堆，路才有理由彎。
const HILLS = [
  [36.5, -39.5, 3.4], [41.5, -34.5, 2.8], [33, -35.8, 1.7], // 第一個彎裡面的小山
  [30.5, -20.4, 3.2], [25.6, -23.6, 2.3], [34, -17.2, 1.4], // 第二個彎裡面的小山
  [47.5, -24, 2.6], [47, -14.5, 2.2], [18.6, -38, 2.4], [20.5, -47, 2.2], [17.8, -28.5, 1.8], [44.5, -44.8, 1.8],
  [23.5, -6.8, 1.6], [6.5, -21.5, 1.5], [12.5, -22, 1.3],
];
export const ROCKS = SEASONS.flatMap((season, i) => HILLS.map(([x, z, r]) => [...spin([x, z], i), r]));
export const BLOCKS = [[0, 0, ALTAR], ...ROCKS];

// 女神床旁邊，買東西、轉職都要在這個範圍裡。
export const HOME = 15;
export const START = [[0, 9.6], [-3.2, 9.4], [3.2, 9.4], [-6, 8.4], [6, 8.4], [-8.4, 6.2], [8.4, 6.2], [0, 11.8]];

// 把點推出障礙物、拉回場內。石頭疊在一起時，推出這顆可能又推進那顆，所以多推幾次。
export function settle(x, z, r) {
  for (let pass = 0, hit = true; hit && pass < 8; pass++) {
    hit = false;
    for (const [bx, bz, br] of BLOCKS) {
      const dx = x - bx, dz = z - bz, d2 = dx * dx + dz * dz, least = br + r;
      if (d2 < least * least - 1e-6) { const d = Math.sqrt(d2), k = d > 1e-4 ? least / d : 1; x = bx + (d > 1e-4 ? dx * k : least); z = bz + (d > 1e-4 ? dz * k : 0); hit = true; }
    }
  }
  return [clamp(x, -HALF, HALF), clamp(z, -HALF, HALF)];
}
// 哪個季節的地盤。
export const seasonAt = (x, z) => x >= 0 ? (z < 0 ? 'spring' : 'summer') : (z < 0 ? 'winter' : 'autumn');
