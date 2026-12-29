// 裝備那一頁：左邊挑、右邊看。右邊寫清楚加哪些能力、自己發動的效果多痛、每一招會從多少變多少。
// 滑過去右邊就先換成那一件，移開又回到選好的；點一下才算選好，「買」那顆按鈕只給選好的。點兩下或按右鍵直接買。
import { ITEMS, ITEM_IDS, KINDS, SELL, bagAfter, quote } from '../sim/items.js';
import { buildOf } from '../sim/advice.js';
import { atHome } from '../sim/commands.js';
import { statsIf } from '../sim/stats.js';
import { el, flag, num, replay, text } from './dom.js';
import { itemPic } from './icons.js';
import { tip } from './tips.js';
import { effectSums, itemTip, kindTag, prose, statRows } from './words.js';
import { adds, eats, gains } from './gains.js';

const TIERS = [[1, '材料'], [2, '裝備'], [3, '傳說']], BEST = 7, STAMP = 1300, REST = 90; // STAMP：「買到了」留幾毫秒（跟 panel.css 的 got-stamp 一樣）；REST：滑鼠移開幾毫秒才換回選好的那件，滑到隔壁時才不會閃
const count = (u, id) => u.items.filter(i => i?.id === id).length;
export class Goods {
  constructor(shop, u) {
    this.shop = shop; this.play = shop.play; this.pick = buildOf(u)[0]; this.kind = null; this.selling = null; this.cells = []; this.look = null; // look：滑鼠正停在哪一件上
    this.kinds = Object.entries({ all: '全部', ...KINDS }).map(([id, name]) => el(`button.is-${id}`, { type: 'button', onclick: () => { this.play.sound('tick'); this.kind = id === 'all' ? null : id; shop.refresh(); } }, name));
    this.detail = el('aside');
    this.root = el('div.goods-page', {}, el('div.shelves', {}, ...this.shelves(u)), this.detail);
  }
  shelves(u) {
    const shelf = (name, more, cls, ids) => el('div.shelf', {}, el('h3', {}, name, more), el(`div.row${cls}`, {}, ...ids.map(id => this.cell(id))));
    return [shelf('推薦給你', null, '.best', buildOf(u).slice(0, BEST)), ...TIERS.map(([tier, name], i) => shelf(name, i ? null : el('div.kinds', {}, ...this.kinds), '', ITEM_IDS.filter(id => ITEMS[id].tier === tier)))];
  }
  cell(id) {
    const price = el('b.n'), node = el(`button.goods.is-${ITEMS[id].kind}`, { type: 'button', 'aria-label': ITEMS[id].name, onclick: () => this.choose(id), ondblclick: () => this.buy(id), oncontextmenu: () => this.buy(id), onpointerenter: () => this.glance(id), onpointerleave: () => this.glance(null), onfocus: () => this.glance(id), onblur: () => this.glance(null) }, el('span.cut', {}, itemPic(id)), price);
    this.cells.push({ id, node, price }); return node;
  }
  glance(id) { clearTimeout(this.rest); if (id) { this.look = id; this.shop.refresh(); } else this.rest = setTimeout(() => { this.look = null; this.shop.refresh(); }, REST); }
  // 右邊那幾個小材料：滑過去看一眼。數字跟右邊一樣，都照買了以後算
  brief(id) { const u = this.play.me, q = quote(u, id), then = q.room ? { items: bagAfter(u, q, id) } : {}; return [...itemTip(id, { price: q.cost, s: statsIf(u, then) }), ...(q.room ? adds(u, then) : [])]; }
  choose(id, sell = null) { this.pick = id; this.selling = sell; this.play.sound('tick'); this.shop.refresh(); }
  buy(id) { const u = this.play.me, q = quote(u, id); if (!atHome(u) || !q.room || u.gold < q.cost) { this.play.sound('no'); return; } this.asked = { id, n: count(u, id) }; this.play.order({ k: 'buy', id }); }
  sell(i) { this.play.sound('sell'); this.play.order({ k: 'sell', i }); this.selling = null; }
  // 買到了：背包那一格跳一下，說明旁邊蓋一個章
  arrive(u, mine) { const { asked } = this; if (!asked || count(u, asked.id) <= asked.n) return; this.asked = null; this.got = { id: asked.id, at: performance.now() }; replay(mine[u.items.findLastIndex(i => i?.id === asked.id)], 'in'); this.key = null; }

  update(w, u, near, force) {
    const have = u.items.map(i => i?.id).filter(Boolean);
    for (const c of this.cells) { const q = quote(u, c.id); text(c.price, q.cost); flag(c.node, 'poor', u.gold < q.cost || !q.room); flag(c.node, 'have', have.includes(c.id)); flag(c.node, 'on', c.id === this.pick); flag(c.node, 'other', this.kind && ITEMS[c.id].kind !== this.kind); }
    this.kinds.forEach(b => flag(b, 'on', b.classList.contains(`is-${this.kind ?? 'all'}`)));
    const id = this.look ?? this.pick, key = `${id}|${this.pick}|${this.selling}|${have}|${near}|${u.gold >= quote(u, id).cost}|${u.level}|${Object.values(u.ranks)}|${Object.values(u.books)}`; if (force || key !== this.key) { this.key = key; this.paint(u, near, id); }
  }
  paint(u, near, id) {
    const it = ITEMS[id], q = quote(u, id), sell = id === this.pick && this.selling !== null && u.items[this.selling]?.id === id, fresh = this.got?.id === id && performance.now() - this.got.at < STAMP;
    this.detail.replaceChildren(
      el('div.head', {}, el('span.cut.pic-box', {}, itemPic(id)), el('div', {}, el('h3', {}, it.name), el('p', {}, kindTag(it.kind), TIERS[it.tier - 1][1]), this.recipe(u, q, it))),
      it.tier > 1 ? prose(it.text, '.say') : '', el('ul.nums.stats', {}, ...statRows(it.stats)), it.shows ? el('ul.nums', {}, ...effectSums(it, statsIf(u, sell ? {} : { items: bagAfter(u, q, id) }))) : '',
      sell ? '' : this.better(u, q, id) ?? '', this.act(u, near, id, q, sell), fresh ? el('b.got', {}, '買到了') : '');
  }
  // 用哪些材料做的，身上有的打亮
  recipe(u, q, it) {
    if (!it.from) return ''; const used = q.used.map(i => u.items[i].id);
    return el('div.parts', {}, ...it.from.map(p => { const k = used.indexOf(p); if (k >= 0) used.splice(k, 1); return tip(el('button.goods' + (k >= 0 ? '.have' : ''), { type: 'button', 'aria-label': ITEMS[p].name, onclick: () => this.choose(p) }, el('span.cut', {}, itemPic(p))), () => this.brief(p)); }));
  }
  better(u, q, id) {
    const it = ITEMS[id], list = q.room && gains(u, { items: bagAfter(u, q, id) });
    if (list) return el('section', {}, el('h4', {}, '買了之後'), list);
    const lost = ['ad', 'ap'].find(k => it.stats[k] && it.kind === k && !eats(u, k)); return lost ? el('p.dim', {}, `你的招式不吃${KINDS[lost]}`) : null;
  }
  act(u, near, id, q, sell) {
    if (sell) return el('button.btn', { type: 'button', disabled: !near, onclick: () => this.sell(this.selling) }, `賣掉　＋${Math.round(ITEMS[id].cost * SELL)}`);
    const stop = !near ? '太遠了' : !q.room ? '格子滿了' : u.gold < q.cost ? `還差 ${num(q.cost - u.gold)}` : null;
    if (id !== this.pick) return el('p.quick', {}, stop ?? `按右鍵直接買　${num(q.cost)}`);
    return el('button.btn.main', { type: 'button', disabled: !!stop, onclick: () => this.buy(id) }, stop ?? `買　${num(q.cost)}`);
  }
}
