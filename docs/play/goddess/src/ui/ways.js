// 流派卡：圖、名字、一句話。選角色時和遊戲裡用同一種卡。
import { atHome } from '../sim/commands.js';
import { STYLES } from '../sim/styles.js';
import { stats } from '../sim/stats.js';
import { el, flag } from './dom.js';
import { stylePic } from './icons.js';
import { tip } from './tips.js';
import { styleTip } from './words.js';

export const wayCard = (style, props, ...more) => el('button.way', { type: 'button', ...props }, el('span.cut', {}, stylePic(style.id)), el('b', {}, style.name), el('span', {}, style.line), ...more);

// 遊戲裡換流派：點操作列上的流派圖示打開，或直接按 1、2
export class Ways {
  constructor(play) { this.play = play; this.root = el('div.ways.off', { role: 'group', 'aria-label': '換流派' }); }
  build(u) {
    const { play } = this; this.list = STYLES[u.type];
    this.cards = this.list.map((style, i) => tip(wayCard(style, { onclick: () => { play.way(i); this.show(false); } }, el('kbd.n', {}, i + 1)), () => styleTip(style.id, play.me.job, stats(play.me)))); this.root.replaceChildren(...this.cards); this.show(false);
  }
  get open() { return !this.root.classList.contains('off'); }
  show(on) { flag(this.root, 'off', !on); }
  update(u) { if (this.open && !atHome(u)) this.show(false); this.cards.forEach((c, i) => flag(c, 'on', this.list[i].id === u.style)); }
}
