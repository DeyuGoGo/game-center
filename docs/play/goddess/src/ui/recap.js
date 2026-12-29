// 倒下的時候：最後幾秒是被誰打的。一排一種怪，最痛的在上面，打到倒的那一下標出來。
import { DT } from '../sim/math.js';
import { FOES } from '../sim/foe-types.js';
import { el, flag, num } from './dom.js';
import { paintFoe } from './portraits.js';

const BACK = 10, MOST = 3, FACE = 96; // 往回看幾秒、最多列幾種、臉畫多細
const times = (n, word) => n ? el('span', {}, `${word} ${n} 下`) : '';
export class Recap {
  constructor(play) { this.play = play; this.log = []; this.root = el('section.recap.off', { 'aria-label': '倒下前被誰打' }, this.title = el('h3'), this.list = el('ul')); }
  reset() { this.log = []; flag(this.root, 'off', true); }
  // 每挨一下就記一筆，太舊的丟掉
  note(e, w) {
    const f = w.byId[e.a]; if (f?.kind !== 'foe') return; const since = w.tick - BACK / DT;
    this.log = [...this.log.filter(h => h.at > since), { at: w.tick, type: f.type, basic: e.kind === 'basic', n: e.n }];
  }
  fell(w, by) {
    const last = w.byId[by]?.type, since = w.tick - BACK / DT, log = this.log.filter(h => h.at > since); this.log = []; if (!log.length) return;
    const rows = [...new Set(log.map(h => h.type))].map(type => { const mine = log.filter(h => h.type === type), basic = mine.filter(h => h.basic).length; return { type, basic, skill: mine.length - basic, n: mine.reduce((sum, h) => sum + h.n, 0) }; }).sort((a, b) => b.n - a.n);
    const shown = rows.slice(0, MOST); if (last && !shown.some(r => r.type === last)) { const r = rows.find(r => r.type === last); if (r) shown[MOST - 1] = r; }
    this.title.replaceChildren(`倒下前 ${BACK} 秒受到的傷害`, el('b.n', {}, num(rows.reduce((sum, r) => sum + r.n, 0))));
    this.list.replaceChildren(...shown.map(r => this.row(r, r.type === last))); flag(this.root, 'off', false);
  }
  row({ type, basic, skill, n }, last) {
    const face = el('canvas.pic', { width: FACE, height: FACE }); paintFoe(face, this.play.show.cast.troupes[type], type);
    return el('li' + (last ? '.last' : ''), {}, el('span.cut', {}, face), el('b', {}, FOES[type].name, last ? el('em', {}, '最後一下') : ''), el('p', {}, times(basic, '普攻'), times(skill, '招式')), el('strong.n', {}, num(n)));
  }
  update(me, over) { if (!me.gone || over) flag(this.root, 'off', true); }
}
