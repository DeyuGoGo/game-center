// 樹：立著的 3D 質感圖，每季兩種。樹冠跟著陣風輕輕動；擋到人時怎麼辦看 screen.js。
import { CLEARINGS, HALF, LAMPS, LANES, ROCKS, SEASONS, seasonAt } from '../sim/map.js';
import { REACH } from './land.js';

export function dice(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const { abs, hypot, max, min } = Math, TALL = 8.6, SLOPE = 1.47; // TALL：整格圖的高度；SLOPE：一單位高的東西會遮住後面多深的地
const laneGap = (x, z) => { let best = 1e9; for (const s of SEASONS) for (const p of LANES[s]) best = min(best, hypot(p[0] - x, p[1] - z)); return best; };
// 站在路的南邊會把路擋住，這種位置不種。
const blocks = (x, z, tall, wide) => SEASONS.some(s => LANES[s].some(p => abs(p[0] - x) < wide && z - p[1] > 0 && z - p[1] < tall * SLOPE + 1.6));

function plant() {
  const rand = dice(77), list = [], far = (x, z, d) => list.every(t => hypot(t.x - x, t.z - z) > d);
  for (let i = 0; i < 6000; i++) {
    const x = (rand() * 2 - 1) * (REACH - 3), z = (rand() * 2 - 1) * (REACH - 3), edge = max(abs(x), abs(z)) > HALF + 2, cell = rand() < .58 ? 0 : 1, k = edge ? .95 + rand() * .3 : .74 + rand() * .22;
    if (!far(x, z, edge ? 5 : 7.4) || laneGap(x, z) < (edge ? 6.5 : 5) || hypot(x, z) < 21 || blocks(x, z, TALL * k * .8, 3.6 + k * 1.6)) continue;
    if (CLEARINGS.some(c => hypot(c[0] - x, c[1] - z) < 7.5) || LAMPS.some(l => abs(l.at[0] - x) < 4 && z - l.at[1] > -1.5 && z - l.at[1] < 10) || ROCKS.some(r => hypot(r[0] - x, r[1] - z) < r[2] + 2.2)) continue;
    if (!edge && rand() < .3) continue;
    list.push({ sheet: `trees-${seasonAt(x + (rand() - .5) * 7, z + (rand() - .5) * 7)}`, cell, x, z, size: TALL * k, face: rand() < .5 ? 1 : -1 });
  }
  return list.sort((a, b) => b.z - a.z);
}

export class Grove {
  constructor(world) { this.world = world; this.list = plant(); }
  async load() { await Promise.all(SEASONS.map(s => this.world.cast.load(`trees-${s}`, 60, { sway: 1, screen: true }))); }
  step() {
    const { cast, marks, stage } = this.world, { x: fx, z: fz } = stage.focus, d = stage.dist;
    for (const t of this.list) {
      if (abs(t.x - fx) > d * .8 + 9 || t.z - fz < -d * 1.05 - 8 || t.z - fz > d * .5 + 16) continue;
      cast.troupes[t.sheet].put(t.cell, t); marks.put(0, t.x, 0, t.z + .1, t.size * .3, t.size * .17, 0, [0, 0, .02], .62);
    }
  }
}
