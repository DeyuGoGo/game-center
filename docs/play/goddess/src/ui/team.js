// 左邊的隊友列：誰快倒了、大招好了沒、還要多久回來。按住可以看那個人在哪。
import { HEROES } from '../sim/heroes.js';
import { stats } from '../sim/stats.js';
import { css, el, flag, text } from './dom.js';
import { facePic } from './icons.js';

export class Team {
  constructor(play) { this.play = play; this.root = el('ul.team'); this.rows = []; }
  build(w, seat) {
    this.rows = w.heroes.filter(u => u.seat !== seat).map(u => {
      const r = { id: u.id, job: null, cut: el('span.cut'), who: el('small'), name: el('b', {}, u.name), lv: el('i.lv.n'), hp: el('i.fill'), mp: el('i.fill.mp'), r: el('i.ult.n', {}, 'R'), wait: el('em.n') };
      r.node = el('li', { style: { '--tone': HEROES[u.type].color }, onpointerdown: () => this.play.peekAt(u.id), onpointerup: () => this.play.peekAt(null), onpointerleave: () => this.play.peekAt(null) }, r.cut, r.lv, r.name, el('div.track', {}, r.hp), el('div.track.thin', {}, r.mp), r.r, r.wait);
      return r;
    });
    for (const r of this.rows) r.name.append(r.who);
    this.root.replaceChildren(...this.rows.map(r => r.node));
  }
  update(w) {
    for (const r of this.rows) {
      const u = w.byId[r.id], s = stats(u);
      if (r.job !== u.job) { r.job = u.job; r.cut.replaceChildren(facePic(u.type, u.job)); }
      text(r.lv, u.level); text(r.who, u.bot ? '電腦' : ''); css(r.hp, 'transform', `scaleX(${u.gone ? 0 : (u.hp / s.hp).toFixed(2)})`); css(r.mp, 'transform', `scaleX(${u.gone ? 0 : (u.mp / s.mp).toFixed(2)})`);
      flag(r.node, 'dead', u.gone); flag(r.node, 'weak', !u.gone && u.hp / s.hp < .32); flag(r.r, 'on', u.ranks.r > 0 && u.cd.r <= w.tick); text(r.wait, u.gone && u.revive > w.tick ? Math.ceil((u.revive - w.tick) / 30) : '');
    }
  }
}
