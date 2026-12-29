// 下面那一整列：自己的頭像、血、流派、招式、藥水、回家、裝備、錢。
import { DT } from '../sim/math.js';
import { KEYS, cooldownOf, costOf } from '../sim/act.js';
import { POTION_CD, RANKS, atHome, canJob, canRank } from '../sim/commands.js';
import { ITEMS } from '../sim/items.js';
import { NEED, TOP_LEVEL } from '../sim/rewards.js';
import { shieldOf } from '../sim/combat.js';
import { STYLES, STYLE, meterOf } from '../sim/styles.js';
import { stats, statsIf } from '../sim/stats.js';
import { css, el, flag, num, replay, text } from './dom.js';
import { badgePic, bookPic, facePic, glyph, itemPic, skillPic, stylePic } from './icons.js';
import { bookTip, itemTip, potionTip, prose, skillTip, styleTip } from './words.js';
import { grownBy, mainPower } from './gains.js';
import { States } from './states.js';
import { Vals } from './vals.js';
import { Ways } from './ways.js';
import { tip } from './tips.js';
import { nextBuy } from '../sim/advice.js';
import { GIFTS } from '../sim/goddess.js';

const PASSIVE = { lubu: 'musou', renbaling: 'pelt', zhaoyun: 'gall' }; // 會疊層的被動，圖示上寫層數
export class Kit {
  constructor(play) { this.play = play; this.root = el('section.kit', { onclick: e => { if (e.detail) document.activeElement?.blur(); } }); this.vals = new Vals(play); this.states = new States(play); this.ways = new Ways(play); this.shown = {}; }
  build(u) {
    const { play } = this, tile = (key, pic, label, act) => { const t = { key, veil: el('u'), num: el('em.n'), label: el('b.n', {}, label), node: null }; t.node = el('button.tile', { type: 'button', 'aria-label': label, onclick: act }, el('span.cut', {}, pic, t.veil), t.num, t.label); return t; };
    this.way = tile('s', stylePic(u.style), '', () => { if (!this.ways.open && play.refuse('s')) return; play.sound('tick'); this.ways.show(!this.ways.open); }); this.way.node.classList.add('small', 'style'); this.way.node.append(el('span.meter', {}, this.meter = el('i'))); this.ways.build(u);
    this.passive = tile('p', skillPic(u.type, 'p'), '', () => {}); this.stack = el('i.stack.n'); this.passive.node.classList.add('small'); this.passive.node.append(this.stack);
    this.skills = KEYS.map(key => { const t = tile(key, skillPic(u.type, key, u.style), key.toUpperCase(), () => play.input.press(key)); t.pips = Array.from({ length: RANKS[key] }, () => el('i')); t.plus = el('button.plus', { type: 'button', 'aria-label': `學 ${key.toUpperCase()}`, onclick: e => { e.stopPropagation(); play.rank(key); } }, '+'); t.node.append(el('span.pips', {}, ...t.pips)); t.wrap = el('div.slot', {}, t.plus, t.node); return t; });
    this.potion = tile('d', badgePic('potion'), 'D', () => play.drink()); this.count = el('i.stack.n'); this.potion.node.append(this.count); this.recall = tile('b', badgePic('home'), 'B', () => play.goHome()); for (const t of [this.potion, this.recall]) t.node.classList.add('small');
    this.items = Array.from({ length: 6 }, (_, i) => el('button.item', { type: 'button', 'aria-label': '裝備', onclick: () => play.shop.own(i) }, el('span.cut')));
    tip(this.way.node, () => this.wayTip(play.me)); tip(this.passive.node, () => skillTip(play.me, 'p')); this.skills.forEach(t => tip(t.node, () => skillTip(play.me, t.key, play.me.ranks[t.key], stats(play.me), play.me.level)));
    tip(this.potion.node, potionTip); tip(this.recall.node, () => [el('h3', {}, '回女神身邊'), el('p', {}, '站著不動兩秒多就傳回去。在她旁邊會很快補滿。')]);
    this.items.forEach((n, i) => tip(n, () => { const it = play.me.items[i]; return it ? itemTip(it.id, { s: stats(play.me) }) : null; }));
    this.vals.build(); this.states.clear(); this.root.replaceChildren(this.states.root, this.vals.root, this.buildFace(), this.buildCore(), this.buildBag()); this.shown = {}; this.gear = null;
  }
  buildFace() {
    this.face = el('span.cut'); this.lv = el('b.lv.n'); this.xp = el('i'); this.wait = el('em.n'); this.job = el('button.btn.main.job.off', { type: 'button', onclick: () => this.play.changeJob() }, '轉職　T');
    return this.me = el('div.me', {}, this.job, this.face, this.wait, el('div.xp', {}, this.xp), this.lv);
  }
  buildCore() {
    this.hp = el('i.fill'); this.guard = el('i.guard'); this.hpText = el('span'); this.extra = el('span.extra'); this.mp = el('i.fill.mp'); this.mpText = el('b.n'); this.home = el('div.homing.plate.off', {}, el('b', {}, '回女神身邊'), this.homeLeft = el('span.n'), el('div.track', {}, this.homeFill = el('i.fill')));
    return el('div.core.plate', {}, this.home, this.ways.root, el('div.skills', {}, this.way.node, this.passive.node, ...this.skills.map(t => t.wrap), this.potion.node, this.recall.node), el('div.track.hp', {}, this.hp, this.guard, el('b.n', {}, this.hpText, this.extra)), el('div.track.mp', {}, this.mp, this.mpText));
  }
  wayTip(u) { const list = STYLES[u.type], other = list.findIndex(s => s.id !== u.style); return [...styleTip(u.style, u.job, stats(u)), prose(`按 ${other + 1} 換成${list[other].name}，要在女神身邊`, '.dim')]; }
  // 流派：換了就把圖換掉；圖示下面那條是數到第幾下
  style(w, u) {
    if (this.shown.style !== u.style) {
      const was = this.shown.style, swap = (t, pic) => { t.node.firstChild.firstChild.replaceWith(pic); replay(t.node, 'pop'); }; this.shown.style = u.style; text(this.way.label, STYLES[u.type].findIndex(s => s.id === u.style) + 1);
      if (was) { swap(this.way, stylePic(u.style)); for (const t of this.skills) if (STYLE[was].skills?.[t.key] || STYLE[u.style].skills?.[t.key]) swap(t, skillPic(u.type, t.key, u.style)); }
    }
    const [at, parts, ready] = u.gone ? [0, 1, false] : meterOf(u, w) ?? [0, 0, false]; flag(this.meter.parentNode, 'off', !parts); css(this.meter.parentNode, '--n', parts); css(this.meter, 'transform', `scaleX(${Math.min(1, at).toFixed(3)})`); flag(this.way.node, 'ready', ready); this.ways.update(u);
  }
  // 推薦的下一件：是什麼、做什麼用的、怎麼買
  nextTip() {
    const w = this.want; if (!w) return null; if (w.gift) return [el('h3', {}, `送女神${GIFTS[w.gift].name}`, el('small.gold', {}, w.cost)), el('p', {}, GIFTS[w.gift].text), el('p.dim', {}, '按一下就送，或按 F')];
    const how = el('p.dim', {}, atHome(this.play.me) ? '按一下就買，或按 F' : '回女神身邊才能買'); if (w.book) return [...bookTip(w.book, w.cost), how];
    return [...itemTip(w.id, { price: w.cost, s: stats(this.play.me) }), w.id === w.goal ? null : el('p', {}, `用來做${ITEMS[w.goal].name}`), how];
  }
  buildBag() {
    this.gold = el('b.n'); this.next = el('button.next', { type: 'button', 'aria-label': '買下一件', onclick: () => this.play.buyNext() }); tip(this.next, () => this.nextTip());
    return el('div.bag', {}, el('div.items', {}, ...this.items), el('div.purse.plate', {}, el('button.gold', { type: 'button', 'aria-label': '商店', onclick: () => this.play.toggleShop() }, el('span', {}, badgePic('coin')), this.gold, el('small', {}, '商店 P')), this.next));
  }

  update(w, u) {
    const s = stats(u), guard = shieldOf(u), top = Math.max(s.hp, u.hp + guard), hp = Math.max(0, u.hp);
    if (this.shown.job !== u.job) { this.shown.job = u.job; this.face.replaceChildren(facePic(u.type, u.job)); }
    text(this.lv, u.level); css(this.xp, 'transform', `scaleX(${u.level >= TOP_LEVEL ? 1 : ((u.xp - NEED[u.level - 1]) / (NEED[u.level] - NEED[u.level - 1])).toFixed(2)})`);
    flag(this.root, 'dead', u.gone); text(this.wait, u.gone && u.revive > w.tick ? Math.ceil((u.revive - w.tick) * DT) : '');
    css(this.hp, 'transform', `scaleX(${(hp / top).toFixed(3)})`); css(this.guard, 'left', `${(hp / top * 100).toFixed(1)}%`); css(this.guard, 'width', `${(guard / top * 100).toFixed(1)}%`); text(this.hpText, `${num(hp)} / ${num(s.hp)}`); text(this.extra, guard >= 1 ? `護盾 ${num(guard)}` : ''); flag(this.root, 'weak', !u.gone && hp / s.hp < .3);
    css(this.mp, 'transform', `scaleX(${(u.mp / s.mp).toFixed(3)})`); text(this.mpText, `${num(u.mp)} / ${num(s.mp)}`);
    this.style(w, u); for (const t of this.skills) this.skill(t, w, u); this.vals.update(u); this.states.update(w, u); this.stronger(u);
    text(this.stack, u.buffs.find(b => b.id === PASSIVE[u.type])?.stacks ?? ''); text(this.count, u.potions);
    this.cool(this.potion, (u.drinkAt ?? 0) - w.tick, POTION_CD); flag(this.potion.node, 'empty', !u.potions); flag(this.recall.node, 'busy', !!u.recall);
    this.bag(u, w); flag(this.job, 'off', !canJob(w, u)); this.homing(w, u.recall);
  }
  // 正在傳送：還要多久
  homing(w, r) { flag(this.home, 'off', !r); if (!r) return; text(this.homeLeft, ((r.until - w.tick) * DT).toFixed(1)); css(this.homeFill, 'transform', `scaleX(${((w.tick - r.since) / (r.until - r.since)).toFixed(3)})`); }
  // 按了沒反應：圖示抖一下，旁邊寫原因
  deny(key, why) {
    const node = this.skills.find(t => t.key === key)?.node ?? { s: this.way.node, d: this.potion.node, b: this.recall.node, t: this.me, f: this.next }[key]; if (!node) return;
    replay(node, 'deny'); this.root.querySelector('.why')?.remove(); node.append(el('span.why', { role: 'status', onanimationend: e => { if (e.target === e.currentTarget) e.currentTarget.remove(); } }, why));
  }
  skill(t, w, u) {
    const rank = u.ranks[t.key], left = u.cd[t.key] - w.tick;
    flag(t.node, 'raw', !rank); flag(t.node, 'dry', rank && u.mp < costOf(u, t.key)); this.cool(t, rank ? left : 0, cooldownOf(u, t.key) || 1);
    t.pips.forEach((p, i) => flag(p, 'on', i < rank)); const can = canRank(u, t.key); flag(t.plus, 'on', can); flag(t.node, 'can', can);
  }
  // 買了裝備、讀了書、轉了職：每一招變強多少，跳在圖示上面
  stronger(u) {
    const gear = { items: u.items, books: u.books, job: u.job }, sign = `${u.items.map(i => i?.id)}|${Object.values(u.books)}|${u.job}`, was = this.gear; if (was?.sign === sign) return; this.gear = { ...gear, sign }; if (!was) return;
    const at = change => statsIf(u, { buffs: [], ...change }), a = at({ items: was.items, books: was.books, job: was.job }), b = at(gear);
    for (const t of this.skills) { const rank = u.ranks[t.key], more = rank ? Math.round(mainPower(u, t.key, rank, b)) - Math.round(mainPower(u, t.key, rank, a)) : 0; if (more > 0) this.bump(t.node, more, grownBy(u, t.key, a, b)); }
  }
  bump(node, more, stat) { node.querySelector('.more')?.remove(); node.append(el('span.more.n', { onanimationend: e => e.currentTarget.remove() }, glyph(stat), `+${more}`)); } // 前面的小圖示：靠物攻、魔攻還是生命變強的
  cool(t, ticks, full) {
    const left = Math.max(0, ticks) * DT; flag(t.node, 'wait', left > 0); css(t.veil, '--k', `${Math.round((1 - Math.min(1, left / full)) * 360)}deg`); text(t.num, left > 0 ? left < 1 ? Math.max(.1, left).toFixed(1) : Math.ceil(left) : '');
    if (t.was && !left) replay(t.node, 'pop'); t.was = left > 0;
  }
  bag(u, w) {
    const ids = u.items.map(i => i?.id ?? '').join(); if (this.shown.items !== ids) { this.shown.items = ids; this.items.forEach((n, i) => { const it = u.items[i]; n.firstChild.replaceChildren(...(it ? [itemPic(it.id)] : [])); flag(n, 'legend', it && ITEMS[it.id].tier === 3); }); }
    text(this.gold, num(u.gold)); this.want = nextBuy(w, u); const { gift, book } = this.want ?? {}, ok = this.want && u.gold >= this.want.cost && (gift || atHome(u)), id = this.want?.id ?? gift ?? book;
    if (this.shown.want !== id) { this.shown.want = id; this.price = el('b.n'); this.next.replaceChildren(...(id ? [el('span.cut', {}, gift ? badgePic(gift) : book ? bookPic(book) : itemPic(id)), this.price] : [])); }
    if (id) text(this.price, num(this.want.cost)); flag(this.next, 'ok', ok); flag(this.next, 'rich', id && u.gold >= this.want.cost); flag(this.next, 'off', !id);
  }
}
