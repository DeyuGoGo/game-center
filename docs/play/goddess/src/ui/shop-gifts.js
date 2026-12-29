// 幫女神那一頁：花錢讓她睡得更熟，全隊一起用。
import { GIFTS, giftCost } from '../sim/goddess.js';
import { el, flag, num, text } from './dom.js';
import { badgePic } from './icons.js';

export class Gifts {
  constructor({ play }) {
    this.gifts = Object.entries(GIFTS).map(([id, gift]) => {
      const g = { id, pips: gift.cost.map(() => el('i')), price: el('b.n') }; g.button = el('button.btn.small', { type: 'button', onclick: () => { play.sound('buy'); play.order({ k: 'gift', id }); } }, '送　', g.price);
      g.node = el('li.plate', {}, el('span.pic-box', {}, badgePic(id)), el('h3', {}, gift.name), el('p', {}, gift.text), el('span.pips', {}, ...g.pips), g.button); return g;
    });
    this.root = el('ul.gifts', {}, ...this.gifts.map(g => g.node));
  }
  update(w, u) { for (const g of this.gifts) { const cost = giftCost(w.goddess, g.id), n = w.goddess.gifts[g.id]; text(g.price, cost === null ? '滿了' : num(cost)); g.button.disabled = cost === null || u.gold < cost; g.pips.forEach((p, i) => flag(p, 'on', i < n)); } }
}
