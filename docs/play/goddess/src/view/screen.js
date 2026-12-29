// 樹、石頭、門擋住人或紅圈時怎麼辦：整個淡掉，後面看得清楚；沒擋了再慢慢變回來。
// 燈柱很細，擋到自己、自己正在打的那隻或頭目才淡。女神的床也不淡，被床擋住的人在擋住的地方畫一片單色的影子（cast.js）。
import { footing } from './land.js';
import { PITCH, WATER } from './stage.js';

export const SLOPE = .682, BIG = 3; // 往前一單位，畫面上往下多少；多高算大隻
const { abs, max, min, tan } = Math, TILT = tan(PITCH), GRID = 16; // 每一格圖記 16×16 個點有沒有東西
const BODY = [[-.17, .5], [.17, .5], [-.2, .72], [0, .62], [.2, .72], [-.12, .92], [.12, .92], [0, .8]], PART = 2; // 上半身看這幾個點（身高的幾倍）；蓋到幾點才算擋住
const LEGS = [[-.12, .1], [.12, .1], [-.12, .26], [.12, .26], [0, .4]], KNEE = 2; // 自己和頭目的下半身也看：蓋到兩點才算，腳邊的草不算
const WIDE = .48, KEEP = 1.18, ROW = 1; // 兩個人左右多近算疊在一起（兩人大小相加的幾倍）；已經排到前面的，要再離遠一點才排回去；隊友在大隻的後面多近，才畫在牠前面
const FAINT = .26, POLE = .26, LINGER = .3, AWAY = 6, BACK = 2; // 淡到剩多少（POLE：燈柱）、不擋了多久才開始變回來、變淡和變回來的速度

// 站在這裡離鏡頭多近：越往前越近，站得越高也越近（跟 cast.js 的 placed 是同一個算法）。只比前後的話，站在水裡的人會被站在岸上的人蓋住
const near = (x, z) => z + max(footing(x, z), WATER) * TILT;
export const rank = a => near(a.x, a.z) + a.ahead;

// 圖集裡每一格有東西的地方。看有沒有擋住人用的，粗略就好
export function outline(image, cells) {
  const c = document.createElement('canvas'); c.width = c.height = GRID; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  return cells.map(([x, y, w, h]) => { g.clearRect(0, 0, GRID, GRID); g.drawImage(image, x, y, w, h, 0, 0, GRID, GRID); return g.getImageData(0, 0, GRID, GRID).data.filter((_, i) => i % 4 === 3); });
}

export class Screens {
  constructor() { this.list = []; }
  // 這一格畫了哪些擋得住人的東西。o：場上的那一棵、那一塊，淡到剩多少（seen）記在它身上
  add(shape, o, thin) { this.list.push({ shape, o, thin }); }
  // 每一格開始：剛才有擋到人的變淡，沒有的變回來，再把清單清空重收
  begin(dt) {
    for (const { o, thin } of this.list) { o.held = o.solid ? 0 : max(0, (o.held ?? 0) - dt); o.seen = max(thin ? POLE : FAINT, min(1, (o.seen ?? 1) + (o.held > 0 ? -AWAY : BACK) * dt)); }
    this.list.length = 0;
  }
  // 這個人要看得到：擋住上半身的都淡掉。own：是不是自己、正在打的那隻或頭目，燈柱擋到也要淡
  reveal({ x, z, size }, own) {
    const at = near(x, z);
    for (const s of this.list) {
      const { o, thin } = s, away = (o.z - z) * SLOPE; if (thin && !own || o.z <= at + .05 || abs(o.x - x) > (o.size + size) * .62 || away > o.size * 1.3) continue;
      const over = part => part.filter(([px, py]) => solid(s, x + px * size, py * size + away)).length; if (over(BODY) >= (thin ? 1 : PART) || own && !thin && over(LEGS) >= KNEE) o.held = LINGER;
    }
  }
  // 地上這一點要看得到（紅圈用）
  bare(x, z) { for (const s of this.list) { const { o, thin } = s, away = (o.z - z) * SLOPE; if (!thin && away > .4 && away < o.size * 1.3 && abs(o.x - x) < o.size * .62 && solid(s, x, away)) o.held = LINGER; } }
  // 誰畫在前面：自己不會被別人蓋住，其他英雄跟大隻的站同一排時不會被蓋住。只改前後順序，位置不變。a.over 記著現在排在誰前面
  ahead(a, others, own) {
    const from = rank(a), was = a.over, over = new Set(); let front = from;
    for (const b of others) {
      const z = rank(b), loose = was?.has(b) ? KEEP : 1; if (b === a || z <= from || abs(b.x - a.x) >= (a.size + b.size) * WIDE * loose || (own ? (b.z - a.z) * SLOPE >= b.size * 1.2 * loose : b.z - a.z >= ROW * loose)) continue;
      over.add(b); front = max(front, z + (own ? .05 : .03 + (from - z) * .003));
    }
    a.over = over; return a.ahead + front - from;
  }
}
// 這張圖在那個位置有沒有東西（px、py：離鏡頭右邊多遠、離自己腳底多高）
function solid({ shape: { map, box: [bx, by, bw, bh] }, o: { x, size, face = 1 } }, px, py) {
  const u = ((px - x) * face / size - bx) / bw, v = 1 - (py / size - by) / bh; if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
  return map[(v * GRID | 0) * GRID + (u * GRID | 0)] > 120;
}
