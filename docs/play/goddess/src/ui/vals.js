// 自己的八項能力值。滑過去看它有什麼用、從哪裡來、哪幾招吃它。
import { stats, statsIf } from '../sim/stats.js';
import { unread } from '../sim/books.js';
import { el, flag, num, replay, text } from './dom.js';
import { glyph } from './icons.js';
import { tip } from './tips.js';
import { STAT, amount, reading } from './words.js';
import { usedBy } from './gains.js';

const { round } = Math, less = v => `${round(v / (100 + v) * 100)}%`;
const CELLS = {
  ad: { show: s => num(s.ad), say: () => '普攻打多痛就看它。' }, ap: { show: s => num(s.ap), say: () => '魔法招式打多痛、補多少血就看它。' },
  armor: { show: s => num(s.armor), say: s => `受到的物理傷害少 ${less(s.armor)}。` }, mr: { show: s => num(s.mr), say: s => `受到的魔法傷害少 ${less(s.mr)}。` },
  as: { show: s => s.as.toFixed(2), say: s => `一秒普攻 ${s.as.toFixed(2)} 下。` }, cdr: { show: s => `${round(s.cdr * 100)}%`, say: () => '招式好得更快，最多縮短 45%。' },
  crit: { show: s => `${round(s.crit * 100)}%`, say: s => `普攻有這個機會打出 ${s.critDmg.toFixed(2)} 倍傷害。` }, ms: { show: s => s.ms.toFixed(1), say: () => '跑得多快。' },
};
const STEPS = [['角色', []], ['流派', ['style']], ['裝備', ['items']], ['書', ['books']], ['轉職', ['job']], ['現在的狀態', ['buffs']]]; // 一層一層加上去，看每一層多了多少
const BARE = () => ({ style: null, items: [], books: unread(), job: false, buffs: [] });
function sources(u, key) {
  let have = BARE(), was = 0; const rows = [];
  for (const [name, parts] of STEPS) { have = { ...have, ...Object.fromEntries(parts.map(p => [p, u[p]])) }; const v = statsIf(u, have)[key]; if (!rows.length || Math.abs(v - was) > .004) rows.push([name, v - was]); was = v; }
  return rows;
}
export class Vals {
  constructor(play) { this.play = play; this.root = el('div.vals.plate', { 'aria-label': '能力值' }); }
  build() {
    this.cells = Object.entries(CELLS).map(([key, c]) => { const n = el('b.n'), node = el('div.val', { tabIndex: 0, 'aria-label': STAT[key] }, glyph(key), n); tip(node, () => this.about(key)); return { key, n, node, show: c.show, was: null }; });
    this.root.replaceChildren(...this.cells.map(c => c.node));
  }
  about(key) {
    const u = this.play.me, s = stats(u), used = usedBy(u, key), rows = sources(u, key);
    return [el('h3', {}, STAT[key], el('small', {}, CELLS[key].show(s))), el('p', {}, CELLS[key].say(s)),
      used.length ? el('p', {}, '這幾招會跟著變強', el('br'), ...used.map(([k, share]) => el('span.use', {}, k.toUpperCase(), el('b', {}, `${round(share * 100)}%`)))) : key === 'ad' || key === 'ap' ? el('p.dim', {}, `你的招式不吃${STAT[key]}`) : null,
      s.pen && (key === 'ad' || key === 'ap') ? el('p', {}, `穿透 ${amount('pen', s.pen)}：敵人的防禦少算這麼多。`) : null,
      el('ul.nums', {}, ...rows.map(([name, v], i) => el('li', {}, el('span', {}, name), el('b', {}, `${i && v > 0 ? '+' : ''}${reading(key, v)}`))))];
  }
  // 變多就亮一下。跟著狀態一直跳的（攻速、跑速）只看有沒有變
  update(u) { const s = stats(u); for (const c of this.cells) { const v = s[c.key], more = c.was !== null && v > c.was + .004, less = c.was !== null && v < c.was - .004; if (more) replay(c.node, 'up'); if (less) flag(c.node, 'up', false); if (more || less || c.was === null) { text(c.n, c.show(s)); c.was = v; } } }
}
