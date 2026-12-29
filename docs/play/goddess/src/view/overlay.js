// 疊在畫面上的東西：血條、傷害數字、狀態。用一張 2D 畫布畫。
import * as THREE from '../../vendor/three.module.min.js';
import { stats } from '../sim/stats.js';
import { foesIn } from '../sim/combat.js';
import { CLEAR_R, RELIGHT, RELIGHT_R } from '../sim/fields.js';
import { BIG, SLOPE } from './screen.js';

const { abs, exp, hypot, max, min, random, round, sin } = Math, v = new THREE.Vector3();
const INK = 'rgba(9,10,15,.88)', PLATE = 'rgba(9,10,15,.93)', FACE = { me: ['#b9ff9c', '#43d36b'], mate: ['#9be08a', '#2f9a55'], foe: ['#ff8a86', '#f0283c'], elite: ['#ffa08c', '#ff1c30'], lamp: ['#ffe5a3', '#ffb73d'] };
const STYLE = {
  dot: { size: 14, fill: '#ffcaa0' }, basic: { size: 17, fill: '#ffffff' }, skill: { size: 23, fill: '#ffdf96' }, magic: { size: 23, fill: '#c9bdff' }, crit: { size: 33, fill: '#ffb329', pop: 1.7 },
  hurt: { size: 20, fill: '#ff6a58' }, heal: { size: 17, fill: '#8cf5a2' }, gold: { size: 18, fill: '#ffd564' }, crowd: { size: 27, fill: '#ffe2a0', pop: 1.35 }, storm: { size: 27, fill: '#d3c9ff', pop: 1.35 }, word: { size: 15, fill: '#ffd9a0', sans: true }, gain: { size: 25, fill: '#9dffb0', pop: 1.6, sans: true, life: 1.2 }, alert: { size: 30, fill: '#ff4a36', pop: 1.9 }, stamp: { size: 34, fill: '#ffe2a0', pop: 2.1, sans: true, life: 1.15 },
};
const PLAIN = ['dot', 'basic', 'skill', 'magic']; // 這幾種會加在同一個數字上，照後面的那種畫。物理是白和金，魔法是淡紫
const MERGE = .24, GROW = .55, MOST = 5, LEAVE = .76, CLEAR = .92, RAIN = [.55, 1.8]; // 多久內加在一起、同一個數字最多加多久、全場最多幾個、走到幾成開始縮掉、被換掉的從幾成開始收。每個目標同時只有一個。RAIN：打一群的總數，多久內加在一起、最多加多久
const FLY = [34, 46], away = t => 1 - exp(-t * 5); // 數字跳出來以後往旁邊飛多遠、往上升多高
const MATE = [46, 5, 9], NAMED = [92, 22], BODY = [44, 66], BROAD = 1.65, OVER = 48; // 隊友血條的寬、高、間隔，連名字一起多大，自己身體佔多大（數字要讓開）。BROAD：趴在墊子上的西瓜寬幾倍。OVER：提示牌要讓到血條上面多高
const ZED = [[-.46, -.5], [.52, -.5], [.52, -.22], [-.04, .23], [.5, .21], [.5, .5], [-.52, .5], [-.52, .22], [.05, -.23], [-.46, -.21]]; // 手寫的胖 Z
const HERE = '#ffc247', FADE = .3, GAP = 7; // 自己頭上的小箭頭；一局結束時血條和數字幾秒淡掉；兩個數字左右至少隔多遠
const CORE = [24, 14, 56, 1]; // 小怪的血條飄到自己身上：離中間多近算在身上、再往外多寬慢慢變回來、上下多高、最多淡掉幾成
const SMALL = { stay: 1.4, out: .4, wide: 30, high: 4 }; // 小怪的血條：最後一次挨打之後留幾秒、花幾秒淡掉、多寬多高。滑鼠指著的、我正在打的一直留著
const WOUND = { wait: .26, big: .1 }; // 受的傷：先攢幾秒再跳一個總數，數字才不會一直變；一下就扣掉幾成血的馬上跳
const SEATS = [[0, 0], [.6, 0], [-.6, 0], [0, -1], [.6, -1], [-.6, -1]], QUIET = .55, BUSY = 14, LINGER = .3, SORE = 3, SWAY = .5, REFILL = 4, TOLD = 3; // 隊友的血條擠在一起時依序試這幾個位置；周圍沒有敵人時才寫名字。LINGER：在燈旁邊站幾秒才跳提示。SORE：燈被打之後，血條留幾秒。SWAY：人在燈前還是燈後，差多遠才算數。REFILL：剛補回來的血亮多快退掉。TOLD：「先清掉怪」每次燈熄只講幾秒
export class Overlay {
  constructor(view, canvas) { this.view = view; this.c = canvas; this.g = canvas.getContext('2d'); this.list = []; this.tags = []; this.holes = []; this.notes = []; this.up = 0; this.own = null; this.broad = 1; this.hidden = true; this.out = FADE; }
  size(w, h, ratio) { if (this.w === w && this.h === h && this.ratio === ratio) return; Object.assign(this, { w, h, ratio }); this.c.width = round(w * ratio); this.c.height = round(h * ratio); this.unit = min(1.35, max(.7, min(h / 900, w / 1600))); }

  // 跳一個字。同一個目標短時間內連續挨打，數字加在一起，才不會糊成一團。side：往哪一邊飛
  // count：這是一次打中幾隻的總數
  number(a, n, kind, { mark = '', side = random() < .5 ? -1 : 1, count = 0 } = {}) {
    const plain = PLAIN.indexOf(kind), [soon, long] = count ? RAIN : [MERGE, GROW], same = kind !== 'hurt' && this.list.find(o => o.on === a.id && o.t < soon && o.age < long && (o.kind === kind || plain >= 0 && PLAIN.includes(o.kind)));
    if (same && typeof n === 'number') { same.n += n; same.count = max(same.count, count); if (count) { same.x += (a.x - same.x) * .35; same.z += (a.z - same.z) * .35; } same.text = mark + round(same.n); same.t = min(same.t, .05); same.half = this.half(same); if (plain > PLAIN.indexOf(same.kind)) { same.kind = kind; same.s = STYLE[kind]; } return; }
    const live = this.list.filter(o => o.on !== undefined && o.kind !== 'stamp' && o.t < o.life * LEAVE); for (const old of [live.find(o => o.on === a.id), live.length >= MOST && live[0]]) if (old) old.t = max(old.t, old.life * CLEAR); // 同一個目標、或全場太多：舊的先收掉
    const hurt = kind === 'hurt', item = { on: a.id, x: a.x, z: a.z, y: a.y + a.lift, h: a.size * (hurt ? .24 : .74), side: hurt ? -1 : side, dx: 0, up: 0, t: 0, age: 0, life: STYLE[kind].life ?? (kind === 'crit' || count ? .9 : .66), n: +n, count, text: mark + (typeof n === 'number' ? round(n) : n), s: STYLE[kind], kind };
    item.from = hurt ? 46 : 10 + a.size * 3; this.settle(item); this.list.push(item);
  }
  // 自己受傷：一小段時間內挨的加在一起，跳一個數字
  hurt(a, n) {
    const w = this.wound ??= { n: 0, t: 0 }; w.a = a; w.n += n; if (n > stats(a.u).hp * WOUND.big) this.bleed();
  }
  bleed() { const w = this.wound; if (w?.n > 0) this.number(w.a, w.n, 'hurt'); this.wound = null; }
  // 睡著時往上飄的 Z
  snore(x, z, h, size) { this.list.push({ x, z, h, size, t: 0, age: 0, life: 1.9, tilt: random() * 6, kind: 'zed' }); }
  hush() { for (const n of this.list) if (n.kind === 'zed') n.t = max(n.t, n.life * .8); } // 被按到的那一下，Z 很快散掉
  hide() { this.hidden = true; this.out = FADE; } // 馬上藏起來
  zed(n) {
    const g = this.g, k = n.t / n.life, [x, y] = this.spot(n.x, 0, n.z, n.h), s = n.size * this.unit * (.5 + .6 * k); g.save(); g.globalAlpha = min(1, n.t * 6, (1 - k) * 3); g.translate(x + (26 * k + sin(n.t * 3 + n.tilt) * 7) * this.unit, y - 74 * k * this.unit); g.rotate(-.12 + sin(n.t * 2.4 + n.tilt) * .22); g.scale(s, s);
    g.beginPath(); ZED.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.lineJoin = 'round'; g.lineWidth = .30; g.strokeStyle = 'rgba(28,18,66,.92)'; g.stroke(); const paint = g.createLinearGradient(0, -.5, 0, .5); paint.addColorStop(0, '#ffffff'); paint.addColorStop(1, '#b7a2ff'); g.fillStyle = paint; g.fill(); g.restore();
  }
  half(o) { return o.s.size * this.unit * (o.text.length * (o.s.sans ? .5 : .24) + (o.count ? .5 : 0)); } // 一半多寬
  // 剛跳出來時（別的數字已經飛到一半）和最後停下來時，都不能疊到別的數字；會蓋住自己的角色時也往旁邊挪
  settle(item) {
    const [x, y] = this.spot(item.x, item.y, item.z, item.h), u = this.unit, x0 = x + item.side * item.from * u, fly = FLY[0] * u, high = item.s.size * u, half = this.half(item), live = this.list.filter(o => o.sx !== undefined && o.t < o.life * LEAVE), own = item.kind === 'hurt' ? null : this.own;
    const hits = o => { const k = away(o.t), dx = o.sx - x0 - item.dx, dy = o.sy - y + item.up, wide = o.half + half + GAP * u, tall = (o.high + high) / 2; return abs(dx + o.side * fly * k) < wide && abs(dy - FLY[1] * u * k) < tall || abs(dx + (o.side - item.side) * fly) < wide && abs(dy) < tall; };
    for (let i = 0; i < 6 && live.some(hits); i++) { item.up += high; item.dx += item.side * half * .2; }
    const room = BODY[0] * this.broad * u + half; // 字有多寬就讓多遠，才不會壓到自己的等級和血條
    if (own && abs(x0 + item.dx - own[0]) < room && abs(y - item.up - own[1]) < BODY[1] * u) { item.side = x >= own[0] ? 1 : -1; item.dx = own[0] + item.side * (room + 6 * u) - x - item.side * item.from * u; }
    item.sx = x + item.side * item.from * u + item.dx; item.sy = y - item.up; item.half = half; item.high = high;
  }
  // 拿到的金幣：短時間內的加在一起，跳在自己旁邊
  gold(a, n) {
    const o = this.purse;
    if (o && o.t < .45) { o.n += n; o.text = '+' + o.n; o.t = min(o.t, .12); return; }
    this.purse = { x: a.x, z: a.z, y: a.y, h: a.size * .55, side: 1, from: 52 * this.broad, dx: 0, up: 0, t: 0, age: 0, life: 1.05, n, text: '+' + n, s: STYLE.gold, kind: 'gold' }; this.list.push(this.purse);
  }
  spot(x, y, z, h) { const p = this.view.stage.lift(x, z, h, 0, y); return this.view.stage.project(v, p.x, p.y, p.z); }

  draw(dt, sim, me) {
    if (this.wound && (this.wound.t += dt) >= WOUND.wait) this.bleed(); const g = this.g; g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0); g.clearRect(0, 0, this.w, this.h);
    this.out = this.hidden ? min(FADE, this.out + dt) : 0; this.c.style.opacity = 1 - this.out / FADE; if (this.out >= FADE) return;
    const units = [...this.view.actors.map.values()].filter(a => !a.dead && !a.u.gone && !a.morph).sort((a, b) => b.z - a.z), own = units.find(a => a.u === me); this.tags.length = 0; this.small = []; this.prey = [this.view.actors.aimed?.id, me?.act?.target, me?.order?.id]; this.bulk = units.filter(a => a.size > BIG && a.u.kind === 'foe');
    this.own = own ? this.spot(own.x, own.y + own.lift, own.z, own.size * .55) : null; this.broad = own?.pose.slide ? BROAD : 1; if (own) { const [x, y] = this.head(own); this.tags.push({ x, y, w: 104 * this.unit, h: 26 * this.unit }); }
    for (const a of units) if (a.u.kind !== 'hero') this.bar(a, dt, me);
    this.lamps(sim, dt);
    for (const a of units) if (a.u.kind === 'hero' && a !== own) this.bar(a, dt, me); // 近的先放好，遠的再讓開
    if (own) this.bar(own, dt, me); // 自己的血條永遠在最上面
    const { shelf } = this.view.props; if (shelf.hover) { const [x, y] = this.spot(...shelf.sign); this.outline('看書', x, y, 16 * this.unit, '#fff0cf', 'GameSans'); }
    this.words(dt); this.plates(dt); this.cut();
  }
  head(a) { return this.spot(a.x + (a.kx ?? 0), a.y + a.lift + (a.perch ?? 0) + (a.def?.flies ?? 0) * .6, a.z, a.size * (a.hero ? 1.06 : 1.02)); }
  // 隊友的血條擠在一起時，往左右或往上讓一格，慢慢移過去。真的沒位置就先收起來（左邊的隊伍欄看得到血量）
  room(a, x, y, w, h, dt) {
    const free = ([i, j]) => !this.tags.some(r => abs(r.x - x - i * w) < (r.w + w) / 2 && abs(r.y - y - j * h) < (r.h + h) / 2 - 1), seat = a.seat && free(a.seat) ? a.seat : SEATS.find(free), [i, j] = seat ?? SEATS[0], k = 1 - exp(-dt * 9);
    if (seat) this.tags.push({ x: x + i * w, y: y + j * h, w, h }); a.seat = seat; a.shown = (a.shown ?? 1) + (!!seat - (a.shown ?? 1)) * k; a.tagX = (a.tagX ?? 0) + (i * w - (a.tagX ?? 0)) * k; a.tagY = (a.tagY ?? 0) + (j * h - (a.tagY ?? 0)) * k; return !!seat;
  }
  // 面板底下的浮字、血條全部擦掉，才不會從半透明的底板透出來。面板是斜的，照著斜
  cut() {
    const g = this.g; g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    for (const { x, y, w, h, lean } of this.holes) { const s = h * lean / 2; g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + w + s, y); g.lineTo(x + w - s, y + h); g.lineTo(x - s, y + h); g.closePath(); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  }
  // 走到面板後面時血條先淡掉，才不會從面板邊緣露出一截。0 全藏、1 全露
  clear(x, y) { const u = this.unit; let k = min(1, max(0, (y - 6 * u) / (14 * u))); for (const h of this.holes) k = min(k, max(0, max(max(h.x - x, x - h.x - h.w) / u - 12, (max(h.y - y, y - h.y - h.h) / u - 6) * 2) / 34)); return k; }
  // 小怪的血條剛好疊在自己臉上、身上時淡掉，不然一條一條橫在臉上，看不到自己
  offFace(x, y) { if (!this.own) return 1; const u = this.unit, [near, soft, tall, most] = CORE, dx = abs(x - this.own[0]) / u - near * this.broad, dy = abs(y - this.own[1]) / u - tall; return 1 - most * min(1, max(0, 1 - dx / soft)) * min(1, max(0, 1 - dy / soft)); }
  bar(a, dt, me) {
    const u = a.u, s = stats(u), k = max(0, u.hp / s.hp); a.sting = k < (a.last ?? k) - .0001 ? SMALL.stay : max(0, (a.sting ?? 0) - dt); a.last = k; a.ghost = a.ghost === undefined ? k : k > a.ghost ? k : k + (a.ghost - k) * exp(-dt * 5);
    if ((u.kind === 'pet' || u.kind === 'foe' && !u.elite) && k >= .999 || u.boss || u !== me && u.buffs.some(b => b.hidden)) return;
    if (u.buffs.some(b => b.stealth) && u.kind === 'foe' || u.kind === 'foe' && !u.elite && this.bulk.some(b => b.z > a.z + .2 && abs(b.x - a.x) < b.size * .34 && (b.z - a.z) * SLOPE < b.size * .62)) return; // 整隻被頭目擋住的，血條也不畫
    const [x, y] = this.head(a), t = this.unit;
    if (x < -80 || x > this.w + 80 || y < -40 || y > this.h + 40) return;
    const seen = this.clear(x, y) * (1 - this.view.nap.quiet * (u === me ? .7 : 1)) * (u.kind === 'foe' && !u.elite ? this.offFace(x, y) * this.minor(a, x, y, t) : 1); if (seen <= 0) return; this.g.globalAlpha = seen;
    if (u === me) this.heroBar(u, s, k, a, x, y, t, dt); else if (u.kind === 'hero') this.mateBar(u, s, k, a, x, y, t, dt); else { const w = (u.elite ? 62 : SMALL.wide) * t; this.slab(x - w / 2, y - 6 * t, w, (u.elite ? 6.5 : SMALL.high) * t, k, a.ghost, u.kind === 'pet' ? FACE.mate : u.elite ? FACE.elite : FACE.foe, u.elite ? '#ff2236' : null); }
    if (me?.type === 'corgi' && me.style !== 'special' && u.buffs.some(b => b.id === 'scoop')) this.paper(x, y - (u.elite ? 17 : 13) * t, t); this.g.globalAlpha = 1;
  }
  // 小怪的血條留多濃：剛挨打的、我在打的才有。擠在一起時只留最前面那一條，才看得出是誰的
  minor(a, x, y, t) {
    const mine = this.prey.includes(a.id), k = mine ? 1 : min(1, a.sting / SMALL.out); if (k <= 0) return 0;
    if (!mine && this.small.some(([sx, sy]) => abs(sx - x) < SMALL.wide * t * .8 && abs(sy - y) < SMALL.high * t * 2.6)) return 0; this.small.push([x, y]); return k;
  }
  // 隊友：小一號，只看得到血。附近沒有敵人時才寫名字
  mateBar(u, s, k, a, x, y, t, dt) {
    const [w, h, gap] = MATE, calm = this.view.calm > QUIET, [bw, bh] = calm ? NAMED : [w + 8, h + gap], ok = this.room(a, x, y - bh * t / 2, bw * t, bh * t, dt), x0 = x + a.tagX - w * t / 2, y0 = y + a.tagY - (h + 3) * t;
    if (a.shown < .03) return; this.g.globalAlpha *= a.shown; this.slab(x0, y0, w * t, h * t, k, a.ghost, FACE.mate, null); this.guard(u, s, k, x0, y0, w * t, h * t); a.named = (a.named ?? 0) + ((calm && ok ? 1 : 0) - (a.named ?? 0)) * (1 - exp(-dt * 7));
    if (a.named > .03) { this.g.globalAlpha *= a.named; this.outline(u.name, x + a.tagX, y0 - 9 * t, 11.5 * t, '#eef2ff', 'GameSans'); }
  }
  guard(u, s, k, x0, y0, w, h) {
    const n = u.buffs.reduce((n, b) => n + (b.shield ?? 0), 0); if (n <= 0) return;
    const from = min(k, 1 - min(.5, n / s.hp)), to = min(1, from + n / s.hp); this.path(x0 + w * from, y0, w * (to - from), h); this.g.fillStyle = 'rgba(214,234,255,.9)'; this.g.fill();
  }
  heroBar(u, s, k, a, x, y, t, dt) {
    const w = 78 * t, h = 9 * t, x0 = x - w / 2 + 8 * t, y0 = y - 12 * t, g = this.g; this.slab(x0, y0, w, h, k, a.ghost, FACE.me, null, s.hp); a.full = a.full === undefined || k < a.full ? k : a.full + (k - a.full) * (1 - exp(-dt * REFILL)); if (k - a.full > .004) { this.path(x0 + w * a.full, y0, w * (k - a.full), h); g.fillStyle = 'rgba(246,255,226,.92)'; g.fill(); } this.guard(u, s, k, x0, y0, w, h); // 剛補回來的那一段先亮一下
    this.path(x0 - 2 * t, y0 + h + 1.5 * t, w, 3 * t); g.fillStyle = INK; g.fill();
    if (u.mp > 0) { this.path(x0 - 2 * t, y0 + h + 1.5 * t, w * min(1, u.mp / s.mp), 3 * t); g.fillStyle = '#5b9dff'; g.fill(); }
    this.path(x0 - 19 * t, y0 - 1.5 * t, 16 * t, h + 6 * t); g.fillStyle = '#ffc247'; g.fill();
    g.font = `${11 * t}px Anton`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#16110a'; g.fillText(u.level, x0 - 10.5 * t, y0 + h * .5 + 2 * t); this.here(x, y0 - 8 * t, t);
  }
  // 人一多就在自己頭上點一個小箭頭，一眼找得到自己
  here(x, y, t) {
    const lost = this.view.actors.crowd; if (lost < .03) return;
    const g = this.g, w = 8.5 * t, h = 9 * t, y1 = y - (1 + sin(this.view.time * 4)) * 1.6 * t; g.globalAlpha = lost; g.beginPath(); g.moveTo(x - w, y1 - h); g.lineTo(x + w, y1 - h); g.lineTo(x, y1); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 4 * t; g.strokeStyle = INK; g.stroke(); g.fillStyle = HERE; g.fill(); g.globalAlpha = 1;
  }
  // 斜邊的條：黑底、被打掉的那段先變白再縮回來
  slab(x, y, w, h, k, ghost, [light, dark], frame, hp = 0) {
    const g = this.g, pad = max(1.2, h * .2);
    this.path(x - pad * 1.4, y - pad, w + pad * 2.8, h + pad * 2); g.fillStyle = frame ?? INK; g.fill();
    if (frame) { this.path(x, y, w, h); g.fillStyle = INK; g.fill(); }
    if (ghost > k + .002) { this.path(x + w * k, y, w * (ghost - k), h); g.fillStyle = 'rgba(255,238,214,.85)'; g.fill(); }
    if (k <= 0) return;
    this.path(x, y, w * k, h); const paint = g.createLinearGradient(0, y, 0, y + h); paint.addColorStop(0, light); paint.addColorStop(.55, dark); g.fillStyle = paint; g.fill();
    if (!hp) return;
    g.strokeStyle = 'rgba(9,10,15,.55)'; g.lineWidth = 1; g.beginPath(); const lean = h * .4;
    for (let n = 250; n < hp; n += 250) { const at = x + w * n / hp, big = n % 1000 === 0; if (at > x + w * k) break; g.moveTo(at + lean, y); g.lineTo(at + lean * (big ? 0 : .45), y + h * (big ? 1 : .55)); } g.stroke();
  }
  path(x, y, w, h) { const g = this.g, s = h * .4; g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + w + s, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath(); }
  outline(text, x, y, size, fill, font = 'Anton') { const g = this.g; g.font = `${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * .24; g.strokeStyle = 'rgba(8,8,12,.9)'; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y); }
  // 上了頭條：頭上一張小報紙。號外流派的頭上已經飄著一張大的，就不畫
  paper(x, y, t) {
    const g = this.g; g.save(); g.translate(x, y); g.rotate(-.14); g.scale(t, t); g.fillStyle = INK; g.fillRect(-8, -6.5, 16, 13); g.fillStyle = '#fff1d2'; g.fillRect(-6.8, -5.3, 13.6, 10.6);
    g.fillStyle = '#e8541f'; g.fillRect(-5.4, -4, 10.8, 3); g.fillStyle = 'rgba(40,30,20,.72)'; for (const [px, py, w] of [[-5.4, .4, 4.6], [-5.4, 2.6, 4.6], [.6, .4, 4.8], [.6, 2.6, 3.4]]) g.fillRect(px, py, w, 1.1); g.restore();
  }

  lamps(sim, dt) {
    for (const lamp of sim.lamps) {
      const s = stats(lamp), k = lamp.gone ? lamp.relight / RELIGHT : lamp.hp / s.hp;
      lamp.ghost = max(k, k + ((lamp.ghost ?? k) - k) * exp(-dt * 5)); if (lamp.gone) this.relight(sim, lamp, dt); else lamp.told = 0; lamp.sore = lamp.gone || k < (lamp.held ?? k) ? SORE : max(0, (lamp.sore ?? 0) - dt); lamp.held = k;
      if (k <= .001 || k >= .999 || !lamp.sore || abs(lamp.x - this.view.stage.focus.x) > 26 || abs(lamp.z - this.view.stage.focus.z) > 22) continue;
      const [x, y] = this.spot(lamp.x, 0, lamp.z, 4.1), w = 46 * this.unit;
      this.slab(x - w / 2, y, w, 5 * this.unit, k, lamp.gone ? k : lamp.ghost, lamp.gone ? ['#fff6d8', '#ffd87a'] : FACE.lamp, null); this.outline('燈', x - w / 2 - 9 * this.unit, y + 2.5 * this.unit, 12 * this.unit, FACE.lamp[0], 'GameSans');
    }
  }
  // 站在熄掉的燈旁邊：正在點，還是要先清敵人。站定一下才說，衝過去不會閃一下
  relight(sim, lamp, dt) {
    const me = this.view.me, near = me && !me.gone && !me.dash && hypot(me.x - lamp.x, me.z - lamp.z) <= RELIGHT_R + 2.2; lamp.near = near ? (lamp.near ?? 0) + dt : 0; if (lamp.near < LINGER) return;
    if (sim.foes.some(f => f.boss && !f.gone && hypot(f.x - me.x, f.z - me.z) < BUSY)) return; // 正在打頭目，別拿這個吵人
    const foe = foesIn(sim, lamp.x, lamp.z, CLEAR_R).length > 0, close = hypot(me.x - lamp.x, me.z - lamp.z) < RELIGHT_R + me.r;
    if (abs(me.z - lamp.z) > SWAY || lamp.low === undefined) lamp.low = me.z < lamp.z; if (foe && (lamp.told = (lamp.told ?? 0) + dt) > TOLD) return; // 說過了就不再擋著怪。人在燈後面，牌子就放燈腳下；在前面就放燈頂上，才不會壓到人
    const [x, y] = this.spot(lamp.x, 0, lamp.z, lamp.low ? 0 : 4.9); this.notes.push([foe ? '先清掉怪才能點燈' : close ? '點燈中，站著別走' : '站近一點就能點亮', x, y + (lamp.low ? 20 : -8) * this.unit, foe ? '#ffb3a1' : '#ffe19a']);
  }
  // 要看清楚的提示：最後才畫，墊一塊底，傷害數字不會疊在字上。會壓到自己的頭和血條時，移到血條上面
  plates(dt) {
    const g = this.g, u = this.unit, head = this.own && this.tags[0]; let up = 0;
    for (const [text, x, y, fill] of this.notes) {
      g.font = `${14.5 * u}px GameSans`; const w = g.measureText(text).width + 22 * u, h = 25 * u;
      if (head && abs(x - head.x) < (w + head.w) / 2 && y > head.y - OVER * u && y < head.y + BODY[1] * u) up = y - head.y + OVER * u;
      this.path(x - w / 2 - h * .2, y - this.up - h / 2, w, h); g.fillStyle = PLATE; g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fill; g.fillText(text, x, y - this.up + u);
    }
    this.up += (up - this.up) * (1 - exp(-dt * 12)); this.notes.length = 0;
  }
  // 飛到一半撞在一起的（怪在走、數字越加越長）：左右慢慢推開
  part(dt) {
    const u = this.unit, live = this.list.filter(n => n.half && n.t < n.life * LEAVE).map(n => { const [x, y] = this.spot(n.x, n.y, n.z, n.h), k = away(n.t); return { n, x: x + n.side * (n.from + FLY[0] * k) * u + n.dx, y: y - FLY[1] * k * u - n.up }; }), k = min(.5, dt * 11);
    live.forEach((a, i) => { for (const b of live.slice(i + 1)) { const dx = a.x - b.x, near = a.n.half + b.n.half + GAP * u - abs(dx), way = dx < 0 ? -1 : 1; if (near <= 0 || abs(a.y - b.y) > (a.n.high + b.n.high) * .42) continue; a.n.dx += near * k * way; b.n.dx -= near * k * way; } });
  }
  words(dt) {
    this.part(dt); const g = this.g, u = this.unit, keep = [];
    for (const n of this.list) {
      n.t += dt; n.age += dt; if (n.t >= n.life) continue; keep.push(n); if (n.kind === 'zed') { this.zed(n); continue; }
      const [x, y] = this.spot(n.x, n.y, n.z, n.h), k = n.t / n.life, far = away(n.t), out = max(0, (k - LEAVE) / (1 - LEAVE)), pop = (1 + ((n.s.pop ?? 1.45) - 1) * exp(-n.t * 17)) * (1 - out * out * .92), rise = FLY[1] * far, size = n.s.size * u * pop; // 斜斜地往外飛，不要停在臉上
      g.save(); g.translate(x + n.side * (n.from + FLY[0] * far) * u + n.dx, y - rise * u - n.up); g.transform(1, 0, -.17, 1, 0, 0);
      this.outline(n.text, 0, 0, size, n.s.fill, n.s.sans ? 'GameSans' : 'Anton'); if (n.count) { const half = g.measureText(n.text).width / 2; this.outline(`×${n.count}`, half + size * .66, -size * .28, size * .58, '#9fe6ff'); } g.restore();
    }
    this.list = keep;
  }
}
