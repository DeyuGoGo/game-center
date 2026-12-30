// 產生場景：排光照圖座標 → 給烤光照的檔案（work/bake）與給網頁的模型檔（docs/shop）
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildCab, buildStool, CAB, onFace, faceNormal, faceUp, TUBE, M } from '../src/scene/cab.js';
import { buildRoom, TUBES, SIGN, signAt, R, DOOR, ROOM } from '../src/scene/room.js';
import { CABS, cabX, STOOLS } from '../src/scene/layout.js';

const OUT = new URL('../work/bake/', import.meta.url).pathname, WEB = new URL(`../${process.env.SHOP ?? 'docs/shop'}/`, import.meta.url).pathname;
mkdirSync(OUT, { recursive: true }); mkdirSync(WEB, { recursive: true });

// ── 排光照圖：天際線法，四周留 gap 格邊 ──
function pack(charts, size, gap, tall = size) {
  const fit = tpm => {
    const boxes = charts.map((c, i) => { const [du, dv] = Array.isArray(c.density) ? c.density : [c.density, c.density]; let w = Math.max(2, Math.ceil(c.w * du * tpm) + 1), h = Math.max(2, Math.ceil(c.h * dv * tpm) + 1); const turn = h > w; if (turn) [w, h] = [h, w]; return { i, w, h, turn }; });
    boxes.sort((a, b) => b.h - a.h || b.w - a.w); let sky = [{ x: 0, y: 0, w: size }];
    for (const b of boxes) {
      const W = b.w + (b.w & 1) + gap * 2, H = b.h + (b.h & 1) + gap * 2; let best = null;   // 都湊成偶數，縮一半的光照圖才不會兩片混在一格
      if (W > size) return null;
      for (let k = 0; k < sky.length; k++) { const x = sky[k].x; if (x + W > size) break; let y = 0, left = W; for (let j = k; left > 0 && j < sky.length; j++) { y = Math.max(y, sky[j].y); left -= sky[j].w; } if (left <= 0 && y + H <= tall && (!best || y + H < best.y + H || (y === best.y && x < best.x))) best = { x, y }; }
      if (!best) return null; b.x = best.x + gap; b.y = best.y + gap;
      const next = []; for (const s of sky) { const e = s.x + s.w; if (e <= best.x || s.x >= best.x + W) next.push(s); else { if (s.x < best.x) next.push({ x: s.x, y: s.y, w: best.x - s.x }); if (e > best.x + W) next.push({ x: best.x + W, y: s.y, w: e - best.x - W }); } }
      next.push({ x: best.x, y: best.y + H, w: W }); next.sort((a, b2) => a.x - b2.x); sky = []; for (const s of next) { const l = sky.at(-1); l && l.y === s.y ? l.w += s.w : sky.push({ ...s }); }
    }
    return boxes;
  };
  let lo = 5, hi = 3000, best = null; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2, r = fit(m); if (r) { best = r; lo = m; } else hi = m; }
  const used = best.reduce((s, b) => s + b.w * b.h, 0) / size / tall; const at = []; for (const b of best) at[b.i] = b; return { at, tpm: lo, used };
}
// 每個頂點的光照圖座標（單位：格；整數 + 0.5 是格子中心）
function lightUV(g, at) {
  const out = new Float32Array(g.count * 2);
  for (let i = 0; i < g.count; i++) { const c = g.charts[g.chart[i]], b = at[g.chart[i]]; let u = c.w ? g.ab[i * 2] / c.w : 0, v = c.h ? g.ab[i * 2 + 1] / c.h : 0; if (b.turn) [u, v] = [v, u]; out[i * 2] = b.x + .5 + u * (b.w - 1); out[i * 2 + 1] = b.y + .5 + v * (b.h - 1); }
  return out;
}
// 把三角形畫進光照圖，每格記位置、法線、切向量
function raster(g, lm, size) {
  const P = new Float32Array(size * size * 3), N = new Float32Array(size * size * 3), U = new Float32Array(size * size * 3), V = new Float32Array(size * size * 3), hit = new Uint8Array(size * size);
  const p = g.p, n = g.n;
  for (let t = 0; t < g.idx.length; t += 3) {
    const [a, b, c] = [g.idx[t], g.idx[t + 1], g.idx[t + 2]], ax = lm[a * 2], ay = lm[a * 2 + 1], bx = lm[b * 2], by = lm[b * 2 + 1], cx = lm[c * 2], cy = lm[c * 2 + 1], D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(D) < 1e-9) continue;
    const e = 1e-3, x0 = Math.floor(Math.min(ax, bx, cx) - .5), x1 = Math.ceil(Math.max(ax, bx, cx) - .5), y0 = Math.floor(Math.min(ay, by, cy) - .5), y1 = Math.ceil(Math.max(ay, by, cy) - .5);
    const du = [0, 1, 2].map(k => ((p[b * 3 + k] - p[a * 3 + k]) * (cy - ay) - (p[c * 3 + k] - p[a * 3 + k]) * (by - ay)) / D), dv = [0, 1, 2].map(k => ((p[c * 3 + k] - p[a * 3 + k]) * (bx - ax) - (p[b * 3 + k] - p[a * 3 + k]) * (cx - ax)) / D);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const fx = x + .5, fy = y + .5, w1 = ((fx - ax) * (cy - ay) - (cx - ax) * (fy - ay)) / D, w2 = ((bx - ax) * (fy - ay) - (fx - ax) * (by - ay)) / D, w0 = 1 - w1 - w2;
      if (w0 < -e || w1 < -e || w2 < -e) continue; const i = y * size + x; if (hit[i]) continue; hit[i] = 1;
      let nx = 0, ny = 0, nz = 0; for (const [q, w] of [[a, w0], [b, w1], [c, w2]]) { for (let k = 0; k < 3; k++) P[i * 3 + k] += p[q * 3 + k] * w; nx += n[q * 3] * w; ny += n[q * 3 + 1] * w; nz += n[q * 3 + 2] * w; }
      const l = Math.hypot(nx, ny, nz) || 1; N[i * 3] = nx / l; N[i * 3 + 1] = ny / l; N[i * 3 + 2] = nz / l; for (let k = 0; k < 3; k++) { U[i * 3 + k] = du[k]; V[i * 3 + k] = dv[k]; }
    }
  }
  const list = []; for (let i = 0; i < hit.length; i++) if (hit[i]) list.push(i);
  const buf = new ArrayBuffer(list.length * 52), f = new Float32Array(buf), u = new Uint32Array(buf);
  list.forEach((i, k) => { f.set(P.subarray(i * 3, i * 3 + 3), k * 13); f.set(N.subarray(i * 3, i * 3 + 3), k * 13 + 3); f.set(U.subarray(i * 3, i * 3 + 3), k * 13 + 6); f.set(V.subarray(i * 3, i * 3 + 3), k * 13 + 9); u[k * 13 + 12] = i; });
  return { buf: new Uint8Array(buf), n: list.length };
}
// 圖表邊界圖：去雜訊時不要跨圖表混色
function chartMap(g, at, size, gap) { const m = new Uint16Array(size * size); at.forEach((b, i) => { for (let y = b.y - gap; y < b.y + b.h + (b.h & 1) + gap; y++) for (let x = b.x - gap; x < b.x + b.w + (b.w & 1) + gap; x++) if (x >= 0 && y >= 0 && x < size && y < size) m[y * size + x] = i + 1; }); return m; }

// ── 組場景 ──
const cab = buildCab(), stool = buildStool(), room = buildRoom();
const CAB_SIZE = 1024, ENV_SIZE = 2048, CAB_GAP = 2, ENV_GAP = 4;
const env = room; const roomCount = room.count, stoolAt = [];
for (const s of STOOLS) { const c = Math.cos(s.turn), q = Math.sin(s.turn); stoolAt.push(env.count); const copy = Object.assign(Object.create(Object.getPrototypeOf(stool)), stool, { mat: stool.mat.map(m => m === 20 && s.color ? 21 : m) }); env.append(copy, p => [p[0] * c + p[2] * q + s.x, p[1], -p[0] * q + p[2] * c + s.z], n => [n[0] * c + n[2] * q, n[1], -n[0] * q + n[2] * c]); }

const SLOT = { w: .46, h: .235, density: 1 }, pc = pack([...cab.charts, SLOT], CAB_SIZE, CAB_GAP), slot = pc.at.pop(), pe = pack(env.charts, ENV_SIZE, ENV_GAP), lc = lightUV(cab, pc.at), le = lightUV(env, pe.at);
console.log(`機台：${cab.count} 點 ${cab.idx.length / 3} 面，${(1000 / pc.tpm).toFixed(2)} 公釐／格，用掉 ${(pc.used * 100).toFixed(0)}%，${cab.charts.length} 片`);
console.log(`店面：${env.count} 點 ${env.idx.length / 3} 面，${(1000 / pe.tpm).toFixed(2)} 公釐／格，用掉 ${(pe.used * 100).toFixed(0)}%，${env.charts.length} 片`);
const parts = cab.panels.map(g => { const { at, tpm } = pack(g.charts, slot.w, CAB_GAP, slot.h); for (const b of at) { b.x += slot.x; b.y += slot.y; } return { g, at, tpm, lm: lightUV(g, at) }; });
console.log(`控制零件：${parts.map(p => `${p.g.count} 點 ${(1000 / p.tpm).toFixed(2)}`).join('、')} 公釐／格`);
const tc = raster(cab, lc, CAB_SIZE), te = raster(env, le, ENV_SIZE), count = [];
parts.forEach(({ g, at, lm }, i) => { const t = raster(g, lm, CAB_SIZE), m = chartMap(cab, pc.at, CAB_SIZE, CAB_GAP); chartMap(g, at, CAB_SIZE, CAB_GAP).forEach((v, k) => { if (v) m[k] = v + 4096; }); writeFileSync(`${OUT}texels-cab${i}.bin`, Buffer.concat([tc.buf, t.buf])); writeFileSync(`${OUT}charts-cab${i}.bin`, m); count.push(tc.n + t.n); });
writeFileSync(OUT + 'texels-env.bin', te.buf); writeFileSync(OUT + 'charts-env.bin', chartMap(env, pe.at, ENV_SIZE, ENV_GAP));

// ── 給烤光照的世界座標三角形：9 個浮點座標 + 6 個光照圖座標 + 材質、光源、圖塊 ──
const MAXT = CABS * cab.idx.length / 3 + parts.reduce((s, p) => s + p.g.idx.length / 3, 0) + env.idx.length / 3, pos = new Float32Array(MAXT * 9), luv = new Float32Array(MAXT * 6), meta = new Int32Array(MAXT * 4); let nt = 0;
const SKIP = new Set([R.glass, R.street, R.tapeWhite, R.tapeMint, R.tapeGlass]);   // 膠帶不擋光，不然底下的紙會黑一圈
function put(g, lm, dx, slab, lightOf) { for (let t = 0; t < g.idx.length; t += 3) { const m = g.mat[g.idx[t]]; if (slab === 8 && SKIP.has(m)) continue; for (let k = 0; k < 3; k++) { const i = g.idx[t + k]; pos.set([g.p[i * 3] + dx, g.p[i * 3 + 1], g.p[i * 3 + 2]], nt * 9 + k * 3); luv.set([lm[i * 2], lm[i * 2 + 1]], nt * 6 + k * 2); } meta.set([m, lightOf(g, g.idx[t], m, Math.min(g.p[g.idx[t] * 3 + 1], g.p[g.idx[t + 1] * 3 + 1], g.p[g.idx[t + 2] * 3 + 1]) < SIGN.c[1] + SIGN.red - .002), slab, 0], nt * 4); nt++; } }

// 光源：方片或圓管。group 0 日光燈、1 招牌、2 燈箱（每台一片）、3 門外、4 螢幕
const lights = [], add = l => lights.push(l) - 1;
TUBES.forEach(t => add({ kind: 1, group: 0, e: [t.e, t.e, t.e], c: [t.x, t.y, (t.z0 + t.z1) / 2], u: [0, 0, (t.z1 - t.z0) / 2], v: [t.r, 0, 0], n: [0, -1, 0] }));
const glow = JSON.parse(readFileSync(new URL('../src/scene/glow.json', import.meta.url)));   // 燈片自己的平均顏色（art.mjs 算的）
{ const P = signAt(), O = P(0, 0, 0), dir = v => P(...v).map((a, i) => a - O[i]), H = SIGN.h / 2 - .034; for (const s of [1, -1]) for (const [lo, hi, e] of [[SIGN.red, H, glow.sign], [-H, SIGN.red, glow.band]]) add({ kind: 0, group: 1, e, c: P(0, (lo + hi) / 2, s * (SIGN.t / 2 - .008)), u: dir([SIGN.w / 2 - .034, 0, 0]), v: dir([0, (hi - lo) / 2, 0]), n: dir([0, 0, s]) }); }
const mq0 = lights.length; { let a = null, b = null; const ids = []; for (let i = 0; i < cab.count; i++) if (cab.mat[i] === M.marquee) ids.push(i); const lo = [0, 1, 2].map(k => Math.min(...ids.map(i => cab.p[i * 3 + k]))), hi = [0, 1, 2].map(k => Math.max(...ids.map(i => cab.p[i * 3 + k]))); const c = lo.map((v, k) => (v + hi[k]) / 2); for (let i = 0; i < CABS; i++) add({ kind: 0, group: 2, e: glow.marquee[i], c: [c[0] + cabX(i), c[1], c[2]], u: [CAB.marquee.w / 2, 0, 0], v: faceUp.map(v => v * CAB.marquee.h / 2), n: faceNormal }); }
const st0 = lights.length; add({ kind: 0, group: 3, c: [ROOM.x1 + 1.5, DOOR.h / 2, (DOOR.z0 + DOOR.z1) / 2], u: [0, 0, (DOOR.z1 - DOOR.z0) / 2 + .6], v: [0, DOOR.h / 2, 0], n: [-1, 0, 0] });
const sc0 = lights.length; for (let i = 0; i < CABS; i++) add({ kind: 0, group: 4, c: [TUBE.center[0] + cabX(i), TUBE.center[1] + faceNormal[1] * .012, TUBE.center[2] + faceNormal[2] * .012], u: [CAB.tube.w / 2, 0, 0], v: faceUp.map(v => v * CAB.tube.h / 2), n: faceNormal });
for (let i = 0; i < CABS; i++) { put(cab, lc, cabX(i), i, (g, v, m) => m === M.screen ? sc0 + i : m === M.marquee ? mq0 + i : -1); put(parts[i].g, parts[i].lm, cabX(i), i, () => -1); }
put(env, le, 0, 8, (g, v, m, low) => { const p = [g.p[v * 3], g.p[v * 3 + 1], g.p[v * 3 + 2]]; if (m === R.tube) return TUBES.reduce((b, t, i) => Math.abs(t.x - p[0]) < Math.abs(TUBES[b].x - p[0]) ? i : b, 0); if (m === R.signFace) { const n = [g.n[v * 3], g.n[v * 3 + 1], g.n[v * 3 + 2]], f = lights[TUBES.length].n; return TUBES.length + (n[0] * f[0] + n[2] * f[2] > 0 ? 0 : 2) + (low ? 1 : 0); } return -1; });
writeFileSync(OUT + 'tri-pos.bin', new Uint8Array(pos.buffer, 0, nt * 36)); writeFileSync(OUT + 'tri-luv.bin', new Uint8Array(luv.buffer, 0, nt * 24)); writeFileSync(OUT + 'tri-meta.bin', new Uint8Array(meta.buffer, 0, nt * 16));
writeFileSync(OUT + 'scene.json', JSON.stringify({ tris: nt, cabs: CABS, cabX: Array.from({ length: CABS }, (_, i) => cabX(i)), cabSize: CAB_SIZE, envSize: ENV_SIZE, cabTexels: count, envTexels: te.n, lights }));

// ── 給網頁的模型：位置 16 位元量化、法線 8 位元、貼圖與光照圖座標 16 位元 ──
function web(name, g, lm, size, classes, like = null) {
  const kind = m => { const k = classes.findIndex(c => c.includes(m)); return k < 0 ? 0 : k; }, bins = classes.map(() => []); for (let t = 0; t < g.idx.length; t += 3) bins[kind(g.mat[g.idx[t]])].push(g.idx[t], g.idx[t + 1], g.idx[t + 2]);
  const order = bins.flat(), groups = []; let from = 0; for (const b of bins) { groups.push([from, b.length]); from += b.length; }
  const n = g.count, lo = like?.lo ?? [0, 1, 2].map(k => { let m = 1e9; for (let i = k; i < g.p.length; i += 3) m = Math.min(m, g.p[i]); return m; }), hi = like?.hi ?? [0, 1, 2].map(k => { let m = -1e9; for (let i = k; i < g.p.length; i += 3) m = Math.max(m, g.p[i]); return m; });
  let u0 = 1e9, u1 = -1e9; for (const x of g.uv) { u0 = Math.min(u0, x); u1 = Math.max(u1, x); }
  if (like) { u0 = like.u0; u1 = like.u1; }
  const P = new Uint16Array(n * 4), N = new Int8Array(n * 4), T = new Uint16Array(n * 2), L = new Uint16Array(n * 2), I = n > 65535 ? new Uint32Array(order) : new Uint16Array(order);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 4 + k] = Math.round((g.p[i * 3 + k] - lo[k]) / (hi[k] - lo[k]) * 65535); N[i * 4 + k] = Math.round(g.n[i * 3 + k] * 127); } P[i * 4 + 3] = g.mat[i] + (g.owner ? (g.owner[i] + 1) * 64 : 0); for (let k = 0; k < 2; k++) { T[i * 2 + k] = Math.round((g.uv[i * 2 + k] - u0) / (u1 - u0) * 65535); L[i * 2 + k] = Math.round(lm[i * 2 + k] / size * 65535); } }
  const parts = [P, N, T, L, I], total = parts.reduce((s, a) => s + (a.byteLength + 3 & ~3), 0), out = new Uint8Array(total); let o = 0; const off = []; for (const a of parts) { off.push(o); out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o); o += a.byteLength + 3 & ~3; }
  writeFileSync(`${WEB}${name}.bin`, out); return { count: n, index: g.idx.length, groups, wide: n > 65535, lo, hi, u0, u1, off };
}
// 每台的控制零件併成一份；材質編號加 (第幾台 + 1) × 64，著色器才知道是哪台的
const all = new cab.constructor(), allLM = new Float32Array(parts.reduce((s, p) => s + p.g.count * 2, 0)); all.owner = []; { let at = 0; parts.forEach(({ g, lm }, i) => { all.append(g); allLM.set(lm, at); at += lm.length; for (let k = 0; k < g.count; k++) all.owner.push(i); }); } all.uv.fill(0);
const body = web('cab', cab, lc, CAB_SIZE, [[], [M.screen], [M.marquee]]);
const head = { cab: body, panel: web('panel', all, allLM, CAB_SIZE, [[]], body), env: web('room', env, le, ENV_SIZE, [[], [R.tube, R.signFace, R.street], [R.floor], [R.glass]]), roomCount, stoolAt };
writeFileSync(WEB + 'shop.json', JSON.stringify(head));
