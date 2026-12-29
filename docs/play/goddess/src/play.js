// 一局遊戲的畫面這一側：把規則、鏡頭、介面、聲音串起來。
import { nightOf } from './sim/waves.js';
import { nextBuy } from './sim/advice.js';
import { atHome } from './sim/commands.js';
import { stats } from './sim/stats.js';
import { STYLE, STYLES } from './sim/styles.js';
import { BOOKS } from './sim/books.js';
import { Session } from './net/session.js';
import { MARK } from './view/marks.js';
import { drawAim, drawReach } from './view/aim.js';
import { footing } from './view/land.js';
import { PAUSE } from './view/snooze.js';
import { Input } from './input.js';
import { el, flag, num } from './ui/dom.js';
import { facePic } from './ui/icons.js';
import { STAT, amount } from './ui/words.js';
import { TopBar } from './ui/topbar.js';
import { Team } from './ui/team.js';
import { Target } from './ui/target.js';
import { Recap } from './ui/recap.js';
import { Kit } from './ui/kit.js';
import { Guide, whyNot } from './ui/guide.js';
import { Notice } from './ui/notice.js';
import { MiniMap } from './ui/minimap.js';
import { Shop } from './ui/shop.js';
import { Scores } from './ui/scores.js';
import { GameMenu } from './ui/menu.js';
import { shut } from './ui/tips.js';
import { drawEdges } from './ui/edges.js';
import { bossHead } from './ui/portraits.js';

// ENDING：結局演多久才換結算頁（贏的時候剛好接在音樂最高的那一拍）；AWAKE：第幾秒換下一句
const HUD = 1 / 20, MAP = 1 / 15, FRAMES = .4, LEAN = Math.tan(9 * Math.PI / 180), ENDING = { win: 7, lose: 6.4 }, AWAKE = 3.5, REST = [-7.6, 2.4], REST_FAR = 27, PING_WORD = { go: '叫大家過來', help: '需要幫忙', danger: '說這裡危險' }, PING_TINT = { go: [.3, .8, 1], help: [1, .7, .1], danger: [1, .1, .04] };
const OPEN = { hold: 1.35, glide: 1.35, rest: .3, hud: 1.9, near: 19, x: -.5, z: -.3 }, INTRO = OPEN.hold + OPEN.glide + OPEN.rest; // 開場：先停在女神身上幾秒、花幾秒滑到自己身上、面板第幾秒滑進來；停的時候多近、看哪裡
const { hypot, max, min } = Math, glide = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
export class Play {
  constructor(app) {
    this.app = app; this.show = app.show; this.show.wading.heard = (x, z, r) => app.audio.battle?.wade(x, z, r); this.input = new Input(this); this.menu = new GameMenu(this); this.top = new TopBar(type => bossHead(app.show.cast.troupes[type], type)); this.team = new Team(this); this.target = new Target(this); this.recap = new Recap(this); this.kit = new Kit(this); this.notice = new Notice(this); this.map = new MiniMap(this); this.shop = new Shop(this); this.scores = new Scores(); this.guide = new Guide();
    this.lines = el('ul'); this.box = el('input', { maxLength: 60, placeholder: '打字，按 Enter 送出', 'aria-label': '聊天' }); this.form = el('form.field.off', { onsubmit: e => { e.preventDefault(); this.speak(); } }, this.box); this.box.addEventListener('blur', () => flag(this.form, 'off', true));
    this.top.root.append(this.notice.hint); this.root = el('div.screen.hud.off', {}, el('i.alarm', { 'aria-hidden': 'true' }), this.top.root, this.target.root, this.recap.root, this.team.root, this.kit.root, this.map.root, this.shop.root, this.scores.root, ...this.notice.nodes, el('div.chat', {}, this.lines, this.form));
  }
  get world() { return this.session?.world; }
  get me() { return this.session?.me; }
  sound(name) { this.app.sound(name); }
  order(c) { if (this.world && !this.world.over && !this.link.paused) this.session.order(c); }

  begin(info, link) {
    this.link = link; this.session = new Session(info, link); const { world, me } = this;
    this.show.reset(info.seat); this.show.overlay.hidden = false; this.show.actors.quiet = false; this.team.build(world, info.seat); this.kit.build(me); this.shop.build(me); this.notice.clear(); this.recap.reset(); this.lines.replaceChildren(); this.guide.reset();
    Object.assign(this, { clock: 0, mapClock: 0, peek: null, watching: null, intro: info.log ? 0 : INTRO, ending: 0, alarmAt: -9, pings: [], fast: !!info.log, night: 0, done: false }); this.beganAt = this.time ?? 0; this.input.on = true; this.show.snap(world); this.show.extra = () => this.extra();
    this.far = 29; this.show.stage.dist = this.show.stage.distGoal = this.intro ? OPEN.near : this.far; this.show.stage.look(OPEN.x, OPEN.z, true); flag(this.root, 'off', false); flag(this.root, 'shut', this.intro > 0);
    if (!info.log) this.notice.shout('守住女神', '別讓她被吵醒，撐到天亮', { time: 1400, tone: 'good', end: true });
  }
  // 結算頁後面：留在床邊那個場景，不跳回開頭畫面
  rest() { this.input.on = false; flag(this.root, 'off', true); }
  linger(dt) { const w = this.world; if (!w) return; this.time += dt; this.mood(dt, w); const { stage } = this.show; stage.look(...REST); stage.distGoal = REST_FAR; this.show.frame(dt, 1, w, this.night); }
  end() { Object.assign(this.show.props.shelf, { call: false, hover: false }); this.session = null; this.input.on = false; this.show.extra = null; this.menu.close(); this.shop.show(false); this.scores.show(false); shut(); flag(this.root, 'off', true); const f = this.show.stage.post.final; f.uGray.value = f.uHurt.value = 0; }

  // ── 規則算完一拍 ──
  tick(w, fast) {
    if (fast) { this.fast = true; return; }
    if (this.fast) { this.fast = false; this.show.snap(w); }
    this.show.on(w);
    for (const e of w.events) { this.notice.on(e, w, this.me); this.app.audio.on(e, w, this.me, this.show); this[`on_${e.t}`]?.(e, w); }
    if (w.goddess.hitAt === w.tick && this.time - this.alarmAt > 16) { this.alarmAt = this.time; if (hypot(this.me.x, this.me.z) > 18) { this.notice.line(null, '女神旁邊有敵人', 'bad'); this.sound('alarm'); } }
  }
  on_hit(e, w) { if (e.b === this.me.id) this.recap.note(e, w); }
  on_die(e, w) { if (e.u === this.me.id) this.recap.fell(w, e.by); }
  on_wave(e) { for (const s of e.lanes) this.map.warn(s); }
  on_boss(e) { this.map.warn(e.season); }
  on_book(e, w) { if (w.byId[e.u] !== this.me) return; const [[key, n]] = Object.entries(BOOKS[e.id].stats); this.show.overlay.number(this.show.actors.get(this.me), `${STAT[key]} +${amount(key, n)}`, 'gain'); }
  on_style(e, w) { if (w.byId[e.u] !== this.me) return; this.kit.ways.show(false); this.shop.build(this.me); this.show.overlay.number(this.show.actors.get(this.me), STYLE[e.id].name, 'gain'); } // 推薦的裝備也跟著換
  on_snooze(e, w) { if (!e.on && !e.late) this.top.pressed(w.tick); }
  on_recall(e, w) { if (!e.on && w.byId[e.u] === this.me && !this.me.gone) this.deny('b', '中斷了，再按一次 B'); }
  on_ping(e, w) { const u = w.byId[e.u]; this.map.ping(e.x, e.z, e.type, u.id); this.pings.push({ ...e, t: 0, name: u.name }); this.notice.line(facePic(u.type, u.job), `${u === this.me ? '你' : u.name}${PING_WORD[e.type]}`); this.sound('ping'); }

  // ── 每一格 ──
  frame(dt) {
    const { session, show, world: w } = this; this.time = (this.time ?? 0) + dt;
    session.advance(dt, (world, fast) => this.tick(world, fast));
    if (w.over && !this.ending) this.finish(w);
    this.camera(dt); this.mood(dt, w); show.actors.me = this.me; show.frame(dt, session.alpha, w, this.night); this.input.frame();
    drawEdges(this, dt); this.clock -= dt; this.mapClock -= dt; this.frames = (this.frames ?? 0) - dt;
    if (this.frames <= 0) { this.frames = FRAMES; this.show.overlay.holes = this.covered(); }
    if (this.clock <= 0) { this.clock = HUD; this.paint(w); }
    if (this.mapClock <= 0) { this.map.draw(w, MAP); this.mapClock = MAP; }
    if (this.ending) { this.ending += dt; if (!this.told && this.ending > this.lead) this.tell(w.over.win); if (this.ending > (w.over.win ? ENDING.win : ENDING.lose) + this.lead && !this.done) { this.done = true; this.app.finish(w, this.me); } }
  }
  mood(dt, w) {
    const goal = w.over?.win ? 1 : min(.93, nightOf(w) * .93), jump = goal - this.night; this.night += jump * (!w.over && Math.abs(jump) > .15 ? 1 : 1 - Math.exp(-dt * .9)); // 下一波提早來時，天色慢慢跟上
    const f = this.show.stage.post.final, me = this.me, k = me.hp / stats(me).hp, ease = 1 - Math.exp(-dt * 5); f.uGray.value += ((me.gone && !w.over ? .72 : 0) - f.uGray.value) * ease; f.uHurt.value += ((!me.gone && k < .3 ? (.3 - k) * 1.9 : 0) - f.uHurt.value) * ease;
  }
  camera(dt) {
    const { show, me, session } = this, stage = show.stage; // 跟著補順過的位置走，鏡頭才不會一頓一頓
    if (this.intro > 0) { this.opening(dt, show.framing(mix(me.px, me.x, session.alpha), mix(me.pz, me.z, session.alpha))); return; }
    if (this.ending) { show.follow = false; show.finale.camera(stage); return; }
    const mate = this.watching && this.world.byId[this.watching], at = mate ? [mate.x, mate.z] : this.peek; show.follow = !at; show.aside = this.shop.edge / 2; if (at) stage.look(at[0], at[1] - .6);
  }
  // 開場：先看清楚要守誰，再拉遠、滑到自己身上
  opening(dt, [x, z]) {
    const { show } = this, { stage } = show, t = INTRO - (this.intro -= dt), k = glide(min(1, max(0, (t - OPEN.hold) / OPEN.glide)));
    stage.look(mix(OPEN.x, x, k), mix(OPEN.z, z, k), true); stage.distGoal = mix(OPEN.near, this.far, k); if (t >= OPEN.hud) flag(this.root, 'shut', false); show.follow = this.intro <= 0;
  }
  extra() {
    const { me, input } = this; if (input.aiming && !me.gone) { const [x, z] = input.spot(); drawAim(this.show, me, input.aiming, x, z); }
    else if (input.reach && input.free && !me.gone) drawReach(this.show, me, stats(me).range + me.r * .5);
    for (const p of this.pings) this.show.marks.put(MARK.click, p.x, footing(p.x, p.z) + .04, p.z, 2.6, 2.6, 0, PING_TINT[p.type], 1, p.t % 1);
  }
  finish(w) { this.ending = .001; this.lead = this.show.nap.slap ? PAUSE : 0; this.told = false; this.show.end(w); this.show.overlay.hidden = true; this.input.on = false; this.input.aiming = null; this.menu.close(); this.shop.show(false); this.scores.show(false); flag(this.root, 'shut', true); this.link.over(); this.notice.fade(); }
  tell(win) {
    this.told = true; this.app.audio.ending(win); const say = (what, sub, time) => this.notice.shout(what, sub, { time: time * 1000, tone: win ? 'good' : 'bad', end: true });
    if (!win) { say('女神被吵醒了', '', ENDING.lose - .45); return; } say('天亮了', '', AWAKE); say('她睡得很好', '大家守了一整晚', ENDING.win - AWAKE - .9);
  }

  // 介面的底板蓋住畫面哪些地方
  covered() {
    if (this.root.classList.contains('shut')) return [];
    return [...this.root.querySelectorAll('.top .count, .top .sleep, .top .boss, .top .hint:not(.off), .target, .team li, .kit .core, .kit .way, .kit .me, .kit .vals, .bag .items, .bag .purse, .map, .shop:not(.off)')].map(n => { const r = n.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, lean: n === this.map.root || n === this.shop.root ? 0 : LEAN }; }).filter(r => r.w);
  }
  // 書架一亮一亮叫人：站在女神身邊，而且買得起推薦的書
  beckon(w) { const it = !w.over && atHome(this.me) && nextBuy(w, this.me); this.show.props.shelf.call = !!it?.book && it.cost <= this.me.gold; }
  paint(w) { this.beckon(w); if (!w.over) this.top.update(w, this.me); this.team.update(w); this.target.update(w, HUD); this.recap.update(this.me, w.over); this.kit.update(w, this.me); this.shop.update(w, this.me); this.remind(w); }
  remind(w) { const quiet = w.over || this.input.aiming || this.menu.open || this.time - this.beganAt < 3.4; this.notice.remind(quiet ? null : this.guide.next(w, this.me, this.time)); }

  // ── 玩家做的事 ──
  // 現在不能按：說原因，回傳 true
  refuse(key) { const why = whyNot(this.world, this.me, key); if (why) this.deny(key, why); return !!why; }
  deny(key, why) { this.sound('no'); this.kit.deny(key, why); }
  drink() { if (!this.refuse('d')) this.order({ k: 'drink' }); }
  goHome() { if (!this.refuse('b')) this.order({ k: 'recall' }); }
  // 換流派：i 是第幾條
  way(i) { const { id } = STYLES[this.me.type][i]; if (id === this.me.style || this.refuse('s')) return; this.order({ k: 'style', id }); this.sound('pick'); }
  changeJob() { if (!this.refuse('t')) this.order({ k: 'job' }); }
  rank(key) { this.sound('rank'); this.order({ k: 'rank', key }); }
  // 推薦的下一件：錢不夠、太遠都只在旁邊寫原因，不要跳出商店擋住畫面
  buyNext() {
    const { me } = this, it = nextBuy(this.world, me); if (!it) return;
    if (it.cost > me.gold) { this.deny('f', `還差 ${num(it.cost - me.gold)}`); return; }
    if (!it.gift && !atHome(me)) { this.deny('f', '回女神身邊才能買'); return; }
    this.order(it.gift ? { k: 'gift', id: it.gift } : it.book ? { k: 'book', id: it.book } : { k: 'buy', id: it.id }); this.sound('buy');
  }
  toggleShop(on = !this.shop.open) { if (on === this.shop.open) return; this.sound(on ? 'open' : 'close'); this.shop.show(on); }
  browse() { if (this.shop.open) this.shop.turn('book'); else { this.sound('open'); this.shop.show(true, 'book'); } } // 點了床邊的書架
  ping(type, x, z) { this.order({ k: 'ping', type, x, z }); }
  peekAt(id) { this.watching = id; }
  talk() { flag(this.form, 'off', false); this.box.value = ''; this.box.focus(); }
  speak() { const text = this.box.value.trim(); if (text) this.link.say(text); this.box.blur(); this.app.canvas.focus(); }
  heard({ name, text }) { const li = el('li', {}, el('b', {}, name), text); this.lines.append(li); while (this.lines.children.length > 6) this.lines.firstChild.remove(); setTimeout(() => li.remove(), 9000); }
}
