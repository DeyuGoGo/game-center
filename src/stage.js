// 店面：接捲動位置、滑鼠、影片，決定鏡頭在哪、燈多亮、什麼時候要重畫。
import { Vector3 } from 'three';
import { Shop } from './shop/index.js'; import { shared as U } from './shop/materials.js'; import { Feed } from './feed.js'; import { dive, front, pose, tall, textFrom } from './path.js';
import { SPARE } from './games.js'; import { CABS, cabX } from './scene/layout.js'; import { CAB, faceNormal } from './scene/cab.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// 機台外形的三塊（腳、控制台、上半身）：從 y0 到 y1，正面在哪。上半身的正面是斜的
const BLOCKS = [[0, .47, [0, 0, 1], .67], [.47, .76, [0, 0, 1], .905], [.76, CAB.h, faceNormal, faceNormal[1] * CAB.face.y + faceNormal[2] * CAB.face.z + .024]];
const NEAR = .05, FAR = 40, DAY = .32, DIM = .18;   // 日光燈：逛的時候、站在機台前面的時候

export class Stage {
  constructor(canvas, { games, palette, calm = false, at = 0, onMove = () => {}, onBlock = () => {} }) {
    Object.assign(this, { canvas, games, calm, onMove, onBlock }); this.shop = new Shop(canvas, { base: 'shop/', palette }); this.p = this.goal = at; this.v = 0; this.mouse = [0, 0]; this.lean = [0, 0]; this.hot = this.ready = -1; this.go = new Array(CABS).fill(0); this.lit = new Array(CABS).fill(1); this.on = new Array(CABS).fill(1);
    this.power = 0; this.awake = 0; this.dirty = true; this.held = calm || !!navigator.connection?.saveData; this.ratioCap = Math.min(devicePixelRatio || 1, 1.75); this.scale = 1; this.fine = [1, 1]; this.k = this.rest = this.sum = this.n = this.first = this.cap = this.trips = 0; this.wait = 1; U.uLit.value = this.lit; U.uGo.value = this.go; this.shop.on = this.on;
  }
  async load(tick) { await this.shop.load(tick); this.feed = new Feed('clips/', this.shop, { small: Math.min(screen.width, screen.height) < 600, saving: !!navigator.connection?.saveData, onBlock: () => { this.held = true; this.onBlock(); } }); await this.feed.still(); this.resize(); this.shop.screens.update(this.shop.gl, this.shop.atlas, this.on); this.shop.capture(); this.shop.fresh = true; }
  resize() { const r = this.canvas.getBoundingClientRect(); if (!r.width) return; this.w = r.width; this.h = r.height; const most = 2560 * 1440, ratio = Math.min(this.ratioCap, Math.sqrt(most / (this.w * this.h))) * this.scale; this.shop.resize(this.w, this.h, ratio); this.dirty = true; }
  start({ flicker = true } = {}) { if (!this.held) this.feed.start(); this.lights = flicker && !this.calm ? 0 : 9; this.last = performance.now(); this.running = true; const loop = now => { if (!this.running) return; this.raf = requestAnimationFrame(loop); this.step(now); }; this.raf = requestAnimationFrame(loop); }
  sleep(yes) { if (yes === !this.running) return; if (yes) { this.running = false; cancelAnimationFrame(this.raf); this.feed.stop(true); } else { this.last = performance.now(); this.running = true; if (!this.held) this.feed.start(); const loop = now => { if (!this.running) return; this.raf = requestAnimationFrame(loop); this.step(now); }; this.raf = requestAnimationFrame(loop); this.dirty = true; } }
  hold(yes) { this.held = yes; this.feed.stop(yes); }
  point(x, y) { this.mouse = [x, y]; }

  step(now) {
    const dt = Math.min(.05, (now - this.last) / 1000), gap = now - this.last; this.last = now; this.pace(gap); let move = this.dirty; this.dirty = false; this.drew = false;
    // 走到目標：有質量的跟隨，遠的時候限速
    const T = .23 + .13 * (1 - smooth(.4, 1.4, Math.max(this.p, 0))), top = 6.5, o = 2 / T, x = o * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x); let d = clamp(this.p - this.goal, -top * T, top * T); const aim = this.p - d, tmp = (this.v + o * d) * dt; this.v = (this.v - o * tmp) * e; let next = aim + (d + tmp) * e;
    if (this.calm || Math.abs(next - this.goal) < 2e-4 && Math.abs(this.v) < 2e-3) { next = this.goal; this.v = 0; } if (next !== this.p) { this.p = next; move = true; }
    // 滑鼠帶一點點視差
    this.awake = Math.min(1, this.awake + dt / 1.5); for (let k = 0; k < 2; k++) { const to = this.calm ? 0 : this.mouse[k] * this.awake, n = this.lean[k] + (to - this.lean[k]) * (1 - Math.exp(-dt * 5)); if (Math.abs(n - this.lean[k]) > 2e-5) { this.lean[k] = n; move = true; } }
    // 燈
    const end = !SPARE || tall(this.w / this.h) ? 0 : smooth(CABS - .8, CABS - .1, this.p), near = smooth(.35, .95, this.p) * (1 - .7 * end); let want = DAY + (DIM - DAY) * near; if (this.lights < 1.5) { this.lights += dt; want *= flicker(this.lights); this.power = want; move = true; } else if (Math.abs(want - this.power) > 1e-3) { this.power += (want - this.power) * (1 - Math.exp(-dt * 7)); move = true; } U.uPower.value = this.power; if (near !== this.close) { this.close = near; this.shop.mat.crt.uniforms.uTrue.value = .5 + near * .5; move = true; }
    for (let i = 0; i < CABS; i++) { const far = clamp(Math.abs(this.p - 1 - i), 0, 1), side = near * smooth(.25, .85, far), hot = i === this.hot, l = (1 - side * (hot ? .4 : .7)) * (hot ? 1.18 : 1), s = (this.games[i] ? 1 : 0) * (1 - side * (hot ? .4 : .96)) * (hot ? 1.08 : 1); if (Math.abs(l - this.lit[i]) > 2e-3) { this.lit[i] += (l - this.lit[i]) * (1 - Math.exp(-dt * 9)); move = true; } if (Math.abs(s - this.on[i]) > 2e-3) { this.on[i] += (s - this.on[i]) * (1 - Math.exp(-dt * 9)); this.shop.fresh = true; move = true; }
      const g = this.push?.i === i ? 1.7 : i === this.ready ? 1 : 0; if (Math.abs(g - this.go[i]) > 4e-3) { this.go[i] += (g - this.go[i]) * (1 - Math.exp(-dt * 16)); move = true; } }   // 指著「開始玩」，那台的 START 就亮
    // 站定了，文字後面那一塊放糊；走動時收回來
    { const a = this.w / this.h, off = Math.abs(this.p - Math.round(this.p)); this.shop.post.calm.set(textFrom(a), .04, tall(a) || this.push ? 0 : near * (1 - smooth(0, .5, end)) * (1 - smooth(.08, .36, off))); }
    const i = Math.round(this.p) - 1; this.feed.focus(i, i >= 0 && Math.abs(this.p - 1 - i) < .3 && Math.abs(this.v) < 1.2 ? this.games[i]?.id ?? null : null); this.feed.tick(dt); if (this.feed.fresh) { this.feed.fresh = false; move = true; }
    if (this.push) { this.push.t += dt / this.push.time; move = true; if (this.push.t >= 1 && !this.push.done) { this.push.done = true; this.push.end(); } }
    if (!move) return; this.aim(); this.shop.render(dt); this.onMove(this); this.drew = true;
  }
  // 視窗大小變了：畫布會被清空，當場補畫，不然會閃一格黑
  paint() { if (!this.running) return; this.aim(); this.shop.render(0); this.onMove(this); }
  // 上一格有重畫的話，這一格隔了多久就是它花的時間。走動、停著各記一個解析度：走動跟不上就降，停下來 0.4 秒換回清楚的。
  // 要在這一格重畫之前換，不然換大小那一格會是黑的
  pace(gap) {
    const go = Math.abs(this.v) > .05 || !!this.push; this.rest = go ? 0 : this.rest + gap; const k = go ? 1 : this.rest > 400 ? 0 : this.k;
    if (k !== this.k) { if (!k && this.smooth) { this.tried = false; if (this.fine[1] < 1 && ++this.trips >= this.wait) { this.trips = 0; this.tried = true; this.fine[1] = Math.min(1, this.fine[1] / .84); } } this.k = k; this.sum = this.n = this.first = 0; return this.size(); }
    if (!this.drew || gap > 90) return; this.sum += gap; if (++this.n < 12) return; const cost = this.sum / 12; this.sum = this.n = 0; if (k) this.smooth = cost < 20;
    if (cost < Math.max(k ? 24 : 45, this.cap)) return; if (k && this.tried) { this.tried = false; this.wait = Math.min(8, this.wait * 2); }
    this.first ||= cost; if (this.fine[k] > .55) this.fine[k] *= .84; else if (cost > this.first * .9) { this.cap = cost * 1.3; this.fine[k] = 1; }   // 降到底也沒變快（省電模式只給 30 格）：不是畫面太大，還原
    this.size();
  }
  size() { if (this.fine[this.k] === this.scale) return; this.scale = this.fine[this.k]; this.resize(); }
  aim() {
    const a = this.w / this.h, c = this.shop.camera; let q = pose(this.p, a); if (this.push) q = dive(q, this.push.i, a, Math.min(1, this.push.t));
    const k = this.push ? 1 - Math.min(1, this.push.t * 2) : 1, wide = 1 - smooth(.2, 1, this.p) * .55; c.position.set(q.pos[0] + this.lean[0] * .10 * wide * k, q.pos[1] - this.lean[1] * .05 * wide * k, q.pos[2]); c.lookAt(...q.look);
    const [t, b, l, r] = q.box.map(v => v * NEAR); c.projectionMatrix.makePerspective(l, r, t, b, NEAR, FAR); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
  }
  // 世界座標 → 畫面位置
  place(x, y, z) { const v = new Vector3(x, y, z).project(this.shop.camera); return [(v.x * .5 + .5) * this.w, (.5 - v.y * .5) * this.h, v.z < 1]; }
  // 滑鼠指到哪一台
  pick(px, py) {
    const c = this.shop.camera, o = c.position, d = new Vector3(px / this.w * 2 - 1, 1 - py / this.h * 2, .5).unproject(c).sub(o).normalize(); let best = -1, near = 1e9;
    for (let i = 0; i < CABS; i++) for (const [y0, y1, n, front] of BLOCKS) { let a = 0, b = 1e9; for (const [x, y, z, c] of [[1, 0, 0, cabX(i) + .375], [-1, 0, 0, .375 - cabX(i)], [0, 1, 0, y1], [0, -1, 0, -y0], [0, 0, -1, -.05], [...n, front]]) { const m = x * d.x + y * d.y + z * d.z, t = (c - x * o.x - y * o.y - z * o.z) / m; if (m > 0) b = Math.min(b, t); else a = Math.max(a, t); } if (a < b && a < near) { near = a; best = i; } } return best;
  }
  enter(i, end) { this.push = { i, t: 0, time: .8, end }; }
  // 螢幕上最後那一格：帶去遊戲那頁當底圖
  snap() { const c = document.createElement('canvas'), k = Math.min(1, 1440 / this.w); c.width = Math.round(this.w * k); c.height = Math.round(this.h * k); this.shop.render(0); c.getContext('2d').drawImage(this.canvas, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82); }
  reset() { this.push = null; this.dirty = true; }
}
// 日光燈啟動：閃兩下才亮
const flicker = t => { const k = [[0, 0], [.12, 0], [.13, .55], [.17, .08], [.3, .05], [.31, .75], [.36, .2], [.4, .16], [.52, .22], [.54, .9], [.6, .62], [.8, .9], [1.4, 1]]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const [a, x] = k[i - 1], [b, y] = k[i]; return x + (y - x) * (t - a) / (b - a); } return 1; };
export { front, tall };
