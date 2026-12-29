// 戰績表：按住 Tab 看，打完一局的結算也用同一張。
import { STYLE } from '../sim/styles.js';
import { el, num } from './dom.js';
import { facePic, itemPic } from './icons.js';

const COLS = [['打倒', t => t.kills], ['造成傷害', t => t.dealt], ['擋下傷害', t => t.taken], ['補血', t => t.healed + t.guard + t.selfCare + t.drank], ['賺到的錢', t => t.gold], ['倒下', t => t.falls]];
export function table(w, me, best = null) {
  const top = COLS.map(([, f]) => Math.max(...w.heroes.map(u => f(u.tally)))), last = COLS.length - 1;
  return el('table.scores' + (w.heroes.length > 4 ? '.many' : ''), {}, el('thead', {}, el('tr', {}, el('th', { colSpan: 2 }), el('th', {}, '裝備'), ...COLS.map(([n]) => el('th', {}, n)))),
    el('tbody', {}, ...w.heroes.map(u => el('tr' + (u === me ? '.me' : '') + (u === best ? '.best' : ''), {}, el('td.who', {}, el('span.cut', {}, facePic(u.type, u.job)), el('b.lv.n', {}, u.level)), el('td.name', {}, u.name, el('small', {}, STYLE[u.style]?.name)), el('td.loot', {}, el('div', {}, ...u.items.map(i => el('span.cut', {}, i ? itemPic(i.id) : null)))), ...COLS.map(([, f], i) => { const v = f(u.tally); return el('td' + (v && v === top[i] && i !== last ? '.lead' : ''), {}, el('span.n', {}, num(v))); })))));
}
// 每條流派平常的表現：[傷害是隊伍平均的幾倍, 補血和護盾是全隊承受傷害的幾成]。改過平衡之後重量：node tools/sim/many.mjs 4 240 normal 1 usual
const USUAL = {
  blood: [1.06, 0], onslaught: [1.08, 0], phoenix: [1.08, 0.02], longslope: [1.05, 0.04], muskets: [0.92, 0], warcamp: [0.88, 0],
  backstab: [1.12, 0], doubles: [1.1, 0], rapid: [1.11, 0], wildfire: [1.13, 0], dealer: [1.09, 0.03], snare: [0.93, 0.01],
  repeater: [0.98, 0.01], eightgates: [1.13, 0.04], thunder: [1.04, 0.04], twice: [1.06, 0.03], rock: [0.79, 0.11], reprise: [0.53, 0.15],
  lionclaw: [1.1, 0.02], unmoved: [0.99, 0.04], catfist: [0.98, 0.03], lieflat: [1, 0.06], chaser: [0.87, 0.01], special: [0.97, 0.03],
};
// 誰表現最好：跟「這條流派平常的表現」比，超出最多的那一位，順便說好在哪裡。這樣坦克和補師也選得到
export function star(w) {
  const total = k => Math.max(1, w.heroes.reduce((n, u) => n + k(u.tally), 0)), dealt = total(t => t.dealt) / w.heroes.length, taken = total(t => t.taken);
  const usual = u => USUAL[u.style] ?? [1, 0], harm = u => u.tally.dealt / dealt / usual(u)[0] - 1, care = u => ((u.tally.healed + u.tally.guard) / taken - usual(u)[1]) * 2, score = u => harm(u) + care(u) + u.tally.relit * .02 + u.tally.gifts * .02 - u.tally.falls * .08;
  const best = [...w.heroes].sort((p, q) => score(q) - score(p) || p.seat - q.seat)[0], more = Math.round(harm(best) * 100), why = care(best) > Math.max(.04, harm(best)) ? '，補血和護盾比平常多' : more >= 5 ? `，傷害比平常多 ${more}%` : '';
  return { best, why };
}
export class Scores {
  constructor() { this.root = el('section.board.off'); }
  show(on, w, me) { this.root.classList.toggle('off', !on); if (on) this.root.replaceChildren(el('div.plate', {}, table(w, me))); }
}
