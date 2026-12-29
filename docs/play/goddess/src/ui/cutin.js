// 轉職時從左邊切進來的大圖：斜的色塊、新衣服的半身像、新的名號。只給自己看，不蓋到畫面中間的人。
import { HEROES } from '../sim/heroes.js';
import { css, el, flag, replay, text } from './dom.js';
import { bustURL } from './icons.js';

const WAIT = 1500, TIME = 2100; // 等場上換完衣服、先看清楚半秒，才切進來
export class CutIn {
  constructor() {
    this.bust = el('img', { alt: '' }); this.who = el('b'); this.title = el('h2');
    this.root = el('div.cutin.off', { role: 'status' }, el('div.band'), el('div.pane', {}, this.bust), el('div.words', {}, this.who, this.title, el('p', {}, '轉職了，每一招都變強')));
  }
  show(type) {
    const h = HEROES[type]; this.bust.src = bustURL(type, true); css(this.root, '--tone', h.color); text(this.who, h.name); text(this.title, h.job); flag(this.title, 'long', h.job.length > 4);
    this.clear(); this.timer = setTimeout(() => { flag(this.root, 'off', false); replay(this.root, 'in'); this.timer = setTimeout(() => flag(this.root, 'off', true), TIME); }, WAIT);
  }
  clear() { clearTimeout(this.timer); flag(this.root, 'off', true); }
}
