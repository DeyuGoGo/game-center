// 找路。石頭常常兩三顆疊成一堆，只顧著繞最近的那一顆會卡在凹縫裡走不出來。
// 所以先把每顆石頭外圍的落腳點連成一張網，走不直的時候就照網上最短的那條走。
import { BLOCKS, HALF } from './map.js';
import { TAU, cos, len, sin } from './math.js';

const SIZES = [.56, .95, 1.7]; // 小兵和英雄、精英、頭目各用一張網
const ROOM = .14, SLACK = .14; // 落腳點離石頭多遠；貼著石頭走的時候，容許擦進去多少（真的擦到會被推出來，等於順著邊滑）
const FRESH = 8, MOVED = .8, FARTHER = .22, CLOSE = .3; // 目標移動了，最快隔幾拍才重找；移動多少才算（目標越遠越不用急：遠近的幾成）；離落腳點多近就算到了

// 從 a 直直走到 b 會不會撞到石頭。slack：對 a 正貼著的那顆石頭放寬多少；別顆不放寬，不然會想從鑽不過去的縫硬擠
function clear(ax, az, bx, bz, r, slack = 0) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  for (const [cx, cz, cr] of BLOCKS) {
    const rx = cx - ax, rz = cz - az, along = rx * dx + rz * dz;
    if (along <= 0) continue;
    const t = along >= l2 ? 1 : along / l2, px = rx - dx * t, pz = rz - dz * t, R = cr + r, d2 = px * px + pz * pz;
    if (d2 >= R * R) continue;
    if (Math.sqrt(d2) < Math.min(len(rx, rz) < R + slack ? R - slack : R, len(cx - bx, cz - bz) - .02)) return false;
  }
  return true;
}

function ringOf([cx, cz, cr], i, size) {
  const n = cr > 3 ? 12 : 8, R = (cr + size + ROOM) / cos(TAU / n / 2), out = [];
  for (let k = 0; k < n; k++) {
    const x = cx + cos(TAU * k / n) * R, z = cz + sin(TAU * k / n) * R;
    if (x > -HALF && x < HALF && z > -HALF && z < HALF && BLOCKS.every(([ox, oz, or], j) => j === i || len(x - ox, z - oz) > or + size + .02)) out.push([x, z]);
  }
  return out;
}
function weave(size) {
  const nodes = BLOCKS.flatMap((b, i) => ringOf(b, i, size)), links = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const [ax, az] = nodes[i], [bx, bz] = nodes[j];
    if (clear(ax, az, bx, bz, size)) { const d = len(ax - bx, az - bz); links[i].push([j, d]); links[j].push([i, d]); }
  }
  return { nodes, links };
}
const NETS = SIZES.map(weave), netFor = r => NETS[Math.max(0, SIZES.findIndex(s => s >= r - 1e-6))];

// 最短路：起點和終點先接上看得到的落腳點，再一路挑「走過的＋還剩的直線距離」最短的往外找
function route(ax, az, bx, bz, r) {
  const { nodes, links } = netFor(r), n = nodes.length, left = nodes.map(([x, z]) => len(x - bx, z - bz));
  const cost = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  let open = [], best = Infinity, last = -1;
  nodes.forEach(([x, z], i) => { if (clear(ax, az, x, z, r, SLACK)) { cost[i] = len(x - ax, z - az); open.push(i); } });
  while (open.length) {
    let at = 0; for (let k = 1; k < open.length; k++) if (cost[open[k]] + left[open[k]] < cost[open[at]] + left[open[at]]) at = k;
    const i = open[at]; open[at] = open[open.length - 1]; open.pop();
    if (done[i]) continue; done[i] = 1;
    if (cost[i] + left[i] >= best) break;
    if (clear(nodes[i][0], nodes[i][1], bx, bz, r)) { best = cost[i] + left[i]; last = i; continue; }
    for (const [j, d] of links[i]) if (!done[j] && cost[i] + d < cost[j]) { cost[j] = cost[i] + d; from[j] = i; open.push(j); }
  }
  if (last < 0) return null;
  const out = []; for (let i = last; i >= 0; i = from[i]) out.push(nodes[i]);
  return out.reverse();
}

// 看不看得到：中間沒有石頭擋著
export const visible = (a, b) => clear(a.x, a.z, b.x, b.z, .1);

// 現在該往哪一點走：看得到目標就直接去，看不到就照找好的路一站一站走。找不到路回傳 null
export function aim(u, tx, tz) {
  const r = u.r, sees = (x, z) => clear(u.x, u.z, x, z, r, SLACK);
  if (sees(tx, tz)) { u.trail = null; return [tx, tz]; }
  let t = u.trail;
  if (t) { t.age++; while (t.i < t.stops.length - 1 && sees(...t.stops[t.i + 1])) t.i++; }
  const lost = t && !sees(...t.stops[t.i]), moved = t && len(t.x - tx, t.z - tz) > Math.max(MOVED, FARTHER * len(u.x - tx, u.z - tz)), there = t && len(t.stops[t.i][0] - u.x, t.stops[t.i][1] - u.z) < CLOSE;
  if (!t || (lost || moved || there) && t.age >= FRESH) {
    const stops = route(u.x, u.z, tx, tz, u.r);
    if (!stops) { u.trail = null; return null; }
    t = u.trail = { x: tx, z: tz, stops, i: 0, age: 0 };
  }
  return t.stops[t.i];
}
