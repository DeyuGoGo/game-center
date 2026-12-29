// 導演：規則那邊每一拍算完，把發生的事交給這裡，變成動作、特效、數字和鏡頭。
import { DT } from '../sim/math.js';
import { FOES } from '../sim/foe-types.js';
import { World } from './world.js';
import { Actors } from './actors.js';
import { attackOf } from './poses.js';
import { FxBook } from './fx/index.js';
import { FX2 } from './vfx.js';
import { COMMON } from './fx/common.js';
import { strike } from './fx/foes.js';
import { sip } from './fx/parts.js';
import { SETTLE, TURN, change } from './fx/change.js';
import { Overlay } from './overlay.js';
import { HIT, MARK, MOTIF } from './marks.js';
import { footing } from './land.js';
import { faceOf } from '../sim/goddess.js';
import { drawChest, chestLands, chestOpens } from './chest.js';
import { LINGER } from './knock.js';
import { Nap } from './snooze.js';
import { FACE, Finale } from './finale.js';
import { BOOK_IDS } from '../sim/books.js';
import { Wading } from './wading.js';

// 鏡頭最多看到地圖邊緣多遠。南邊放寬一點，站在最下面才不會被操作列蓋住
// PILLOW：女神補回多少睡眠，數字跳在被子上，不蓋她的臉
const LIMIT = 50, SOUTH = 55.5, SIGHT = 15, NEAR = 13, CROWD = 3, DANGER = [1, .04, .03], NOISE = .26, BURN = .26, HOMING = 1.7, DUCK = 3.6, HOME_TINT = [.42, .30, 1], PILLOW = { id: 'pillow', x: 2.7, z: 3.6, y: 0, lift: 0, size: 3.6 }, { atan2, exp, hypot, max, min } = Math;
// 紅圈裡這幾點要看得到，擋住的樹和石頭淡掉。走多遠（範圍的幾倍）、偏多少（直條是半寬的幾倍，其他是角度）
const RIM = Array.from({ length: 12 }, (_, i) => [.96, i * Math.PI / 6]), LOOK = { disc: [[0, 0], ...RIM, [.5, 0], [.5, 2.1], [.5, 4.2]], donut: RIM, cone: [[.5, 0], [.96, 0], [.96, .5], [.96, -.5], [.96, .95], [.96, -.95], [.5, .9], [.5, -.9]], lane: [.1, .3, .5, .7, .96].flatMap(k => [[k, -.9], [k, 0], [k, .9]]) };
const mix = (a, b, k) => a + (b - a) * k;
const STAR = { dim: .8, near: 8, hold: .55, in: 7, out: 3.5 }; // 自己轉職時：四周多暗、鏡頭推近多少、換完再停多久、變暗和變回來多快
export const heads = hits => { const n = new Set(hits.map(h => h.a)).size; return n > 1 ? n : 0; }; // 打中幾隻：同一隻挨好幾下只算一隻；只有一隻就不寫
const SIPPING = .04, GULP = { least: 12, every: .8 }; // 吸血多少以上才飛血珠；補了多少、隔幾秒跳一次數字
const MILD = .55, SPOT = 1.4; // 怪打隊友時特效多淡；驚嘆號最快隔幾秒跳一次
const SORE = .24, SOOTHE = 1, SKIN = .6; // 連續挨打：幾秒忘掉、每多一下淡多少；打中的光離身體中心多遠
const COVER = { might: [1, .52, .2], magic: [.72, .5, 1.1], haste: [.86, .9, .3], crit: [1, .34, .28], life: [.42, 1, .46], guard: [.62, .74, 1], calm: [.4, .72, 1.1], swift: [.3, .95, .88] }; // 每本書的光，跟封面同色
const SLIP = 7; // 打開商店時，鏡頭多快往旁邊讓，自己才不會被面板蓋住
const RUSH = 2.4, WARP = 5; // 衝刺完多快恢復跟緊；瞬移之後幾拍以內也當成在衝刺
// 頭目在旁邊時，鏡頭往牠那邊讓多少（左右）、最多讓多遠（往上）、拉遠多少。roof：身高 0 的怪站在鏡頭中心後面多遠，剛好碰到血條；每高 1，就要近 TALL 才看得到頭。賴床時要留位置給上面那隻手
const BOSS = { up: { side: .16, most: 6, roof: 9.1, far: 4.2 }, nap: { side: .6, most: 9, roof: 5, far: 6 } }, TALL = 1.47;

export class Show {
  constructor(canvas, paper, manager) {
    const scene = this.scene = new World(canvas, manager);
    for (const key of ['stage', 'cast', 'marks', 'grass', 'vfx', 'water', 'props', 'goddess']) this[key] = scene[key];
    this.actors = new Actors(this); this.fx = new FxBook(this); this.kit = this.fx.kit; this.overlay = new Overlay(this, paper); this.wading = new Wading(this); this.nap = new Nap(this);
    this.time = 0; this.tick = 0; this.hold = 0; this.clicks = []; this.follow = true; this.seat = 0; this.side = [0, 0]; this.aside = this.slip = 0; this.calm = 1; this.told = []; this.burnt = [];
  }
  // 換一局：把上一局留下的人、特效、數字都清掉
  reset(seat = 0) {
    Object.assign(this, { seat, tick: 0, hold: 0, aside: 0, slip: 0, clicks: [], follow: true, me: null, sim: null, finale: null, star: 0, rush: 0, calm: 1, gone: 0, told: [], burnt: [] }); this.stage.post.final.uDawn.value = 0; this.stage.tilt = 0; this.scene.gloom = 0; this.scene.motes.face.value.set(...FACE); this.actors.closing = false; this.actors.map.clear(); this.fx.shots.clear(); this.fx.zones.clear(); this.kit.acts = []; this.vfx.live = []; this.vfx.now.length = 0; Object.assign(this.overlay, { list: [], wound: null });
    Object.assign(this.scene.stage, { trauma: 0, tired: 0, loose: 0 }); this.goddess.rest(); this.nap.reset();
  }
  // 快轉之後：把畫面上的人直接放到現在的位置，倒下或離場的收掉
  snap(sim) { this.nap.reset(); this.told = []; this.burnt = []; this.overlay.wound = null; this.actors.map.clear(); this.fx.shots.clear(); this.fx.zones.clear(); this.tick = sim.tick; this.sim = sim; this.me = this.actors.me = sim.heroes[this.seat]; }
  end(sim) { this.fx.leave(); for (const a of this.actors.map.values()) a.trail = null; for (const t of sim.tells) this.burnt.push({ t, age: 0, k: min(1, (sim.tick - t.born) / max(1, t.until - t.born)) }); this.told = []; this.actors.close(!!sim.over.win); this.finale = new Finale(this, sim, !!sim.over.win); }
  get tint() { return this.scene.tint; }
  load(units) { return this.scene.load(...units); }
  size(w, h, ratio, inkRatio = ratio) { this.stage.size(w, h, ratio); this.overlay.size(w, h, inkRatio); }
  pause(s) { this.hold = max(this.hold, s); }
  click(x, z, kind = 'move') { this.clicks.push({ x, z, t: 0, kind }); }

  // ── 規則算完一拍 ──
  on(sim) {
    if (this.finale) return;
    this.tick = sim.tick; this.sim = sim; this.me = sim.heroes[this.seat]; this.actors.me = this.me; this.fx.tick(sim); this.keep(sim);
    this.struck = []; for (const e of sim.events) this[`on_${e.t}`]?.(e, sim); this.score(); this.gulp();
  }
  // 吸血一下一下太碎：存一小段時間，再跳一個綠色的數字
  gulp() {
    const { me } = this, got = me.tally.drank - (this.drank ?? 0); if (got < GULP.least || this.time - (this.drankAt ?? -9) < GULP.every) return;
    this.drank = me.tally.drank; this.drankAt = this.time; const a = this.actors.map.get(me.id); if (a) this.overlay.number(a, got, 'heal', { mark: '+' });
  }
  // 我打出去的傷害：同一拍打中三隻以上只跳一個總數，零星的各跳各的
  score() {
    if (this.nap.quiet > .4) return; const list = this.nap.slap ? this.struck.filter(h => h.a !== this.nap.a) : this.struck, many = list.filter(h => h.kind !== 'basic'); if (many.length < CROWD) { for (const h of list) this.overlay.number(h.a, h.n, h.kind, { side: h.side }); return; }
    const mean = f => many.reduce((s, h) => s + f(h), 0) / many.length, at = { id: 'crowd', x: mean(h => h.a.x), z: mean(h => h.a.z), y: 0, lift: 0, size: 2.6 };
    this.overlay.number(at, many.reduce((s, h) => s + h.n, 0), many.filter(h => h.kind === 'magic').length * 2 > many.length ? 'storm' : 'crowd', { count: heads(many), side: at.x < this.me.x ? -1 : 1 }); for (const h of list) if (h.kind === 'basic') this.overlay.number(h.a, h.n, 'basic', { side: h.side });
  }
  on_attack(e, sim) { const u = sim.byId[e.u], a = this.actors.get(u); if (!a.pose) return; a.swings++; this.actors.swing(u, attackOf(u, a.pose), e.wind, min(e.period * .92, e.wind + .3), e.period); }
  on_swing(e, sim) { const u = sim.byId[e.u]; if (u.kind === 'foe') this.maul(u, sim.byId[e.b]); else this.fx.by(u, () => this.fx.of(u).attack?.(this.kit, this.actors.get(u), e.crit)); }
  // 一下子挨好幾下：後面的淡一點，才不會疊成一團白光、人都看不見
  thin(a) { const left = a.sore * exp(-(this.time - a.soreAt) / SORE); a.soreAt = this.time; a.sore = left + 1; return 1 / (1 + left * SOOTHE); }
  // 怪物的普攻打中了：爪子、嘴、角落在對方身上。打別人的淡一點，才看得出哪幾下是打我的
  maul(u, b) {
    const a = this.actors.get(u); if (!b || a.dead) return; const to = b.kind === 'goddess' ? { x: a.x + u.fx * 1.3, z: a.z + u.fz * 1.3 } : this.actors.map.get(b.id) ?? b;
    this.kit.on(to, () => this.fx.by(u, () => strike(this.kit, a, to.x, to.z, (to.size ?? 2.2) * .45 + (to.lift ?? 0)), (b === this.me ? 1 : MILD) / (1 + max(0, (to.sore ?? 0) - 1) * SOOTHE)));
  }
  // 怪發現我了，衝過來：頭上跳一個驚嘆號。一群一起發現時只跳一個
  on_notice(e, sim) { if (sim.byId[e.b] !== this.me || this.time - (this.spotted ?? -9) < SPOT) return; this.spotted = this.time; this.overlay.number(this.actors.get(sim.byId[e.u]), '!', 'alert'); }
  on_shot(e, sim) { const u = sim.byId[e.src]; if (u && u.kind !== 'foe' && u.act?.kind === 'attack') this.fx.by(u, () => this.fx.of(u).attack?.(this.kit, this.actors.get(u))); }
  on_cast(e, sim) { const u = sim.byId[e.u], a = this.actors.get(u); this.actors.swing(u, a.pose[e.key], e.hit, max(e.end, e.hit + .3)); this.fx.by(u, () => this.fx.of(u).cast?.[e.key]?.(this.kit, e, a)); }
  on_fx(e) { this.fx.play(e); if (e.r > 0) this.wading.touch(e.x, e.z, e.r * .6); }
  on_hit(e, sim) {
    const u = sim.byId[e.b], src = sim.byId[e.a];
    if (!u) return;
    if (u.kind === 'goddess') { this.noisy(src); return; }
    if (u.kind === 'lamp') { this.kit.sparks(u.x, u.z, 4, { h: 1.6, color: [1, .8, .5] }); return; }
    const a = this.actors.get(u), from = src ? this.actors.map.get(src.id) ?? src : a, l = hypot(a.x - from.x, a.z - from.z) || 1, dx = (a.x - from.x) / l, dz = (a.z - from.z) / l, power = min(1, e.n / (a.hero ? 260 : 170));
    const thin = a.hero ? this.thin(a) : 1, skin = a.hero ? SKIN : .2; this.actors.hit(u, power * thin, dx, dz); this.wading.struck(a, power, this.time);
    const book = this.fx.of(src), h = a.size * .45 + a.lift + (a.def?.flies ?? 0);
    if (e.kind !== 'dot') this.kit.on(a, () => this.fx.by(src, () => { COMMON.impact(this.kit, a.x - dx * skin, a.z - dz * skin, h, [dx, dz], book.tint ?? COMMON.tint, power * thin); (book.hit ?? COMMON.hit)(this.kit, a.x - dx * skin, a.z - dz * skin, h, e.crit, a, e.kind === 'basic' ? src : null); if (e.kind === 'basic' && src?.kind === 'hero' && src.s.steal > SIPPING) sip(this.kit, a.x, a.z, h, this.actors.get(src)); }, thin));
    const side = dx < 0 ? -1 : 1; if (u === this.me) this.overlay.hurt(a, e.n); else if (src === this.me && u.kind === 'foe') this.struck.push({ a, n: e.n, side, kind: e.crit ? 'crit' : e.kind === 'dot' ? 'dot' : e.kind === 'basic' ? 'basic' : e.school === 'ap' ? 'magic' : 'skill' });
    if (u === this.me && power > .25) this.stage.shake(power * .25);
  }
  // 女神被吵到：床抖一下，吵的那一邊爆出一個聲音
  noisy(src) {
    this.goddess.shake.value = .035; if (!src || this.time - (this.noiseAt ?? -9) < NOISE) return;
    this.noiseAt = this.time; const l = hypot(src.x, src.z) || 1; COMMON.noise(this.kit, src.x / l * 4.7, src.z / l * 4.7);
  }
  on_toss(e) { COMMON.toss(this.kit, e.r); this.goddess.mood('toss', true); this.actors.heave(e.r); this.overlay.hush(); }
  on_heal(e, sim) { const u = sim.byId[e.u], a = this.actors.map.get(e.u); if (u.kind === 'goddess' && e.n >= 12) this.overlay.number(PILLOW, e.n, 'heal', { mark: '+' }); if (!a || u.kind === 'foe' || e.n < 12) return; if (this.time - (a.healAt ?? -9) > .5) { a.healAt = this.time; COMMON.heal(this.kit, a, e.n); } if (u === this.me) this.overlay.number(a, e.n, 'heal', { mark: '+' }); }
  on_coming(e, sim) { for (const id of e.who) { const a = this.actors.map.get(id); if (a) this.overlay.number(a, e.type === 'guard' ? '我回去守' : e.type === 'danger' ? '好' : '來了', 'word'); } }
  on_shield(e, sim) { const u = sim.byId[e.u]; if (u.kind === 'hero') COMMON.shield(this.kit, this.actors.get(u)); }
  on_miss(e, sim) { const u = sim.byId[e.u], a = this.actors.map.get(e.u); if (!a || u !== this.me || u.dash || this.time - (a.missAt ?? -9) < .7) return; a.missAt = this.time; this.overlay.number(a, '閃過', 'word'); }
  on_die(e, sim) {
    const u = sim.byId[e.u], by = sim.byId[e.by], a = this.actors.map.get(e.u);
    if (!a || a.asleep) return; // 鬧鐘不是被打倒，是睡著了
    const l = by ? hypot(a.x - by.x, a.z - by.z) || 1 : 1; this.actors.fall(u, by ? (a.x - by.x) / l : a.face, by ? (a.z - by.z) / l : 0);
    if (u.kind === 'foe' && by === this.me) COMMON.coins(this.kit, a.x, a.z, min(5, 1 + u.tier));
    if (u.elite || u.boss) { this.stage.shake(u.boss ? .6 : .28); this.pause(u.boss ? .12 : .05); }
  }
  on_gold(e, sim) { if (sim.byId[e.u] === this.me) this.overlay.gold(this.actors.get(this.me), e.n); }
  on_level(e, sim) { COMMON.level(this.kit, this.actors.get(sim.byId[e.u])); }
  on_job(e, sim) { const u = sim.byId[e.u], a = this.actors.get(u); a.morph = { t: 0, turn: TURN, end: TURN + SETTLE }; change(this.kit, a, u === this.me); }
  // 讀了一本書：書從書架飛過來，書架跟著亮。別人讀的淡一點
  on_book(e, sim) { const u = sim.byId[e.u], a = this.actors.map.get(e.u), { shelf } = this.props; if (!a || u.gone) return; shelf.flare = 1; this.fx.by(u, () => COMMON.read(this.kit, a, BOOK_IDS.indexOf(e.id), COVER[e.id], shelf.top)); }
  on_recall(e, sim) { const a = this.actors.map.get(e.u); if (e.on !== 2 || !a) return; COMMON.warp(this.kit, e.x, e.z); COMMON.warp(this.kit, sim.byId[e.u].x, sim.byId[e.u].z); }
  on_angel(e, sim) { const u = sim.byId[e.u], a = this.actors.get(u); this.actors.fall(u, a.face, 0, true); COMMON.angel(this.kit, a, e.s); if (u === this.me) this.stage.shake(.3); }
  on_angelup(e, sim) { const u = sim.byId[e.u], a = this.actors.get(u); this.actors.rise(u); COMMON.revive(this.kit, a.x, a.z); if (u === this.me) this.overlay.number(a, '站起來了', 'word'); }
  on_revive(e, sim) { this.actors.rise(sim.byId[e.u]); COMMON.revive(this.kit, e.x, e.z); }
  on_chest(e) { chestLands(this.kit, e.x, e.z); }
  on_opened(e) { chestOpens(this.kit, e.x, e.z); }
  on_snooze(e) { const a = this.actors.map.get(e.u); if (!a) return; if (e.on) this.nap.nod(a); else if (e.late) this.nap.miss(a); else this.nap.press(a, false); }
  on_dawn(e) { const a = this.actors.map.get(e.u); if (a) this.nap.press(a, true); }
  on_relit(e, sim) { const u = sim.byId[e.u]; COMMON.relit(this.kit, u.x, u.z); }

  // ── 每一格 ──
  frame(dt, alpha, sim, night) {
    this.hold = max(0, this.hold - dt); const t = this.hold > 0 ? dt * .1 : dt; this.time += t;
    const me = this.me, x = mix(me.px, me.x, alpha), z = mix(me.pz, me.z, alpha);
    this.settle(dt, sim, x, z); this.lean(dt, sim, x, z); this.chase(dt, me, sim); if (this.follow) { const [gx, gz] = this.framing(x, z); this.slip = mix(this.slip, this.aside * this.stage.reach, 1 - Math.exp(-dt * SLIP)); this.stage.look(gx + this.side[0] - this.slip, gz + this.side[1]); }
    this.goddess.mood(this.finale?.face ?? faceOf(sim)); this.spotlight(t);
    this.props.lights.forEach((l, i) => { l.lit = !sim.lamps[i]?.gone && !this.finale?.out(l); });
    this.finale?.frame(t, dt); this.scene.step(t, night); this.actors.step(t, alpha, sim); this.nap.frame(sim, t); this.wading.step(t); this.trails(t); this.actors.draw(sim, this.time);
    const left = this.finale ? 1 - (this.gone = min(1, this.gone + t * 3)) : 1; if (left > 0) drawChest(this, sim, this.finale ? 1 : alpha, left); this.warnings(this.finale ? null : sim, alpha, t, sim); if (!this.finale) this.actors.grounded(this.marks, sim.tells); if (!this.finale) this.homing(sim, alpha); this.fx.draw(t, alpha, sim); this.pointers(t); this.extra?.();
    this.scene.settle(t); this.scene.render(t); this.overlay.draw(dt, sim, me);
  }
  // 衝刺和瞬移時鏡頭慢半拍才跟上，停下來後再收緊。忍者一秒閃十幾下，跟太緊畫面會一直甩
  chase(dt, me, sim) { this.rush = me.dash || sim.tick - (me.warp ?? -WARP) < WARP ? 1 : max(0, this.rush - dt * RUSH); this.stage.loose = this.rush * this.rush * (3 - 2 * this.rush); }
  // 自己轉職：四周暗下來、鏡頭推近，換好衣服再慢慢退回去
  spotlight(dt) { const m = this.actors.get(this.me).morph, on = m && m.t < m.turn + STAR.hold; this.star += ((on ? 1 : 0) - this.star) * (1 - Math.exp(-dt * (on ? STAR.in : STAR.out))); if (!this.finale) this.scene.gloom = STAR.dim * this.star; }
  // 離女神的床多近（只算南邊），0～1。旁邊有敵人時不算：打架時要看得到下面，不能讓操作列蓋住
  bedside(x, z) { const near = max(0, 1 - hypot(x, z) / 19); return near * near * (3 - 2 * near) * min(1, max(0, (z + 2) / 8)) * this.calm * (1 - this.star); }
  settle(dt, sim, x, z) { const busy = sim.foes.some(f => !f.gone && hypot(f.x - x, f.z - z) < NEAR); this.calm = min(1, max(0, this.calm + (busy ? -1.3 : .5) * dt)); }
  // 鏡頭該看哪裡：平常跟著自己；站在女神南邊時往上抬一點，才看得到她的臉
  framing(x, z) {
    return [min(LIMIT, max(-LIMIT, x)), min(SOUTH, max(-LIMIT, z - .1 - min(4.2, 8.5 * this.bedside(x, z))))];
  }
  // 怪從下面來的時候，鏡頭往下讓一點，不然牠們會先被操作列擋住。上下都有就少讓一些
  below(sim, x, z) {
    let low = 0, high = 0;
    for (const f of sim.foes) { const dz = f.z - z; if (f.gone || Math.abs(f.x - x) > 13 || Math.abs(dz) > 16) continue; const k = min(1, max(0, (Math.abs(dz) - 2.5) / 5)); if (dz > 0) low += k; else high += k; }
    return low ? DUCK * min(1, low / 2.5) * low / (low + high * .6) : 0;
  }
  // 頭目在附近時，鏡頭慢慢往牠那邊讓、再拉遠一點，牠的頭才不會被上面的血條擋住。牠倒下後還會多停一下，看得到牠摔倒
  lean(dt, sim, x, z) {
    let boss = null, low = SIGHT; for (const f of sim.foes) { const d = f.boss && !f.gone ? hypot(f.x - x, f.z - z) : SIGHT; if (d < low) { low = d; boss = f; } }
    if (boss) this.last = { type: boss.type, x: boss.x, z: boss.z, left: LINGER }; else if (this.last && (this.last.left -= dt) > 0) { boss = this.last; low = hypot(boss.x - x, boss.z - z); }
    const k = boss ? max(0, min(1, (SIGHT - low) / (SIGHT * .35))) : 0, ease = 1 - Math.exp(-dt * 2.4), look = boss && (boss.snooze || this.nap.slap) ? BOSS.nap : BOSS.up, head = boss ? look.roof - FOES[boss.type].tall * TALL : 0;
    this.side[0] += ((boss ? (boss.x - x) * look.side * k : 0) - this.side[0]) * ease; this.side[1] += ((boss ? max(-look.most, min(0, boss.z - z + head)) * k : 0) + this.below(sim, x, z) * (look === BOSS.nap ? 0 : 1 - k * .5) - this.side[1]) * ease;
    this.stage.extra += ((this.follow ? max(look.far * k, min(3.4, 7 * this.bedside(x, z))) - STAR.near * this.star : 0) - this.stage.extra) * (this.star > .1 ? 1 - Math.exp(-dt * 7) : ease);
  }
  trails(dt) {
    for (const a of this.actors.map.values()) {
      const t = a.trail;
      if (t) this.fx.by(a.u, () => { t.left -= dt; t.t += dt; while (t.t > t.every) { t.t -= t.every; t.run(this.kit, a); } if (t.left <= 0) a.trail = null; });
      if (a.mount) this.mount(a, dt);
    }
  }
  // 騎著馬的影子（赤兔、白馬）：馬在腳下、蓋住小腿，人抬高坐在背上（actors.js 的 perch）。朝哪邊衝就一直朝哪邊，人衝完轉身時馬不能跟著翻面
  mount(a, dt) {
    const m = a.mount; m.t += dt; const k = m.t / m.life; if (k >= 1) { a.mount = null; return; }
    const way = m.way ??= a.u.side, tilt = m.tilt ??= atan2(-a.u.fz * .5, Math.abs(a.u.fx)) * way, over = a === this.actors.mine(), p = this.kit.at(a.x + way * .3, a.z, 1.12 + a.lift + Math.abs(Math.sin(m.t * 22)) * .16, .3 + max(0, a.ahead));
    this.vfx.once({ look: m.look, x: p.x, y: p.y, z: p.z, rot: tilt, size: 5.6, wide: way, glow: .3, color: m.color, over, alpha: min(1, k * 12) * min(1, (1 - k) * 4) });
    this.vfx.once({ look: FX2.dot, x: p.x, y: p.y, z: p.z, size: 6, color: m.glow, alpha: .2 });
  }
  // 時間到、真的打下來的紅圈先記著（被打斷的不算）
  keep(sim) { const live = new Set(sim.tells); for (const t of this.told) if (!live.has(t) && t.until <= sim.tick) this.burnt.push({ t, age: 0 }); this.told = [...sim.tells]; }
  // 敵人大招落下前的紅圈。打中的那一刻整片亮一下再淡掉，才看得出剛剛打在哪裡
  // live：還在打的那一局；結束以後是空的，只剩下正在淡掉的
  warnings(live, alpha, dt, sim) {
    this.burnt = this.burnt.filter(b => (b.age += dt) < BURN); for (const { t, age, k = HIT + age / BURN } of this.burnt) this.zone(t, sim, k, (1 - age / BURN) ** (k > 1 ? .8 : 1.5) * .95);
    if (!live) return;
    for (const t of sim.tells) {
      const age = sim.tick + alpha - t.born, turn = atan2(t.dz, t.dx); this.zone(t, sim, min(1, age / max(1, t.until - t.born)), min(1, age / 4) * .95);
      for (const [far, side] of LOOK[t.shape] ?? LOOK.disc) { const l = t.shape === 'lane', a = turn + (l ? 0 : side * (t.shape === 'cone' ? t.wide : 1)), r = far * t.r, h = l ? side * t.half : 0; this.cast.screens.bare(t.x + Math.cos(a) * r - Math.sin(a) * h, t.z + Math.sin(a) * r + Math.cos(a) * h); }
    }
  }
  // 一塊危險的地方。k：倒數走到哪裡
  zone(t, sim, k, show) {
    const turn = atan2(t.dz, t.dx), y = footing(t.x, t.z) + .02, motif = MOTIF[sim.byId[t.src]?.type] ?? 0, put = (kind, x, z, w, h, turn) => this.marks.put(kind, x, y, z, w, h, turn, DANGER, show, k, true, motif);
    if (t.shape === 'lane') put(MARK.lane, t.x + t.dx * t.r / 2, t.z + t.dz * t.r / 2, t.r / 2, t.half, turn); else if (t.shape === 'cone') put(MARK.cone, t.x, t.z, t.r, t.r * t.wide, turn); else if (t.shape === 'donut') put(MARK.donut, t.x, t.z, t.r, t.inner, 0); else put(MARK.disc, t.x, t.z, t.r, t.r, 0);
  }
  // 正在傳送的人：腳下一圈光慢慢填滿
  homing(sim, alpha) {
    for (const u of sim.heroes) {
      const r = u.recall, a = r && this.actors.map.get(u.id); if (!a || u.gone) continue;
      const k = min(1, (sim.tick + alpha - r.since) / (r.until - r.since)), y = footing(a.x, a.z) + .02; this.marks.put(MARK.disc, a.x, y, a.z, HOMING, HOMING, 0, HOME_TINT, .85, k); COMMON.homing(this.kit, a, k);
    }
  }
  pointers(dt) {
    this.clicks = this.clicks.filter(c => (c.t += dt / .42) < 1);
    for (const c of this.clicks) this.marks.put(MARK.click, c.x, footing(c.x, c.z) + .03, c.z, .85, .85, 0, c.kind === 'attack' ? [1, .09, .03] : [.62, 1, .5], 1, c.t);
  }
}
export { DT, FOES };
