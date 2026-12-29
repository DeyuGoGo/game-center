// 場上每個人和怪物怎麼動。規則每秒算 30 次，這裡把中間補順，再加上跑步、出手、挨打、倒下的動作。
import { FOES } from '../sim/foe-types.js';
import { HERO_IDS } from '../sim/heroes.js';
import { inside } from '../sim/tells.js';
import { BURN, EDGE } from './cast.js';
import { BEHIND_BED } from './goddess.js';
import { FACE } from './finale.js';
import { footing } from './land.js';
import { photo } from './finale.js';
import { falling, knocked, lying } from './knock.js';
import { MARK } from './marks.js';
import { POSES, TWO_LOOKS, attackOf } from './poses.js';
import { BIG, SLOPE, rank } from './screen.js';
import { PITCH } from './stage.js';

const MOVES = { leap: { wind: 3, air: [1, 2], rest: 0 } }; // 有自己動作的招：蓄力、騰空（往上、往下）、落地各用哪一格
const { abs, cos, exp, floor, hypot, max, min, PI, sin } = Math, RISE = cos(PITCH);
const STEP = .38, FOE_STEP = .5, SEE = 34, ROOM = 1.75, SPREAD = 1.9, FLAT = .62, BEAT = .46, SING = [9, 11, 10, 11]; // 跑步一格前進多少（乘身高比例）、多遠以外不畫、隊友之間多近要讓開、最多讓多遠、前後的距離算幾成（人是立著的，前後讓開還是疊在一起，所以多往左右讓）、唱歌時多久換一個動作、換哪幾個
const VEIL = 5, DISSOLVE = .95, LATE = .035, SIZES = [.93, 1.08]; // 走到床後面多快變成影子；被晨光照到幾秒化成光點；同時倒下的一隻隻錯開多久；同一種小兵有大有小
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = k => 1 - (1 - k) * (1 - k), mix = (a, b, k) => a + (b - a) * k;
const MELT = .32, HOLD = .25, LINK = .22, FREE = .18, GO = .9, HALT = .4, STEADY = .035, LEAP = 4; // 分身幾秒散掉；前後差不到多少就維持原本的順序；離下一刀不到幾秒就停在收招的姿勢等；打中後幾秒可以改成跑；多快算在跑、慢到多少算停下來、連續走了幾秒才換成跑步的姿勢（只挪一步不換，才不會閃）；一格就移動這麼遠是傳送，不是在跑
const FLOAT = 1.15; // 轉職時浮多高
const WALK = 8; // 讓開太遠的人，每秒走多快回來
const OUT = .06, THUD = .06, SOON = .22; // 跳得多高，落地就壓多扁（幾倍）；走路時先看前面幾秒會走到的地方，擋住的樹早點淡掉；OUT：描在大怪身上的那一張，排在牠前面多少
const TURN = { boss: .2, foe: .07, dash: .3, hero: .24, flip: .1 }; // 轉身：怪要連續幾秒都朝另一邊才轉（頭目久一點）；人轉過一次之後，隔幾秒才能再轉（連續衝刺時久一點）；flip：翻面花幾秒，像翻一張紙牌
const SWAP = { time: .16, slack: .9 }; // 隊友從大隻的前面換到後面（或反過來）：花幾秒淡過去、淡的那一張往前多少才不會又被蓋住
const BRIEF = 9, DAZE = .12; // 頭目被暈不到幾拍就不換姿勢；其他怪暈完多停一下，連續被打時才不會一直換來換去
const HEAVE = { late: .013, small: { life: .62, high: 1.9, flips: 1, sway: 0, flat: .3 }, elite: { life: .5, high: .85, flips: 0, sway: .5, flat: .22 }, boss: { life: .6, high: 0, flips: 0, sway: .12, flat: .14 } }; // 被女神翻身掀起來：每遠一公尺晚幾秒、飛多久、多高、翻幾圈、歪多少、落地壓多扁
const POUNCE = { rush: 2.6, back: 4.2, base: .2, grow: .4, most: 1.8, shot: .22, coil: [.14, .11] }; // 怪物普攻撲上去：打到前幾拍開始衝、多快縮回來、撲多遠（照身高，頭目有上限）、遠程的往前頓多少；出手前往後縮多少（底數、每一單位身高再加多少）
const RIDE = .75, STRUCK = 1.6, SOFT = 2.1; // 騎在馬上高多少；怪挨打時亮多少、比多高還高就越壓不動
const DEEP = { from: .9, stay: .5, seen: .58, mate: .92, time: .14 }; // 站在大怪後面多遠，就照實畫在後面、再半透明地描在牠身上；已經在後面的，近到多少才換回前面；描得多濃（mate：還有隊友擋著的時候）；換過去花幾秒
const LOOSE = { near: 5, wide: .34, own: .30, row: 1.3, most: .75, fast: 5, back: 1.4 }; // 自己旁邊多遠以內的小怪要讓開；身體算多寬（怪、自己，乘身高）；前後差多遠就不用讓；最多讓多遠；讓開和回來多快
const NEAR = 4.2, MANY = 4, HUSH = .26, DIM = .2, DARK = [.02, .02, .05], PHANTOM = { breath: -1, lean: .16, seen: .5, shade: .6, tone: [.34, .16, .95, .6] }, MINE = { seen: .9, tone: [.34, .16, .95, .3] }, CLOAK = { seen: .94, tone: [.05, .02, .15, .5] }, COPY = { seen: .66, tone: [.30, .14, .92, .4] }, INK = { seen: .78, tone: [.03, .01, .07, .82] }; // 多近算在旁邊、幾隻怪算擠；頭目跟自己疊在一起時暗多少；小怪貼在自己身上時暗多少；影縫時的影子，自己的要看得清楚；自己隱身的時候是一團深色的影子，被特效蓋住也找得到；分身是半透明的紫色影子，才分得出哪個是本人；背刺丟下的分身是黑影
const THINNEST = .62, flipping = k => { const v = 2 * k * k * (3 - 2 * k) - 1; return abs(v) < THINNEST ? (v < 0 ? -THINNEST : THINNEST) : v; }; // 翻面：從原本那一面收窄、再從另一面展開。最窄留六成，再窄就像一張紙
const darker = ([r, g, b, a], k) => { const all = 1 - (1 - a) * (1 - k), over = (v, d) => (v * a * (1 - k) + d * k) / all; return [over(r, DARK[0]), over(g, DARK[1]), over(b, DARK[2]), all]; }; // 在原本的染色上面再壓一層暗
const RING = { me: [1, .74, .24], mate: [.42, .72, 1], foe: [.46, .33, .30], elite: [1, .045, .06], boss: [1, .03, .05] }, SHADE = [0, 0, .02];

// 躲在女神頭後面的：畫面上會不會疊到她的頭。疊到的就讓床整個擋住，不畫那層單色的影子（自己除外）
const onFace = a => { const [x, y, z, r] = FACE, low = a.y * RISE - a.z * SLOPE, mid = y * RISE - z * SLOPE; return abs(a.x - x) < r + a.size * .3 && low < mid + r && low + a.size > mid - r; };

export class Actors {
  constructor(view) { this.view = view; this.map = new Map(); this.me = null; this.crowd = 0; }
  get(u) { return this.map.get(u.id) ?? this.make(u); }
  mine() { const a = this.me && this.map.get(this.me.id); return a && !a.dead && !a.u.gone && !a.spot ? a : null; } // 畫面上的自己
  make(u) {
    const hero = u.kind === 'hero' || u.kind === 'pet', look = u.kind === 'pet' ? u.look : u.type, pose = hero ? POSES[look] : null, def = hero ? null : FOES[u.type];
    const a = { id: u.id, u, hero, look, pose, def, size: hero ? pose.size : def.tall * (u.elite || u.boss ? 1 : mix(...SIZES, (u.id * .618) % 1)), x: u.x, z: u.z, y: footing(u.x, u.z), lift: 0, face: u.side, run: (u.id * .37) % 1 * 4, speed: 0, swing: null, swings: 0, sore: 0, soreAt: 0, flash: 0, rest: 0, red: 0, squash: 0, kick: 0, kx: 0, kz: 0, ox: 0, oz: 0, slid: 0, ahead: 0, shade: 0, lean: 0, daze: 0, perch: 0, dead: null, born: this.view.time, phase: (u.id * .618) % 1, hop: null };
    a.other = !hero && TWO_LOOKS.has(u.type) && a.phase < .46; this.map.set(u.id, a);
    return a;
  }
  sheet(a) { return a.hero ? `${a.look}-${a.u.job && !(a.morph?.t < a.morph?.turn) ? 3 : 1}` : a.other ? `${a.u.type}-b` : a.u.type; }
  // 轉職：浮起來越來越亮，亮到只剩一個金色的輪廓時換衣服，再從光裡彈出來、舉手歡呼、落地。不轉圈：平面的圖轉到側面會薄得像一張紙
  morphing(a, pose, dt) {
    const m = a.morph; m.t += dt; if (m.t > m.end) { a.morph = null; return; }
    const old = m.t < m.turn, p = old ? m.t / m.turn : (m.t - m.turn) / (m.end - m.turn), rise = clamp((p - .38) / .5, 0, 1), white = old ? rise * rise * (3 - 2 * rise) : max(0, 1 - p * 3.2) ** 1.4, drop = clamp((p - .42) / .3, 0, 1);
    pose.lift += FLOAT * (old ? ease(p) : 1 - drop * drop); pose.tone = [1.15, .72, .27, white * .97]; pose.squash += old ? .10 * sin(min(1, p * 2.4) * PI) - .13 * rise : -.24 * exp(-p * 10) * cos(p * 34);
    if (!old) { pose.sheet = 'cheers'; pose.cell = HERO_IDS.indexOf(a.u.type) * 2 + 1; pose.lean = 0; if (drop === 1) pose.squash += .15 * exp(-(p - .72) * 14); }
  }

  // ── 事件 ──
  // period：普攻隔多久一下。兩下接得很近時直接連起來，中間才不會閃出一兩格站姿
  swing(u, spec, wind, end, period = 99) { const a = this.get(u), linked = period - end < LINK; a.swing = { ...spec, t: 0, wind, linked, left: false, end: linked ? period + .04 : max(end, wind + .16) }; }
  // 挨打：怪會亮一下、身體被壓一下。大隻的要隔一會兒才再亮、再壓，也壓得比較淺，不然八個人一起打牠會一直抖
  hit(u, power, dx, dz) {
    const a = this.get(u), fresh = a.hero || a.rest <= 0, soft = min(1, SOFT / a.size); a.red = 1;
    if (a.hero) a.flash = max(a.flash, min(1, power * 1.6)); else if (fresh) a.flash = u.boss ? .55 : 1;
    if (fresh || a.size <= BIG) a.squash = min(.34 * soft, a.squash + (a.hero ? .06 : (.13 + power * .12) * soft)); if (fresh) a.rest = u.boss ? .5 : .22;
    if (!a.hero && !u.boss) { a.kx = dx * .16 * (1 + power); a.kz = dz * .16 * (1 + power); }
  }
  // stay：躺著不消失（天使之翼，等一下就站起來）
  fall(u, dx, dz, stay = false) {
    const a = this.map.get(u.id);
    if (!a || a.dead) return;
    if (u.kind === 'pet') { a.dead = { t: 0, life: MELT, hero: true, melt: true }; this.view.fx?.gone(a); return; }
    if (u.boss) { a.dead = knocked(a, dx, dz); return; }
    const heavy = u.elite ? 1 : 0, wave = heavy || a.hero ? 0 : this.fell === this.view.tick ? ++this.falls : this.falls = 0; this.fell = this.view.tick;
    a.dead = a.hero ? { t: 0, life: 1.5, hero: true, stay } : { t: -min(.2, wave * LATE), life: [.52, .72][heavy], heavy, vx: dx * [5.4, 3][heavy], vz: dz * [5.4, 3][heavy], vy: [5.6, 3.8][heavy], spin: (dx >= 0 ? -1 : 1) * [11, 5][heavy] };
  }
  // 一局結束：怪物全部收掉。贏了等晨光掃到（finale.js），輸了嚇得淡出去
  close(win) { this.closing = true; this.quiet = true; if (!win) for (const a of this.map.values()) if (a.u.kind !== 'hero' && !a.dead) a.fade = 1; }
  // 女神翻身：旁邊的怪整圈被掀起來。離她越遠越晚飛起來
  heave(r) { for (const a of this.map.values()) { const d = hypot(a.x, a.z), how = a.u.boss ? HEAVE.boss : a.u.elite ? HEAVE.elite : HEAVE.small; if (!a.hero && !a.dead && d < r + a.u.r) a.hop = { ...how, t: -d * HEAVE.late, high: how.high * mix(.8, 1.25, a.phase), way: a.x < 0 ? 1 : -1 }; } }
  // 飛在半空：小的翻一圈，菁英歪一下，頭目只晃一晃。落地壓扁
  heaved(a, out) {
    const h = a.hop; h.t += this.dt; if (h.t < 0) return; const k = h.t / h.life; if (k >= 1) { a.hop = null; a.squash = max(a.squash, h.flat); return; }
    out.lift += h.high * 4 * k * (1 - k); out.turn += h.way * (h.flips * 2 * PI * ease(k) + h.sway * sin(k * PI * 2) * (1 - k)); out.squash += h.flat * (k < .16 ? 1 - k / .16 : -.5 * sin(k * PI)); out.breath = -1; out.cell = 7;
  }
  rise(u) { const a = this.get(u); a.dead = null; a.x = u.x; a.z = u.z; a.squash = -.25; }

  // ── 每一格 ──
  step(dt, alpha, world) {
    this.dt = dt; this.alpha = alpha;
    for (const list of [world.heroes, world.foes, world.pets]) for (const u of list) if (!u.gone && !this.closing || this.map.has(u.id)) this.follow(this.get(u), u, dt, alpha, world);
    for (const a of this.map.values()) { if (a.dead) this.dying(a, dt); else if (!world.byId[a.id] && !a.asleep) this.map.delete(a.id); }
    this.loosen(dt);
  }
  follow(a, u, dt, alpha, world) {
    a.u = u;
    if (a.spot) { a.y = footing(a.x, a.z); a.squash *= exp(-dt * 8); return; }
    if (a.fade !== undefined) { a.fade = max(0, a.fade - dt * 1.8); a.x -= a.face * dt * 2.4; return; }
    if (a.dawn !== undefined) { a.dawn += dt; if (a.dawn > DISSOLVE) this.map.delete(a.id); return; }
    if (u.gone || a.dead) return;
    const [x, z] = this.view.nap.hold(a, mix(u.px, u.x, alpha), mix(u.pz, u.z, alpha)), { x: wasX, z: wasZ } = a, warped = u.warp !== undefined && world.tick - u.warp < 2;
    this.aside(a, u, x, z, dt, world.heroes); a.x = x + a.ox; a.z = z + a.oz; const d = hypot(a.x - wasX - (a.hero ? 0 : a.ox - a.slid), a.z - wasZ); a.slid = a.ox; // 畫面上真的移動了多少，腳步才跟得上。小怪互相讓開的那一點不算走路
    if (!warped && d < LEAP) { a.speed = mix(a.speed, d / max(dt, .001), 1 - exp(-dt * 18)); if (d < 2) a.run += d / (STEP * (a.hero ? 1 : FOE_STEP / STEP) * a.size / 2.5); }
    a.y = mix(a.y, footing(x, z), 1 - exp(-dt * 16));
    const dash = u.dash, k = dash ? clamp((dash.i + alpha) / dash.n, 0, 1) : 0;
    if (a.high && !dash?.high) a.squash = max(a.squash, a.high * THUD); a.high = dash?.high ?? 0; a.air = k;
    a.lift = dash?.high ? dash.high * 4 * k * (1 - k) : max(0, a.lift - dt * 14); a.perch = mix(a.perch, dash?.clip === 'ride' || a.mount ? RIDE : 0, 1 - exp(-dt * 16));
    this.turning(a, u, dt);
    a.flash = max(0, a.flash - dt * 9); a.rest = max(0, a.rest - dt); a.red = max(0, a.red - dt * 4.5); a.squash *= exp(-dt * 13); const damp = exp(-dt * 14); a.kx *= damp; a.kz *= damp;
    if (a.swing) { a.swing.t += dt; if (a.swing.t > a.swing.end + .08) { a.swing = null; a.squash = max(a.squash, .07); } } // 收招換回站姿時身體壓一下，換圖才不會硬切
    a.moved = a.speed > (a.going ? HALT : GO) ? (a.moved ?? 0) + dt : 0; a.going = a.moved > STEADY; a.lean = mix(a.lean, clamp(a.speed / 6, 0, 1) * .10, 1 - exp(-dt * 12));
    const stun = u.buffs.find(b => b.stun); a.daze = stun && !(u.boss && (u.act || stun.until - stun.since < BRIEF)) ? DAZE : max(0, a.daze - dt); // 頭目出招到一半不會被打斷，姿勢也不換
  }
  // 轉身。規則那邊有時兩三拍之內翻過去又翻回來，照著畫會像在閃
  turning(a, u, dt) {
    a.since = (a.since ?? 9) + dt; if (a.face === u.side) { a.unsure = 0; return; } a.unsure = (a.unsure ?? 0) + dt;
    if (a.hero ? a.since < (u.dash ? TURN.dash : TURN.hero) : a.unsure < (u.boss ? TURN.boss : TURN.foe)) return; a.face = u.side; a.since = 0; a.squash = max(a.squash, .07);
  }
  // 站在同一點的隊友，畫面上各讓半步，才分得出誰是誰。自己不動，都是別人讓（只有畫面，規則裡的位置不變）
  // 看的是「現在畫在哪」，讓夠了就站住；走動時才慢慢回到原本的位置，所以站著的人不會飄來飄去
  aside(a, u, x, z, dt, heroes) {
    const { me } = this; if (u === me || u.kind === 'foe') return;
    const seat = this.view.nap.seat(u), k = 1 - exp(-dt * 6); if (seat) { a.ox += (seat.x - x - a.ox) * k; a.oz += (seat.z - z - a.oz) * k; return; } // 鬧鐘賴床時，圍著牠站成半圈
    let wx = 0, wz = 0; const back = exp(-dt * (.3 + a.speed * .5)); a.ox *= back; a.oz *= back;
    for (const b of heroes) {
      const o = b === u || b.gone ? null : this.map.get(b.id); if (!o || o.dead) continue;
      const dx = x + a.ox - o.x, dz = (z + a.oz - o.z) * FLAT, d = hypot(dx, dz); if (d >= ROOM) continue;
      const same = d < .12, way = u.id * 2.4, push = (ROOM - d) * (b === me ? 1 : .5); wx += (same ? cos(way) : dx / d) * push; wz += (same ? sin(way) * .8 : dz / d) * push; // 完全疊在一起時，照編號往不同方向散開
    }
    a.ox += wx * k; a.oz += wz * k; const far = hypot(a.ox, a.oz); if (far > SPREAD) { const keep = max(SPREAD, far - dt * WALK) / far; a.ox *= keep; a.oz *= keep; }
  }
  // 擠在自己旁邊的小怪，畫面上各往左右讓一點：看得出有幾隻，也不會站進自己身體裡（只有畫面，規則裡的位置不變）
  loosen(dt) {
    const m = this.mine(), k = 1 - exp(-dt * LOOSE.fast), back = exp(-dt * LOOSE.back), near = [];
    for (const a of this.map.values()) { if (a.hero || a.u.boss) continue; a.ox *= back; if (m && !a.dead && !a.u.dash && hypot(a.x - m.x, a.z - m.z) < LOOSE.near) near.push(a); else a.way = 0; }
    for (const a of near) {
      const half = a.size * LOOSE.wide, room = b => (half + (b.hero ? b.size * LOOSE.own * (b.pose.slide ? 2 : 1) : b.size * LOOSE.wide)) * max(0, 1 - abs(a.z - b.z) / LOOSE.row); a.aside = 0;
      for (const b of near) { const dx = a.x - b.x, need = b === a ? 0 : room(b) - abs(dx); if (need > 0) a.aside += (dx > 0 || dx === 0 && a.id > b.id ? 1 : -1) * need * .5; }
      const dx = a.x - m.x, need = room(m) - abs(dx); if (need > 0) a.aside += (a.way ||= dx >= 0 ? 1 : -1) * need; else a.way = 0;
    }
    for (const a of near) a.ox = clamp(a.ox + a.aside * k, -LOOSE.most, LOOSE.most);
  }
  // 誰畫在前面、誰被擋住。先排怪物，再排隊友（跟大隻的站在差不多同一排時才畫在牠前面，真的在後面就讓牠擋住，不會貼在牠臉上），自己最後。前後差一點點不換（deep 差太多才跟上），不然好幾個人站同一點時會一直換來換去，像在閃
  layering(shown) {
    const { screens } = this.view.cast, mine = shown.find(a => a.u === this.me && !a.dead), large = shown.filter(a => a.size > BIG && a.u.kind === 'foe');
    for (const a of shown) {
      if (!a.dead && !this.quiet) { screens.reveal(a, a === mine || !!a.u.boss || a.u.id === this.me?.held); if (a === mine && a.going) screens.reveal({ x: a.x + a.u.fx * a.speed * SOON, z: a.z + a.u.fz * a.speed * SOON, size: a.size }, true); } a.deep = clamp(a.deep ?? a.z, a.z - HOLD, a.z + HOLD); a.ahead = a.deep - a.z;
      a.shade += clamp((BEHIND_BED(a.x, a.z) && (a === mine || !onFace(a)) ? 1 : 0) - a.shade, -this.dt * VEIL, this.dt * VEIL);
    }
    for (const a of shown) if (a.hero && !a.dead && a !== mine) this.passing(a, screens.ahead(a, large, false));
    if (mine) this.placing(mine, shown, large); this.crowding(mine, shown); this.view.vfx.mine = mine ? { x: mine.x, v: (mine.y + mine.lift) * RISE - mine.z * SLOPE + mine.size * .5 } : null;
  }
  // 自己排在哪一層：誰都蓋不住。站在大怪後面時照實排到牠後面，再描一張在所有人前面（out）；連隊友也擋著的話，描得更濃
  placing(mine, shown, large) {
    const { screens } = this.view.cast, hid = this.hiding(mine, large), { cover } = this, front = screens.ahead(mine, shown, true);
    const at = rank(mine) - mine.ahead; mine.ahead = hid ? min(front, cover.length ? min(...cover.map(rank)) - .1 - at : 0) : front;
    if (cover.length) mine.out = max(front, max(...cover.map(rank)) + OUT - at);
    mine.mate = clamp((mine.mate ?? 0) + (hid && [...mine.over].some(b => b.hero) ? 1 : -1) * this.dt / DEEP.time, 0, 1);
  }
  // 自己真的站在大怪後面：排在牠後面，再描在牠身上，才不會像騎在牠頭上。cover：擋住自己的那幾隻
  hiding(mine, large) {
    const deep = mine.hid > 0 ? DEEP.stay : DEEP.from; this.cover = large.filter(b => !b.dead && b.z - mine.z > deep && abs(b.x - mine.x) < b.size * .42 + mine.size * .2 && (b.z - mine.z) * SLOPE < b.size * RISE);
    mine.hid = clamp((mine.hid ?? 0) + (this.cover.length ? 1 : -1) * this.dt / DEEP.time, 0, 1); return mine.hid > 0;
  }
  // 隊友在大隻的前後之間換位置：前面那張慢慢淡出（或淡入），不會一格就不見。fore：排在前面時的位置，front：前面那張多濃
  passing(a, want) {
    const up = a.over.size > 0; a.front = clamp((a.front ?? +up) + (up ? 1 : -1) * this.dt / SWAP.time, 0, 1); if (up) a.fore = want; if (a.front === 1) a.ahead = want;
  }
  // 自己旁邊擠不擠（0～1）：有隊友、好幾隻怪，或是貼著頭目。大隻的跟自己疊在一起時牠暗一點，才分得出誰是誰
  crowding(mine, shown) {
    const near = mine ? shown.filter(b => b !== mine && !b.dead && hypot(b.x - mine.x, b.z - mine.z) < NEAR + (b.u.boss ? b.size * .3 : 0)) : [], busy = near.some(b => b.u.kind === 'hero' || b.u.boss) || near.length >= MANY, k = 1 - exp(-this.dt * 6); this.crowd += (busy - this.crowd) * k;
    for (const b of shown) if (b.u.kind === 'foe') { const up = mine ? (b.z - mine.z) * SLOPE : 99, over = !b.dead && (b.size > BIG ? abs(b.x - mine?.x) < b.size * .42 + .5 && up > -2 && up < b.size * .85 : busy && abs(b.x - mine?.x) < (b.size + mine?.size) * .3 && up > -1.5 && up < b.size * .8); b.hush = (b.hush ?? 0) + (over - (b.hush ?? 0)) * k; }
  }
  dying(a, dt) {
    const d = a.dead; d.t += dt; if (d.t < 0) return;
    if (!d.hero && d.heavy < 2) { a.x += d.vx * dt; a.z += d.vz * dt; d.vy -= 17 * dt; a.lift = max(0, a.lift + d.vy * dt); if (a.lift <= 0 && d.vy < 0) { d.vy *= -.35; d.vx *= .5; d.vz *= .5; } }
    const boss = d.heavy === 2; if (boss) falling(a, this.view, dt);
    if (d.t < d.life) return; if (d.hero && !d.melt) { d.t = min(d.t, d.life + .1); return; }
    if (!boss && !d.melt) this.view.fx?.poof(a); this.map.delete(a.id);
  }

  draw(world, time) {
    const { cast, marks, grass, stage } = this.view, { x: fx, z: fz } = stage.focus;
    let tread = 0; this.prints = []; const shown = [...this.map.values()].filter(a => abs(a.x - fx) <= SEE && abs(a.z - fz) <= SEE); this.layering(shown);
    for (const a of shown) {
      const pose = a.dead ? this.fallen(a) : this.pose(a, world, time);
      if (!pose) continue; if (a.hush > .01) pose.tone = darker(pose.tone, a.hush * (a.size > BIG ? HUSH : DIM)); if (a.morph) this.morphing(a, pose, this.dt);
      const troupe = cast.troupes[pose.sheet ?? this.sheet(a)];
      if (!troupe) continue;
      const wide = a.size * (a.hero ? .30 : a.u.boss ? .42 : .34) * (pose.shade ?? 1), up = 1 / (1 + pose.lift * .35);
      const print = [a.x, a.y, a.z + .04, wide * (.7 + up * .3) * 1.05, wide * .56 * (.7 + up * .3), 0, SHADE, .9 * up * pose.seen, 0]; marks.put(MARK.shade, ...print); this.prints.push(print);
      if (!a.dead && !this.quiet) this.underfoot(a, marks);
      const card = { x: a.x + pose.dx, y: a.y + pose.lift, z: a.z + pose.dz, size: a.size * (pose.scale ?? 1), face: pose.face * (a.hero && a.since < TURN.flip ? flipping(a.since / TURN.flip) : 1), lean: pose.lean, squash: pose.squash, breath: pose.breath, turn: pose.turn, seen: pose.seen, tone: pose.tone, glow: pose.glow, wave: pose.wave, edge: a.hero ? EDGE.hero : a.u === this.aimed ? EDGE.aim : EDGE.foe, ahead: a.ahead - pose.dz, veil: a.dead || a.dawn !== undefined ? 0 : a.shade };
      troupe.put(pose.cell, card); if (a.front > 0 && a.front < 1 && !a.dead) troupe.put(pose.cell, { ...card, ahead: a.fore - pose.dz + SWAP.slack, seen: pose.seen * a.front, veil: 0 }); if (a.u === this.me && !a.dead && !a.spot) troupe.echo(pose.cell, a.hid > 0 ? { ...card, ahead: max(card.ahead, a.out - pose.dz) } : card, this.crowd, this.view.vfx.glare, a.hid > 0 ? mix(1, mix(DEEP.seen, DEEP.mate, a.mate), a.hid) : 0);
      if (!a.dead && pose.lift < .3 && tread < 13 && abs(a.x - fx) < 16) { grass.tread(a.x, a.z, .5 + a.size * .2); tread++; }
    }
  }
  // 站在紅圈裡的：影子再壓一次在紅圈上面，才像踩在地上
  grounded(marks, tells) { for (const p of this.prints) if (tells.some(t => inside(t, { x: p[0], z: p[2], r: p[3] }))) marks.put(MARK.shade, ...p, true); }
  underfoot(a, marks) {
    const u = a.u, r = a.size * .36;
    if (u === this.me) marks.put(MARK.ring, a.x, a.y, a.z, r * 1.12, r * 1.12, 0, RING.me, 1, 0);
    else if (u.kind === 'hero') marks.put(MARK.ring, a.x, a.y, a.z, r, r, 0, RING.mate, .5);
    else if (u.elite || u.boss) marks.put(MARK.ring, a.x, a.y, a.z, u.r * 1.5, u.r * 1.5, 0, RING[u.boss ? 'boss' : 'elite'], .72);
    else if (u.kind === 'foe') marks.put(MARK.ring, a.x, a.y, a.z, r * .92, r * .92, 0, RING.foe, .34); // 小隻的：細細一圈，不用紅色，紅色只留給危險的範圍
  }

  // 活著的時候：該用哪一張圖、身體怎麼歪
  pose(a, world, time) {
    const u = a.u, out = { cell: 0, dx: a.kx, dz: a.kz, lift: a.lift, face: a.face, lean: a.lean, squash: a.squash, breath: a.phase, turn: 0, seen: 1, glow: 0, tone: [1, 1, 1, 0] };
    if (a.spot) return photo(a.spot, out, time);
    if (a.dawn !== undefined) { const k = min(1, a.dawn / DISSOLVE); return Object.assign(out, { lift: out.lift + k * k * .9, tone: [1.3, 1.02, .6, min(.3, k)], glow: BURN + k, squash: -k * k * .12 }); }
    if (u.buffs.some(b => b.hidden)) return a.hero ? Object.assign(out, PHANTOM, u === this.me && MINE, { cell: a.pose.attack.cells[1] }) : null;
    if (u.buffs.some(b => b.stealth)) { if (u === this.me) Object.assign(out, CLOAK); else out.seen = u.kind === 'hero' ? .42 : 0; }
    if (a.hero) this.heroPose(a, u, out, a.going); else if (!this.view.nap.pose(a, out, time)) this.foePose(a, u, out, a.going, time);
    if (a.hop) this.heaved(a, out);
    out.lift += a.perch; if (a.pose?.float) out.lift += a.pose.float + sin(time * 2.2 + a.phase * 6) * .06;
    if (a.flash > 0 && !a.hero) out.glow = max(out.glow, a.flash * STRUCK);
    if (a.flash > 0 && a.hero) out.tone = [.9, .12, .07, a.flash * .34]; else if (u.kind === 'foe' && u.buffs.some(b => b.id === 'ablaze')) out.tone = [1, .3, .05, .36 + sin(time * 15 + a.phase * 6) * .08]; else if (u.buffs.some(b => b.slow)) out.tone = [.04, .12, .42, .13]; // 著火：整隻映成橘紅色。變慢：身上罩一層淡淡的暗藍
    if (u.kind === 'pet') { Object.assign(out, this.view.sim.byId[u.owner]?.style === 'backstab' ? INK : COPY); out.seen *= 1 - .8 * this.view.nap.quiet; } if (a.fade !== undefined) out.seen *= a.fade;
    const age = time - a.born;
    if (age < .3 && !a.hero) { out.seen *= clamp(age / .25, 0, 1); }
    return out;
  }
  heroPose(a, u, out, moving) {
    const s = a.swing, show = a.show; a.show = undefined;
    if (moving) this.stride(a, out); else if (show !== undefined && !s) this.singing(show, out);
    if (u.dash?.clip) this.dashPose(a, u, out);
    if (!s) return;
    const { cells, how, t, wind, end } = s, hitting = t >= wind, k = hitting ? clamp((t - wind) / max(.05, end - wind), 0, 1) : clamp(t / max(.02, wind), 0, 1);
    if (moving && hitting && t - wind > min(FREE, (end - wind) * .6) && (!s.linked || u.order?.kind === 'move')) s.left = true; if (s.left || u.dash) return; // 打完就跑
    out.cell = cells[!hitting ? 0 : k < .5 ? 1 : 2]; out.breath = -1;
    const snap = hitting ? exp(-k * 3.2) * min(1, (t - wind) / .035) : 0, back = hitting ? 0 : ease(k);
    if (how === 'lunge') { out.dx += u.fx * (snap * .55 - back * .16); out.dz += u.fz * (snap * .55 - back * .16); out.lean += snap * .10 - back * .10; out.squash += back * .06 - snap * .07; }
    else if (how === 'throw') { out.dx += u.fx * (snap * .16 - back * .08); out.dz += u.fz * (snap * .16 - back * .08); out.lean += snap * .19 - back * .12; out.squash += back * .04 - snap * .05; }
    else if (how === 'spin') { out.lean += snap * .2 - back * .15; if (hitting && t - wind > .06 && t - wind < .14) out.face = -out.face; out.squash += back * .1 - snap * .05; out.dx += u.fx * snap * .3; out.dz += u.fz * snap * .3; }
    else if (how === 'hop') { out.lift += sin(clamp(t / max(.24, end), 0, 1) * PI) * .5; out.squash += back * .08 - snap * .1; }
    else if (how === 'jump') { out.squash += back * .16; }
    else { out.squash += .05 + sin(t * 40) * .012; out.lean -= .04; }
  }
  // 跑步六張圖是一大步：第三張兩腳離地最高，第五張踩下去最低。身體跟著上下、前後擺，頭髮和衣角往後飄
  stride(a, out) {
    out.cell = 1 + floor(a.run) % 6; out.breath = -1; const w = (a.run % 6 - 2.5) * PI / 3; if (a.pose.slide) { out.lift += abs(sin(a.run * PI / 3)) * .02; out.lean += sin(a.run * PI / 3) * .05; return; }
    const up = .5 + .5 * cos(w), k = a.size / 2.5; out.lift += up * up * .15 * k; out.squash += max(0, -cos(w - .5)) * .05 - up * .022; out.lean += .02 + sin(w) * .045; out.wave = clamp(a.speed / 5, 0, 1);
  }
  // 開演唱會：照著拍子換姿勢，每一拍跳一下
  singing(t, out) { const k = t / BEAT % 1; out.cell = SING[floor(t / BEAT) % SING.length]; out.breath = -1; out.lift += sin(min(1, k * 1.8) * PI) * .16; out.squash += exp(-k * 9) * .07; out.lean += sin(t / BEAT * PI) * .06; out.wave = .8; }
  dashPose(a, u, out) {
    const d = u.dash, k = d.i / d.n; out.breath = -1; out.lean += .16;
    const cells = (a.pose[{ ride: 'w', leap: 'r', roll: 'q', charge: 'e' }[d.clip]] ?? attackOf(u, a.pose)).cells; // pounce：普攻撲上去
    out.cell = d.clip === 'leap' ? cells[k < .55 ? 0 : 1] : cells[k < .2 ? 0 : 1];
    if (d.clip === 'roll') out.turn = -a.face * k * PI * 2 * .5;
  }
  foePose(a, u, out, moving, time) {
    const d = a.def, act = u.act, stunned = a.daze > 0, own = MOVES[act?.key];
    if (d.flies) { out.lift += d.flies + sin(time * 3.1 + a.phase * 9) * .12; out.cell = floor(time * 13 + a.phase * 4) % 4; }
    else if (moving) { out.cell = floor(a.run) % 4; out.lift += abs(sin(a.run * PI / 2)) * .09; out.breath = -1; }
    if (stunned || u.push) { out.cell = 7; out.lean -= .1; if (stunned) out.dx += sin(time * 30 + a.phase * 9) * .02; return; }
    if (u.dash) { out.cell = own ? own.air[+(a.air > .5)] : 5; out.lean += own ? .16 - a.air * .26 : .16; return; }
    if (!act) return;
    if (act.kind === 'attack') { this.lunge(a, u, act, out); return; }
    const total = max(1, act.hitAt - act.since), k = (this.view.tick - act.since) / total, after = this.view.tick - act.hitAt; // 用拍數算，跟規則完全對得上
    out.breath = -1;
    if (after < 0) { out.cell = own?.wind ?? 4; const b = ease(clamp(k, 0, 1)); out.squash += b * (own ? .24 : .12); out.lean -= b * .2; out.dx -= u.fx * b * .14 - sin(time * 46) * .025 * b; out.dz -= u.fz * b * .14; out.glow = b * .5; return; }
    if (own) { out.cell = own.rest; return; }
    const snap = exp(-after / 4.5); out.cell = after < 5 ? 5 : 6; out.lean += snap * .24; out.squash -= snap * .08; out.dx += u.fx * snap * .36; out.dz += u.fz * snap * .36;
  }
  // 怪物的普攻：先往後縮，再整隻撲上去，打到的那一拍剛好伸到最前面。遠程的只往前頓一下
  lunge(a, u, act, out) {
    const now = this.view.tick + this.alpha, left = act.hitAt - now, k = ease(clamp(1 - left / max(1, act.hitAt - act.since), 0, 1)), go = clamp(1 - left / POUNCE.rush, 0, 1), after = max(0, -left), far = a.def.shot ? POUNCE.shot : min(POUNCE.most, POUNCE.base + a.size * POUNCE.grow);
    const back = k * (1 - go) * (POUNCE.coil[0] + a.size * POUNCE.coil[1]), ahead = left > 0 ? go * go * far : far * exp(-after / POUNCE.back), way = ahead - back; out.breath = -1;
    out.cell = left > .8 ? 4 : after < 5 ? 5 : 6; out.dx += u.fx * way; out.dz += u.fz * way; out.lift += a.def.flies ? 0 : sin(go * PI) * a.size * .07;
    out.lean += left > 0 ? go * .2 - k * (1 - go) * .16 : .26 * exp(-after / 4.5); out.squash += left > 0 ? k * (1 - go) * .11 - go * .06 : -.09 * exp(-after / 4) + .05 * sin(min(1, after / 6) * PI);
  }
  fallen(a) {
    const d = a.dead, k = clamp(d.t / d.life, 0, 1); if (d.t < 0) return { cell: this.closing ? 0 : 7, dx: 0, dz: 0, lift: a.lift, face: a.face, lean: 0, squash: 0, breath: -1, turn: 0, seen: 1, tone: [1, 1, 1, 0], glow: 0 };
    if (d.melt) return { cell: 0, dx: 0, dz: 0, lift: a.lift + k * .35, face: a.face, lean: 0, squash: -k * .16, breath: -1, turn: 0, seen: 1 - k * k, tone: [.24, .09, .78, .55 + k * .4], glow: 0, shade: .6 };
    if (d.hero) { if (d.t > d.life && !d.stay) return null; return { cell: 0, dx: 0, dz: 0, lift: a.lift + k * .2, face: a.face, lean: -.1, squash: 0, breath: -1, turn: a.face * ease(clamp(k * 2.4, 0, 1)) * 1.35, seen: d.stay ? 1 : 1 - max(0, k - .45) / .55, tone: d.stay ? [1, .9, .66, .3] : [.55, .62, .95, .35 + k * .4], glow: d.stay ? .25 : 0 }; }
    if (d.heavy === 2) return lying(d, a);
    return { cell: 7, dx: 0, dz: 0, lift: a.lift, face: a.face, lean: 0, squash: 0, breath: -1, turn: d.spin * d.t, seen: 1 - max(0, k - .72) / .28, tone: [1, .95, .9, max(0, .45 - d.t * 6)], glow: 0, shade: .8 };
  }
}
