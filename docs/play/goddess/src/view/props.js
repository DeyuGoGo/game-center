// 場景擺設：石頭、花草、夜燈、出兵的門、水上的蓮葉。都是立著的 3D 質感圖，會吃光、有影子。
import { CLEARINGS, GATES, LAMPS, LANES, POOL, ROCKS, SEASONS, seasonAt, HALF } from '../sim/map.js';
import { dice } from './trees.js';
import { poolEdge } from './land.js';
import { U } from './light.js';
import { FX, FX2, MODE } from './vfx.js';
import { Shelf } from './shelf.js';

const { hypot, cos, sin, PI, abs, min } = Math, LIGHT = { spring: [1.0, .62, .46], summer: [.96, .84, .40], autumn: [1.0, .58, .25], winter: [.52, .62, .78] };
const MIST = 5, DUSK = [.012, .014, .05, .34]; // 出兵的門壓暗一點，頭目站在前面時才是主角
const LAMP_TALL = 4.7, LAMP_REACH = 10, POST = { tall: 3.3, reach: 6.8, at: 14.1, side: 3.25 }, SHEETS = [...SEASONS.flatMap(s => [`props-${s}`, `props2-${s}`]), 'lamps', 'gates-a', 'gates-b'];
// 每一季兩張圖。第一張：0、1 大石頭　2～4 花草　5 貓頭鷹石像；第二張：0 立石　1 碎石　2 倒木或樹樁　3～5 花草。冬天第一張的 1 是大冰晶、3 才是石頭，用的時候對調。CALM：花草的顏色收多少，怪和人才會比花搶眼
const FIRST = 'props', NEXT = 'props2', CALM = -.24, PLANTS = [[FIRST, 2], [FIRST, 3], [FIRST, 4], [NEXT, 3], [NEXT, 4], [NEXT, 5]], OWL = [FIRST, 5], RUBBLE = [NEXT, 1], LOG = [NEXT, 2], swap = (season, set, cell) => season === 'winter' && set === FIRST && (cell === 1 || cell === 3) ? 4 - cell : cell;
const laneGap = (x, z) => { let best = 1e9; for (const s of SEASONS) for (const p of LANES[s]) best = min(best, hypot(p[0] - x, p[1] - z)); return best; };

function arrange() {
  const rand = dice(4242), out = [], far = (x, z, d) => out.every(o => hypot(o.x - x, o.z - z) > d), put = o => out.push({ y: 0, breath: -1, face: rand() < .5 ? 1 : -1, ...o });
  const add = ([set, cell], x, z, size, more) => { const season = seasonAt(x + (rand() - .5) * 3, z + (rand() - .5) * 3); put({ sheet: `${set}-${season}`, cell: swap(season, set, cell), x, z, size, ...more }); };
  ROCKS.forEach(([x, z, r], i) => rocks(add, rand, x, z, r, i));
  // 花草多半長在路邊和石頭旁，一叢一叢的
  for (let i = 0; i < 1500; i++) {
    const x = (rand() * 2 - 1) * (HALF + 6), z = (rand() * 2 - 1) * (HALF + 6), road = laneGap(x, z), r = hypot(x, z);
    if (road < 3.6 || r < 16.2 || !far(x, z, 2.1) || ROCKS.some(k => hypot(k[0] - x, k[1] - z) < k[2] + .9) || CLEARINGS.some(c => hypot(c[0] - x, c[1] - z) < 3.4)) continue;
    const near = road < 6.2 || r < 19 || ROCKS.some(k => hypot(k[0] - x, k[1] - z) < k[2] + 2.6); if (rand() > (near ? .62 : .13)) continue;
    const pick = rand();
    if (pick < .025) add(OWL, x, z, 2.7); else if (pick < .08) add(LOG, x, z, 2.6 + rand() * .5); else if (pick < .16) add(RUBBLE, x, z, 2 + rand() * .8);
    else { const [here, there] = PLANTS.filter(() => rand() < .5).concat(PLANTS), size = 1.5 + rand() * .7; add(here, x, z, size, { breath: rand(), glow: CALM }); if (rand() < .45) add(there, x + (rand() < .5 ? -1 : 1) * (.8 + rand() * .3), z + .35 + rand() * .4, size * .66, { breath: rand(), glow: CALM }); } // 兩種花草湊一叢，一大一小
  }
  return out;
}
// 一堆石頭：主體四種搭法輪流，外圈再放碎石和小草，才不會每一堆都長一樣
function rocks(add, rand, x, z, r, i) {
  const big = [[FIRST, 0], [FIRST, 1], [NEXT, 0]], side = rand() < .5 ? -1 : 1, front = z + r * .52;
  if (r < 1.9) add(i % 3 ? big[i % 2] : LOG, x, front, r * (i % 3 ? 2.7 : 2.3));
  else if (i % 3 === 0) { add(big[0], x - side * r * .22, front, r * 2.45); add(big[1], x + side * r * .72, front - r * .5, r * 1.75); }
  else if (i % 3 === 1) { add(big[2], x - side * r * .34, front - r * .45, r * 2.9); add(big[1], x + side * r * .3, front, r * 2.05); add(big[2], x - side * r * .82, front - r * .1, r * 1.55); }
  else { add(big[1], x - side * r * .1, front, r * 2.4); add(LOG, x + side * r * .62, front + r * .12, r * 1.5); }
  add(RUBBLE, x + side * r * .75, front + r * .3, 1.5 + rand() * .7); add(PLANTS[Math.floor(rand() * PLANTS.length)], x - side * r * .8, front + r * .28, 1.4 + rand() * .5, { breath: rand(), glow: CALM });
}
function lilies() {
  const rand = dice(99), out = [];
  for (let i = 0; i < 900 && out.length < 30; i++) { const a = rand() * PI * 2, r = POOL[0] + rand() * (POOL[1] - POOL[0]), x = cos(a) * r, z = sin(a) * r; if (poolEdge(x, z) < .55 || out.some(o => hypot(o.x - x, o.z - z) < .95)) continue; if (noiseless(x, z) && rand() < .8) continue; out.push({ x, z, cell: Math.floor(rand() * 5), size: .95 + rand() * .55, turn: rand() * PI * 2, phase: rand() * 9 }); }
  return out.map(p => ({ ...p, look: 'lily' + p.cell }));
}
// 落在水上的花瓣和葉子：一片一片的，被風吹到岸邊聚成幾堆，掉的是旁邊那一季的
const FALLEN = { spring: ['blossom'], summer: ['leaf'], autumn: ['maple', 'ginkgo'], winter: ['snow'] }, HEAPS = 34, HEAP = [2, 6], BANK = [.12, .8]; // 幾堆、一堆幾片、離岸邊多遠
function fallen() {
  const rand = dice(41), out = [], pick = list => list[Math.floor(rand() * list.length)];
  for (let i = 0, left = HEAPS; i < 900 && left > 0; i++) {
    const a = rand() * PI * 2, r = POOL[0] + rand() * (POOL[1] - POOL[0]), x = cos(a) * r, z = sin(a) * r, e = poolEdge(x, z); if (e < BANK[0] || e > BANK[1]) continue; left--;
    for (let n = HEAP[0] + Math.floor(rand() ** 2 * (HEAP[1] - HEAP[0] + 1)); n > 0; n--) { const px = x + (rand() - .5) * 1.5, pz = z + (rand() - .5) * 1.1; if (poolEdge(px, pz) > .1) out.push({ x: px, z: pz, look: pick(FALLEN[seasonAt(px, pz)]), size: .17 + rand() * .15, turn: rand() * PI * 2, phase: rand() * 9 }); }
  }
  return out;
}
const noiseless = (x, z) => sin(x * .9 + 1) * cos(z * .8) < .1; // 蓮葉成群，不要平均撒滿

// 四座橋頭各立一對小燈柱，純裝飾。
function posts() { return SEASONS.flatMap(season => { const [gx, gz] = GATES[season], k = Math.SQRT1_2, dx = Math.sign(gx) * k, dz = Math.sign(gz) * k; return [-1, 1].map(side => ({ at: [dx * POST.at - dz * POST.side * side, dz * POST.at + dx * POST.side * side], season, lit: true, level: 1, post: true })); }); }

export class Props {
  constructor(world) { this.world = world; this.shelf = new Shelf(world); this.still = arrange(); this.gates = SEASONS.map(s => ({ x: GATES[s][0], z: GATES[s][1] - 1.6, size: 9.4, tone: DUSK })); this.pads = [...lilies(), ...fallen()]; this.lamps = LAMPS.map(l => ({ ...l, lit: true, level: 1 })); this.lights = [...this.lamps, ...posts()]; }
  async load() { await Promise.all([...SHEETS.map(s => s.startsWith('props') ? this.world.cast.load(s, 120, { screen: true }) : this.world.cast.load(s, 24, { screen: true, thin: s === 'lamps', broad: s !== 'lamps' }))]); }
  step(dt) {
    const { cast, stage, vfx, mood, marks } = this.world, { x: fx, z: fz } = stage.focus, d = stage.dist, seen = (o, m = 0) => abs(o.x - fx) < d * .72 + 5 + m && o.z - fz > -d * .78 - 5 - m && o.z - fz < d * .42 + 7 + m;
    for (const o of this.still) if (seen(o)) { cast.troupes[o.sheet].put(o.cell, o); marks.put(0, o.x, 0, o.z - .1, o.size * .36, o.size * .2, 0, [0, 0, .02], .55); }
    const time = this.world.time; this.shelf.step(dt);
    SEASONS.forEach((s, i) => {
      const g = this.gates[i], { x } = g; if (!seen(g, 8)) return;
      cast.troupes[i < 2 ? 'gates-a' : 'gates-b'].put(i % 2, g); marks.put(0, x, 0, g.z + .5, 3.1, 1.5, 0, [.010, .004, .05], .9); // 門裡的黑漫到地上，門檻才不會是一條硬邊
      vfx.once({ look: FX.glow, mode: MODE.flat, x, y: .06, z: g.z + .9, size: 8.5, wide: 1.5, color: [.20, .08, .85], alpha: .34 + .08 * sin(time * 1.7 + i) });
      for (let n = -2; n < 3; n++) { const at = stage.lift(x + n * .95, g.z + .3, .16, .25); vfx.once({ look: FX2.fog, ...at, size: 1.9 * at.k, wide: n % 2 ? 1 : -1, rot: sin(time * .4 + n * 2) * .3, color: [.16, .07, .5], alpha: .62, glow: .1 }); } // 門檻上固定蓋一排霧
      for (let n = 0; n < MIST; n++) { // 門裡的霧貼著地往外漫，蓋掉門檻那條直線
        const p = (time * .13 + n / MIST + i * .13) % 1, side = n % 2 ? 1 : -1, at = stage.lift(x + side * (.3 + p * 2.7), g.z + .45 + p * 1.6, .35 + p * .2, .2);
        vfx.once({ look: FX2.fog, ...at, size: (2.3 + p * 2.4) * at.k, wide: side, rot: side * p * .4, color: [.26, .10, .74], alpha: sin(p * PI) * .55, glow: .3 });
      }
    });
    const near = [];
    this.lights.forEach((l, i) => {
      const [x, z] = l.at, o = { x, z }; l.level += ((l.lit ? 1 : 0) - l.level) * min(1, dt * 5); near.push([hypot(x - fx, z - fz), l, i]); if (!seen(o, 5)) return;
      const k = l.level * mood.lamp * (.93 + .07 * sin(time * 7 + i * 3) * sin(time * 11.3 + i)), c = LIGHT[l.season], tall = l.post ? POST.tall : LAMP_TALL, y = tall * .76, wide = tall / LAMP_TALL;
      const card = l.card ??= { x, z, size: tall }, left = card.seen ?? 1; card.glow = l.lit ? .5 * k : 0; cast.troupes.lamps.put(SEASONS.indexOf(l.season) + (l.lit ? 0 : 4), card); // 擋到自己時會變淡，光暈跟著淡
      marks.put(0, x, 0, z, 1.05 * wide, .7 * wide, 0, [0, 0, .02], .6);
      if (l.level > .05) { const at = stage.lift(x, z, y, .3); vfx.once({ look: FX.glow, ...at, size: 7 * wide * at.k, color: c, alpha: .10 * k * left }); vfx.once({ look: FX.glow, ...at, size: 2.5 * wide * at.k, color: c, alpha: .13 * k * left }); }
    });
    near.sort((a, b) => a[0] - b[0]); const slots = U.uLamp.value.length - 1;
    for (let i = 0; i < slots; i++) { const l = near[i]?.[1], c = l && LIGHT[l.season], k = l ? l.level * mood.lamp * (l.post ? 1.0 : 1.55) : 0; if (l) U.uLamp.value[i].set(l.at[0], l.post ? 2.5 : 3.2, l.at[1] + .7, l.post ? POST.reach : LAMP_REACH); U.uLampColor.value[i].set(...(l ? c.map(v => v * k) : [0, 0, 0])); }
    U.uLamp.value[slots].set(0, 5.2, 2.4, 14); U.uLampColor.value[slots].set(...mood.her); // 女神自己也發著淡淡的光
    for (const p of this.pads) if (seen(p)) vfx.once({ look: p.look, mode: MODE.flat, loose: true, x: p.x + sin(time * .5 + p.phase) * .05, y: -.105, z: p.z + cos(time * .43 + p.phase) * .05, rot: p.turn + sin(time * .3 + p.phase) * .06, size: p.size, color: this.world.tint, glow: 0 });
  }
}
