// 商店的框：三頁（裝備、書、幫女神），加上身上的錢和藥水。每一頁自己畫自己的。背包就是下面操作列那六格。
import { POTION, POTIONS } from '../sim/items.js';
import { atHome } from '../sim/commands.js';
import { nextBuy } from '../sim/advice.js';
import { el, flag, num, text } from './dom.js';
import { badgePic } from './icons.js';
import { tip } from './tips.js';
import { potionTip } from './words.js';
import { Goods } from './shop-goods.js';
import { Books } from './shop-books.js';
import { Gifts } from './shop-gifts.js';

const TABS = [['item', '裝備'], ['book', '書'], ['gift', '幫女神']];
export class Shop {
  constructor(play) { this.play = play; this.tab = 'item'; this.edge = 0; this.root = el('section.shop.off', { 'aria-label': '商店' }); }
  build(u) {
    const { play } = this; this.pages = { item: new Goods(this, u), book: new Books(this, u), gift: new Gifts(this) };
    this.tabs = TABS.map(([id, name]) => el('button', { type: 'button', onclick: () => { play.sound('tick'); this.turn(id); } }, name));
    this.far = el('p.far', {}, '太遠了，按 B 回女神身邊才能買'); this.gold = el('b.n'); this.held = el('span'); this.price = el('b.n');
    this.potion = tip(el('button.btn.small.brew', { type: 'button', 'aria-label': '買一瓶藥水', onclick: () => { play.sound('buy'); play.order({ k: 'brew' }); } }, badgePic('potion'), this.held, this.price), potionTip);
    this.root.replaceChildren(el('div.sheet'),
      el('header', {}, el('div.pick', {}, ...this.tabs), this.far, this.potion, el('div.cash', {}, badgePic('coin'), this.gold), el('button.btn.small', { type: 'button', onclick: () => play.toggleShop(false) }, '關掉')),
      el('div.body', {}, ...Object.values(this.pages).map(p => p.root)));
    this.turn('item');
  }
  turn(tab) { this.tab = tab; this.refresh(); }
  refresh() { if (this.play.world && this.open) this.update(this.play.world, this.play.me, true); }
  // 點下面背包裡的東西：翻到裝備那頁看它，可以賣掉
  own(i) { const it = this.play.me.items[i]; if (!this.open) this.play.toggleShop(true); if (it) { this.tab = 'item'; this.pages.item.choose(it.id, i); } }

  // tab：指定翻到哪一頁；沒指定就翻到推薦的那一頁
  show(on, tab) {
    if (this.pages) Object.assign(this.pages.item, { asked: null, selling: null }); flag(this.root, 'off', !on); if (this.play.root) flag(this.play.root, 'shopping', on); this.edge = 0; this.mark(null); if (!on) return;
    const want = nextBuy(this.play.world, this.play.me); this.tab = tab ?? (want?.gift ? 'gift' : want?.book ? 'book' : 'item'); if (want?.id) this.pages.item.pick = want.id; this.refresh();
  }
  get open() { return !this.root.classList.contains('off'); }
  // 正在看要不要賣的是背包哪一格
  mark(i) { this.play.kit?.items?.forEach((n, at) => flag(n, 'on', at === i)); }
  // edge：面板右邊到畫面的哪裡。鏡頭和邊緣的牌子要讓開
  update(w, u, force = false) {
    if (!this.open) return; const near = atHome(u), { item } = this.pages, full = u.potions >= POTIONS; this.edge = this.root.offsetLeft + this.root.offsetWidth;
    text(this.gold, num(u.gold)); flag(this.far, 'off', near || this.tab === 'gift'); this.tabs.forEach((b, i) => flag(b, 'on', this.tab === TABS[i][0]));
    for (const [id, page] of Object.entries(this.pages)) { flag(page.root, 'off', id !== this.tab); if (id === this.tab) page.update(w, u, near, force); }
    item.arrive(u, this.play.kit.items); this.mark(this.tab === 'item' && u.items[item.selling] ? item.selling : null);
    text(this.held, `${u.potions}／${POTIONS}`); text(this.price, full ? '滿了' : POTION); this.potion.disabled = !near || full || u.gold < POTION;
  }
}
