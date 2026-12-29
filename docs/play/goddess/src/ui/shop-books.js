// 書那一頁：女神床邊的書櫃。讀了一直有效，只加在自己身上。
import { BOOKS, BOOK_IDS, bookCost, readUp } from '../sim/books.js';
import { readsOf } from '../sim/advice.js';
import { STAT, reading } from './words.js';
import { statsIf } from '../sim/stats.js';
import { el, flag, num, replay, text } from './dom.js';
import { bookPic, glyph } from './icons.js';
import { adds, eats } from './gains.js';

const after = (u, id) => ({ books: { ...u.books, [id]: u.books[id] + 1 } });
export class Books {
  constructor(shop, u) {
    const { play } = shop; this.root = el('ul.books', {}, ...BOOK_IDS.map(id => this.card(play, u, id)));
  }
  card(play, u, id) {
    const c = { id, n: el('b.n'), from: el('div.from'), verb: el('span'), price: el('b.n'), node: null }; c.button = el('button.btn.small', { type: 'button', onclick: () => { play.sound('buy'); play.order({ k: 'book', id }); } }, c.verb, c.price);
    c.node = el('li' + (readsOf(u).includes(id) ? '.best' : ''), {}, el('span.pic-box', {}, bookPic(id)), el('h3', {}, BOOKS[id].name), el('p.count', {}, readsOf(u).includes(id) ? el('small', {}, '推薦') : null, c.n), c.from, c.button); (this.cards ??= []).push(c); return c.node;
  }
  update(w, u, near, force) {
    for (const c of this.cards) {
      const cost = bookCost(u, c.id), n = u.books[c.id]; text(c.price, cost === null ? '' : num(cost)); text(c.verb, cost !== null ? '讀　' : readUp(u, c.id) ? '讀完了' : '已經到頂'); c.button.disabled = !near || cost === null || u.gold < cost; text(c.n, n ? `讀過 ${n}／${BOOKS[c.id].most}` : ''); flag(c.node, 'read', n); flag(c.node, 'done', cost === null);
      if (c.was !== undefined && n > c.was) replay(c.node, 'in'); c.was = n;
    }
    const key = `${u.level}|${Object.values(u.books)}|${u.items.map(i => i?.id)}|${Object.values(u.ranks)}|${u.job}`; if (!force && key === this.key) return; this.key = key;
    for (const c of this.cards) c.from.replaceChildren(...this.gives(u, c.id));
  }
  // 再讀一次會變多少；不能再讀的就只寫現在多少
  gives(u, id) {
    const keys = Object.keys(BOOKS[id].stats), now = statsIf(u, {}), line = (k, says) => el('p', {}, glyph(k), STAT[k], el('b', {}, says)); if (bookCost(u, id) === null) return keys.map(k => line(k, reading(k, now[k])));
    const then = statsIf(u, after(u, id)), idle = keys.filter(k => (k === 'ad' || k === 'ap') && !eats(u, k));
    return [...keys.map(k => line(k, `${reading(k, now[k])} → ${reading(k, then[k])}`)), ...adds(u, after(u, id)).filter(Boolean), ...idle.map(k => el('p.dim', {}, `你的招式不吃${STAT[k]}`))];
  }
}
