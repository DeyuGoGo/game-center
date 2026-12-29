// 右下角小地圖。底圖是真的場景從正上方拍一張，上面再畫燈、敵人、隊友、求救記號。
import { GATES, HALF, LANES, SEASONS } from '../sim/map.js';
import { el } from './dom.js';
import { heroHead } from './portraits.js';
import { SEASON } from './words.js';

const NAME = { spring: [11, -39], summer: [39, 11], autumn: [-11, 39], winter: [-39, -11] }, EDGE = HALF + 4, DOT = '#ff3346', { PI, max, min } = Math, PING = { go: '#8fe3ff', help: '#ffd45a', danger: '#ff3346' };
export class MiniMap {
  constructor(play) {
    this.play = play; this.canvas = el('canvas', { 'aria-label': '小地圖' }); this.root = el('div.map', {}, this.canvas); this.pings = []; this.alarm = {};
    const aim = e => { const r = this.canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width * 2 - 1) * EDGE, ((e.clientY - r.top) / r.height * 2 - 1) * EDGE]; };
    this.canvas.addEventListener('pointerdown', e => { const [x, z] = aim(e); if (e.button === 2) { play.order({ k: 'move', x, z }); return; } if (play.input.mode === 'ping') { play.ping('go', x, z); return; } this.canvas.setPointerCapture(e.pointerId); this.held = true; play.peek = [x, z]; });
    this.canvas.addEventListener('pointermove', e => { play.input.overMap = aim(e); if (this.held) play.peek = aim(e); });
    this.canvas.addEventListener('pointerleave', () => { play.input.overMap = null; }); for (const n of ['pointerup', 'pointercancel']) this.canvas.addEventListener(n, () => { this.held = false; play.peek = null; });
  }
  at(x, z) { const k = this.size / (EDGE * 2); return [(x + EDGE) * k, (z + EDGE) * k]; }
  ping(x, z, type, by) { this.pings.push({ x, z, type, by, t: 0 }); }
  warn(season) { this.alarm[season] = 3.2; }
  draw(w, dt) {
    const c = this.canvas, size = Math.round(c.clientWidth * min(2, devicePixelRatio)); if (!size) return; if (this.size !== size) { this.size = c.width = c.height = size; }
    const g = c.getContext('2d'), u = size / 300; g.clearRect(0, 0, size, size); if (this.play.mapShot) g.drawImage(this.play.mapShot, 0, 0, size, size); this.roads(g, u);
    for (const s of SEASONS) { const left = this.alarm[s] = max(0, (this.alarm[s] ?? 0) - dt); if (left > 0) { const [x, y] = this.at(...GATES[s]), k = 1 - (left * 1.6) % 1; g.strokeStyle = DOT; g.globalAlpha = 1 - k; g.lineWidth = 4 * u; g.beginPath(); g.arc(x, y, (8 + 34 * k) * u, 0, PI * 2); g.stroke(); g.globalAlpha = 1; } }
    this.names(g, u); this.goddess(g, w, u, dt);
    for (const l of w.lamps) { const [x, y] = this.at(l.x, l.z); this.gem(g, x, y, 4.6 * u, l.gone ? '#3c4157' : '#ffdf8a'); }
    for (const f of w.foes) if (!f.gone && !f.boss) { const [x, y] = this.at(f.x, f.z), r = (f.elite ? 5.2 : 3.2) * u; g.fillStyle = '#0b0c12'; g.beginPath(); g.arc(x, y, r + 1.3 * u, 0, PI * 2); g.fill(); g.fillStyle = DOT; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); }
    for (const f of w.foes) if (!f.gone && f.boss) { const [x, y] = this.at(f.x, f.z), beat = 1 + .12 * Math.sin(w.tick * .3); this.gem(g, x, y, 11 * u * beat, DOT, '#fff'); }
    if (w.chest && !w.chest.opened) { const [x, y] = this.at(w.chest.x, w.chest.z), beat = 1 + .16 * Math.sin(w.tick * .22); this.gem(g, x, y, 8.5 * u * beat, '#ffc247', '#fff'); }
    for (const h of w.heroes) if (!h.gone && h !== this.play.me) this.head(g, h, 10 * u, '#9fd4ff');
    if (!this.play.me.gone) this.head(g, this.play.me, 12.5 * u, '#fff');
    this.frame(g, u); this.marks(g, u, dt);
  }
  roads(g, u) { g.lineCap = g.lineJoin = 'round'; for (const [wide, color] of [[13, 'rgba(8,9,14,.34)'], [8.5, 'rgba(255,238,205,.40)']]) { g.lineWidth = wide * u; g.strokeStyle = color; for (const s of SEASONS) { g.beginPath(); LANES[s].forEach((p, i) => { const [x, y] = this.at(...p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); } } }
  // 每一塊地寫一個大大的季節字，放在離路最遠的地方，走在路上的人和怪才不會蓋住
  names(g, u) {
    g.font = `700 ${30 * u}px GameSans, 'PingFang TC', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 5 * u;
    for (const s of SEASONS) { const [x, y] = this.at(...NAME[s]), hot = this.alarm[s] > 0; g.strokeStyle = 'rgba(9,10,15,.55)'; g.strokeText(SEASON[s], x, y); g.fillStyle = hot ? DOT : 'rgba(255,255,255,.58)'; g.fillText(SEASON[s], x, y); }
  }
  gem(g, x, y, r, fill, line = '#0b0c12') { g.beginPath(); g.moveTo(x, y - r * 1.25); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r, y); g.closePath(); g.lineWidth = r * .5; g.strokeStyle = line; g.stroke(); g.fillStyle = fill; g.fill(); }
  goddess(g, w, u, dt) {
    const [x, y] = this.at(0, 0), hot = w.tick - w.goddess.hitAt < 45; this.beat = hot ? ((this.beat ?? 0) + dt * 1.5) % 1 : 0; // 她被吵到：一圈一圈往外擴
    if (hot) { g.strokeStyle = this.play.top.danger ? DOT : '#cbb8ff'; g.globalAlpha = 1 - this.beat; g.lineWidth = 4 * u; g.beginPath(); g.arc(x, y, (9 + 32 * this.beat) * u, 0, PI * 2); g.stroke(); g.globalAlpha = 1; }
    g.beginPath(); g.arc(x, y, 9 * u, 0, PI * 2); g.fillStyle = hot && w.tick % 12 < 6 ? DOT : '#cbb8ff'; g.fill(); g.lineWidth = 2.6 * u; g.strokeStyle = '#0b0c12'; g.stroke();
  }
  head(g, h, r, ring) {
    const [x, y] = this.at(h.x, h.z), head = heroHead(h); g.save(); g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fillStyle = '#12141d'; g.fill(); g.clip();
    if (head.side) g.drawImage(head.image, head.x, head.y, head.side, head.side, x - r, y - r, r * 2, r * 2); g.restore(); g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.lineWidth = max(1.5, r * .2); g.strokeStyle = ring; g.stroke();
  }
  frame(g, u) { const s = this.play.show.stage, p = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(q => this.at(...s.ground(...q))); g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.lineWidth = 1.6 * u; g.strokeStyle = 'rgba(255,255,255,.62)'; g.stroke(); }
  marks(g, u, dt) { this.pings = this.pings.filter(p => (p.t += dt) < 3); for (const p of this.pings) { const [x, y] = this.at(p.x, p.z), k = p.t % 1; g.strokeStyle = PING[p.type]; g.globalAlpha = 1 - k; g.lineWidth = 3.4 * u; g.beginPath(); g.arc(x, y, (5 + 22 * k) * u, 0, PI * 2); g.stroke(); g.globalAlpha = 1; this.gem(g, x, y, 5 * u, PING[p.type]); } }
}
export { PING };
