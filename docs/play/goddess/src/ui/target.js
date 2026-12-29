// 左上角：滑鼠指著的那隻怪，沒指就是點來打的那一隻。看得到牠打的是物理還是魔法、護甲和魔抗各多少，才知道該買什麼。
import { FOES } from '../sim/foe-types.js';
import { hitsWith } from '../sim/foes.js';
import { stats } from '../sim/stats.js';
import { css, el, flag, num, text } from './dom.js';
import { glyph } from './icons.js';
import { STAT } from './words.js';
import { paintFoe } from './portraits.js';

const FACE = 128, LINGER = .45; // 臉畫多細；滑鼠移開後多留幾秒，掃過一群怪時才不會一直閃
const cell = key => { const n = el('b.n'); return { key, n, node: el('span', { 'aria-label': STAT[key] }, glyph(key), n) }; };

export class Target {
  constructor(play) {
    this.play = play; this.cells = ['ad', 'ap', 'armor', 'mr'].map(cell); this.left = 0;
    this.root = el('div.target.off', {}, el('span.cut', {}, this.face = el('canvas.pic', { width: FACE, height: FACE })), this.name = el('b'),
      el('div.track', {}, this.ghost = el('i.ghost'), this.fill = el('i.fill'), this.hp = el('b.n')), el('div.stats', {}, ...this.cells.map(c => c.node)));
  }
  pick(w, dt) {
    const { over, chase } = this.play.input, chased = w.byId[chase]; if (over) { this.left = LINGER; return over; }
    this.left -= dt; return this.unit && !this.unit.gone && this.left > 0 ? this.unit : chased?.kind === 'foe' ? chased : null;
  }
  update(w, dt) {
    const f = this.pick(w, dt), on = !!f && !f.gone; flag(this.root, 'off', !on); if (!on) { this.unit = null; return; }
    const s = stats(f), k = `scaleX(${Math.max(0, f.hp / s.hp).toFixed(3)})`, school = hitsWith(f.type);
    const fresh = this.unit !== f; flag(this.root, 'fresh', fresh); // 換一隻的時候，血條直接跳到新的位置
    if (fresh) { this.unit = f; paintFoe(this.face, this.play.show.cast.troupes[f.type], f.type); text(this.name, FOES[f.type].name); for (const c of this.cells) flag(c.node, 'off', c.key !== school && (c.key === 'ad' || c.key === 'ap')); }
    text(this.hp, num(Math.max(0, f.hp))); css(this.fill, 'transform', k); css(this.ghost, 'transform', k); for (const c of this.cells) text(c.n, num(c.key === school ? s.ad : s[c.key]));
  }
}
