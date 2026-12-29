// 造型工具。單位是公尺；x 沿著機台排、y 向上、z 朝向玩家。
// 每一片曲面都是一張「圖表」，自帶攤平座標（公尺），之後才排進光照圖。
import { ShapeUtils, Vector2 } from 'three';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.ab = []; this.chart = []; this.mat = []; this.idx = []; this.charts = []; }
  get count() { return this.p.length / 3; }

  open(w, h, density, tag = '') { this.charts.push({ w, h, density, tag }); return this.charts.length - 1; }
  vert(p, n, uv, ab, chart, mat) { this.p.push(...p); this.n.push(...n); this.uv.push(...uv); this.ab.push(...ab); this.chart.push(chart); this.mat.push(mat); return this.count - 1; }

  // 參數曲面。f(s, t) 回傳位置；法線由相鄰格點算，out(p, s, t) 指出哪邊是外面。uv(s, t, p) 是貼圖座標。
  grid(nu, nv, f, { mat, out, uv = (s, t) => [s, t], density = 1, wrap = false, normal = null, tag = '', us = null, vs = null } = {}) {
    const S = i => us ? us[i] : i / nu, T = j => vs ? vs[j] : j / nv, P = [];
    for (let j = 0; j <= nv; j++) { P.push([]); for (let i = 0; i <= nu; i++) P[j].push(f(S(i), T(j))); }
    // 攤平：沿兩個方向量平均弧長
    const a = [0], b = [0];
    for (let i = 1; i <= nu; i++) { let m = 0; for (let j = 0; j <= nv; j++) m = Math.max(m, len(sub(P[j][i], P[j][i - 1]))); a.push(a[i - 1] + m); }
    for (let j = 1; j <= nv; j++) { let m = 0; for (let i = 0; i <= nu; i++) m += len(sub(P[j][i], P[j - 1][i])); b.push(b[j - 1] + m / (nu + 1)); }
    const c = this.open(a[nu], b[nv], density, tag), base = this.count; let flip = null;
    const at = (j, i) => { if (wrap) i = i < 0 ? i + nu : i > nu ? i - nu : i; return P[Math.min(nv, Math.max(0, j))][Math.min(nu, Math.max(0, i))]; };
    const N = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      if (normal) { N.push(unit(normal(S(i), T(j), P[j][i]))); continue; }
      let n = cross(sub(at(j, i + 1), at(j, i - 1)), sub(at(j + 1, i), at(j - 1, i)));
      if (len(n) < 1e-12) n = cross(sub(at(j ? j - 1 : j + 1, i + 1), at(j ? j - 1 : j + 1, i - 1)), sub(at(j + 1, i), at(j - 1, i)));
      N.push(unit(n));
    }
    if (!normal) { // 以整張圖表投票決定正反，不要逐點翻
      let vote = 0; for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const o = out(P[j][i], S(i), T(j)); vote += Math.sign(N[k][0] * o[0] + N[k][1] * o[1] + N[k][2] * o[2]); }
      flip = vote < 0; if (flip) for (const n of N) { n[0] *= -1; n[1] *= -1; n[2] *= -1; }
    }
    for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) this.vert(P[j][i], N[k], uv(S(i), T(j), P[j][i]), [a[i], b[j]], c, mat);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const q = base + j * (nu + 1) + i, r = q + 1, s = q + nu + 1, t = s + 1;
      this.face(q, r, t); this.face(q, t, s);
    }
    return this;
  }
  // 三角形的繞向跟著頂點法線走；面積趨近零的丟掉
  face(a, b, c) {
    const P = i => [this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]], n = cross(sub(P(b), P(a)), sub(P(c), P(a)));
    if (len(n) < 1e-12) return;
    const d = [a, b, c].reduce((s, i) => s + n[0] * this.n[i * 3] + n[1] * this.n[i * 3 + 1] + n[2] * this.n[i * 3 + 2], 0);
    d >= 0 ? this.idx.push(a, b, c) : this.idx.push(a, c, b);
  }
  // 平面多邊形（可挖洞）。points 是 2D，place 把 2D 放到空間
  flat(points, holes, place, normal, { mat, uv = p => p, density = 1, tag = '' }) {
    const v2 = l => l.map(p => new Vector2(p[0], p[1])), outer = v2(points), inner = holes.map(v2);
    if (ShapeUtils.isClockWise(outer)) { outer.reverse(); } for (const h of inner) if (!ShapeUtils.isClockWise(h)) h.reverse();
    const all = [...outer, ...inner.flat()], x0 = Math.min(...all.map(p => p.x)), y0 = Math.min(...all.map(p => p.y)), x1 = Math.max(...all.map(p => p.x)), y1 = Math.max(...all.map(p => p.y));
    const c = this.open(x1 - x0, y1 - y0, density, tag), base = this.count, n = unit(normal);
    for (const p of all) this.vert(place(p.x, p.y), n, uv([p.x, p.y]), [p.x - x0, p.y - y0], c, mat);
    for (const [a, b, d] of ShapeUtils.triangulateShape(outer, inner)) this.face(base + a, base + b, base + d);
    return this;
  }
  quad(o, u, v, opt) { // o 角點，u、v 兩邊
    const n = unit(cross(u, v)), s = opt.flip ? -1 : 1;
    return this.grid(opt.nu ?? 1, opt.nv ?? 1, (a, b) => [0, 1, 2].map(k => o[k] + u[k] * a + v[k] * b), { ...opt, normal: () => n.map(x => x * s) });
  }
  // 六面方塊，只有外側的四個垂直邊與上下邊做小圓角太花面數；這裡用倒角框
  box([x, y, z], [w, h, d], { mat, faces = 'xXyYzZ', density = 1, uv }) {
    const X = x + w, Y = y + h, Z = z + d, o = { mat, density, ...(uv && { uv }) };
    if (faces.includes('X')) this.quad([X, y, Z], [0, 0, -d], [0, h, 0], o); if (faces.includes('x')) this.quad([x, y, z], [0, 0, d], [0, h, 0], o);
    if (faces.includes('Y')) this.quad([x, Y, Z], [w, 0, 0], [0, 0, -d], o); if (faces.includes('y')) this.quad([x, y, z], [w, 0, 0], [0, 0, d], o);
    if (faces.includes('Z')) this.quad([x, y, Z], [w, 0, 0], [0, h, 0], o); if (faces.includes('z')) this.quad([X, y, z], [-w, 0, 0], [0, h, 0], o);
    return this;
  }
  // 旋轉體：profile 是 [半徑, 高] 的折線（由下往上或由內往外都可以），沿局部 y 軸。
  // 收到軸心的平緩段改用圓盤圖表，中心才不會糊成一顆星
  lathe(profile, seg, { mat, place = p => p, turn = n => n, density = 1, uv, crease = [], tag = '' }) {
    let from = 0; const cuts = [...crease, profile.length - 1];
    for (const to of cuts) {
      const seq = profile.slice(from, to + 1), m = seq.length - 1; from = to; if (m < 1) continue;
      const N = seq.map((_, j) => { const A = seq[Math.max(0, j - 1)], B = seq[Math.min(m, j + 1)], dr = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; }), flatAt = j => Math.abs(seq[j + 1][1] - seq[j][1]) < Math.abs(seq[j + 1][0] - seq[j][0]) * .8;
      let lo = 0, hi = m; if (seq[0][0] < 1e-6) while (lo < m && flatAt(lo)) lo++; if (seq[m][0] < 1e-6) while (hi > lo && flatAt(hi - 1)) hi--;
      const pt = (j, a) => place([seq[j][0] * Math.cos(a), seq[j][1], seq[j][0] * Math.sin(a)]), nr = (j, a) => unit(turn([N[j][0] * Math.cos(a), N[j][1], N[j][0] * Math.sin(a)]));
      if (hi > lo) this.grid(seg, hi - lo, (s, t) => pt(lo + Math.round(t * (hi - lo)), s * Math.PI * 2), { mat, density, wrap: true, tag, uv: uv && ((s, t, p) => uv(s, (lo + t * (hi - lo)) / m, p)), normal: (s, t) => nr(lo + Math.round(t * (hi - lo)), s * Math.PI * 2) });
      for (const [A, B] of [[0, lo], [hi, m]]) {
        if (B <= A) continue; const big = Math.max(seq[A][0], seq[B][0]), c = this.open(big * 2, big * 2, density, tag), base = this.count;
        for (let j = A; j <= B; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, r = seq[j][0], p = pt(j, a); this.vert(p, nr(j, a), uv ? uv(i / seg, j / m, p) : [r * Math.cos(a), r * Math.sin(a)], [big + r * Math.cos(a), big + r * Math.sin(a)], c, mat); }
        for (let j = 0; j < B - A; j++) for (let i = 0; i < seg; i++) { const q = base + j * (seg + 1) + i, r = q + 1, s = q + seg + 1, t = s + 1; this.face(q, r, t); this.face(q, t, s); }
      }
    }
    return this;
  }
  append(g, move = p => p, turn = n => n) {
    const base = this.count, c = this.charts.length;
    for (let i = 0; i < g.count; i++) { this.p.push(...move([g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]])); this.n.push(...turn([g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]])); }
    for (const [to, from] of [[this.uv, g.uv], [this.ab, g.ab], [this.mat, g.mat]]) for (const x of from) to.push(x);
    for (const x of g.chart) this.chart.push(x + c); for (const x of g.idx) this.idx.push(x + base); this.charts.push(...g.charts.map(x => ({ ...x })));
    return this;
  }
}

// 沿著幾個點的圓管（電線）
export function tube(g, pts, r, opt) {
  const at = t => { const k = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), f = k - i, P = j => pts[Math.max(0, Math.min(pts.length - 1, j))]; return [0, 1, 2].map(c => { const a = P(i - 1)[c], b = P(i)[c], d = P(i + 1)[c], e = P(i + 2)[c]; return .5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f ** 3); }); };
  g.grid(7, pts.length * 7, (s, t) => { const p = at(t), q = at(Math.min(1, t + .001)), d = q.map((v, i) => v - at(Math.max(0, t - .001))[i]), l = Math.hypot(...d), n = d.map(v => v / l), u = Math.abs(n[2]) > .9 ? [1, 0, 0] : [n[1], -n[0], 0], lu = Math.hypot(...u), U = u.map(v => v / lu), V = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]], a = s * Math.PI * 2; return p.map((v, i) => v + (U[i] * Math.cos(a) + V[i] * Math.sin(a)) * r); }, { wrap: true, out: (p, s, t) => { const c = at(t); return p.map((v, i) => v - c[i]); }, ...opt });
}

// ── 2D 線條 ──
// 折線加圓角：點是 [x, y, 圓角半徑]，回傳密集的點與外側法線（給逆時針的外框）
export function fillet(pts, { closed = true, seg = 8 } = {}) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y, r = 0] = pts[i], A = pts[(i + n - 1) % n], B = pts[(i + 1) % n];
    if (!r || (!closed && (i === 0 || i === n - 1))) { out.push([x, y]); continue; }
    const u = [A[0] - x, A[1] - y], v = [B[0] - x, B[1] - y], lu = Math.hypot(...u), lv = Math.hypot(...v); u[0] /= lu; u[1] /= lu; v[0] /= lv; v[1] /= lv;
    const ang = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))), d = Math.min(r / Math.tan(ang / 2), lu * .499, lv * .499), rr = d * Math.tan(ang / 2);
    const bis = [u[0] + v[0], u[1] + v[1]], lb = Math.hypot(...bis), h = rr / Math.sin(ang / 2), cx = x + bis[0] / lb * h, cy = y + bis[1] / lb * h;
    const a0 = Math.atan2(y + u[1] * d - cy, x + u[0] * d - cx); let a1 = Math.atan2(y + v[1] * d - cy, x + v[0] * d - cx), da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= seg; k++) { const a = a0 + da * k / seg; out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  }
  return out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 1e-7);
}
// 密集折線每一點的外側法線。ccw 的外框法線朝外；尖角兩邊平均
export function normals2(line, closed = true) {
  const n = line.length;
  return line.map((_, i) => { const a = line[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
}
// 圓角矩形的一圈點，各圈點數與角點對得起來，才能一圈一圈接。w、h 是半寬半高
export function ring(w, h, r, { corner = 8, side = 6, cx = 0, cy = 0 } = {}) {
  const out = [], C = [[w - r, h - r, 0], [-(w - r), h - r, 90], [-(w - r), -(h - r), 180], [w - r, -(h - r), 270]];
  for (let q = 0; q < 4; q++) {
    const [x, y, a0] = C[q], next = C[(q + 1) % 4], end = []; for (let k = 0; k <= corner; k++) { const a = (a0 + 90 * k / corner) * Math.PI / 180; end.push([cx + x + Math.cos(a) * r, cy + y + Math.sin(a) * r]); }
    out.push(...end); const A = end[corner], b0 = next[2] * Math.PI / 180, B = [cx + next[0] + Math.cos(b0) * r, cy + next[1] + Math.sin(b0) * r];
    for (let k = 1; k < side; k++) out.push([mix(A[0], B[0], k / side), mix(A[1], B[1], k / side)]);
  }
  return [...out, out[0]];
}
export const lerpRing = (a, b, t) => a.map((p, i) => [mix(p[0], b[i][0], t), mix(p[1], b[i][1], t)]);
