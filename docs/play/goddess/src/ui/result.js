// 打完一局的結算：最出力的那位大大一張，旁邊是大家的戰績。
import { FOES } from '../sim/foe-types.js';
import { HEROES } from '../sim/heroes.js';
import { WAVES_TOTAL } from '../sim/waves.js';
import { el, mmss } from './dom.js';
import { bustURL } from './icons.js';
import { star, table } from './scores.js';
import { SEASON } from './words.js';

// 輸了：說清楚是誰把她吵醒的
function loudest(w) {
  const top = Object.entries(w.noise).sort((a, b) => b[1] - a[1])[0]?.[0]; if (!top) return '';
  const [a, b] = top.split(' '); return b ? `最吵的是${SEASON[a]}天那條路跑進來的${FOES[b].name}。` : `最吵的是${FOES[a].name}。`;
}

export class Result {
  constructor(app) { this.app = app; this.root = el('div.screen.result.off'); }
  show(w, me, host) {
    const { best, why } = star(w), win = w.over.win, time = mmss(w.over.at / 30), h = HEROES[best.type], act = (label, run, cls = '') => el('button.btn' + cls, { type: 'button', onclick: () => { this.app.sound('click'); run(); } }, label);
    this.root.replaceChildren(el('img.bust', { src: bustURL(best.type, best.job), alt: '' }), el('div.mvp', {}, el('b', {}, best.name === h.name ? h.name : `${best.name}（${h.name}）`), el('span', {}, `這局表現最好${why}`)),
      el('div.text', {}, el('h1', {}, win ? '天亮了' : '女神醒了'), el('p.sum', {}, win ? `她睡了一整晚。全部 ${WAVES_TOTAL} 波都擋下來，花了 ${time}。` : `${w.clock ? '只差最後一關' : `撐到第 ${w.wave} 波`}，打了 ${time}。${loudest(w)}`), table(w, me, best), el('div.acts', {}, act(host ? '再打一局' : '回房間', () => this.app.again(), '.main'), act('回到開頭', () => this.app.leave()))));
    this.root.classList.toggle('sad', !win); this.root.classList.remove('off');
  }
  hide() { this.root.classList.add('off'); }
}
