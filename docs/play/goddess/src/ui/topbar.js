// 上方：下一波還有多久、女神睡得多熟、第幾波、現在幾點、頭目的血。每一塊的位置都固定，頭目來了也不會推來推去。
import { PRESS, ROUNDS } from '../sim/clock.js';
import { FOES } from '../sim/foe-types.js';
import { faceOf } from '../sim/goddess.js';
import { stats } from '../sim/stats.js';
import { WAVES, WAVES_TOTAL, nextWaveIn, nightOf } from '../sim/waves.js';
import { tip } from './tips.js';
import { css, el, flag, mmss, num, replay, text } from './dom.js';
import { moodCell } from './icons.js';

const DUSK = 18 * 60, NIGHT = 12 * 60, LOUD = 60, SOON = 6; // 傍晚六點開始，鬧鐘在早上六點；剩幾秒開始變紅
const DAWN = '天亮 06:00';
const clockText = night => { const m = Math.floor(DUSK + Math.min(1.06, night) * NIGHT) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const FACE = 160, STICK = .7, FULL = 18, // 頭目的臉畫多細；正在看的那隻要遠多少才換掉；按掉的那一下，條滿著停幾拍
  LOSS = { over: 2, fast: .035, jolt: .006, rest: .3 }; // 她掉睡眠：看最近幾秒、掉超過幾成算很快；一次掉多少條才抖一下、最快隔幾秒抖一次

export class TopBar {
  // head(type)：頭目的臉在哪張圖的哪裡
  constructor(head) {
    this.head = head;
    this.root = el('section.top', {},
      this.count = el('div.count', {}, this.countName = el('span'), this.countLeft = el('b.n')),
      this.sleep = el('div.sleep.plate', {},
        el('span.cut', {}, this.face = el('i.pic.mood')),
        el('div.line', {}, el('span', {}, '女神的睡眠'), this.hp = el('b.n')),
        el('div.track', {}, this.ghost = el('i.ghost'), this.fill = el('i.fill'), el('u', { style: { left: '60%' } }), el('u', { style: { left: '30%' } })),
        el('div.wave', {}, this.wave = el('b'), this.clock = el('span'))),
      this.boss = el('div.boss.off', {}, el('span.cut', {}, this.bossFace = el('canvas.pic', { width: FACE, height: FACE })), el('div.track', {}, this.bossGhost = el('i.ghost'), this.bossFill = el('i.fill'), this.press = el('i.press'), el('div.say', {}, this.bossName = el('b'), this.bossHp = el('span.n')))));
    tip(this.sleep, () => [el('h3', {}, '女神的睡眠'), el('p', {}, '被吵到就會變少，沒了她就醒了。'), el('p', {}, '掉到兩條線的時候，她會翻身，把旁邊的敵人掃開。')]);
  }
  // me：自己，用來看離哪隻頭目比較近
  update(w, me) {
    const g = w.goddess, k = Math.max(0, g.hp / stats(g).hp), left = nextWaveIn(w);
    const night = nightOf(w), jump = night - (this.night ?? night); this.night = Math.abs(jump) > .15 || !jump ? night : this.night + jump * .1; text(this.clock, `現在 ${clockText(this.night)}${w.clock ? '' : `　${DAWN}`}`); // 下一波提早來時，時針快轉過去
    css(this.face, 'background-position', moodCell(faceOf(w))); text(this.hp, num(Math.max(0, g.hp)));
    css(this.fill, 'transform', `scaleX(${k.toFixed(3)})`); css(this.ghost, 'transform', `scaleX(${k.toFixed(3)})`); flag(this.root, 'low', k < .3); flag(this.root, 'mid', k < .6 && k >= .3); flag(this.root, 'hit', w.tick - g.hitAt < LOUD); this.losing(w, k);
    text(this.wave, w.clock ? '最後一關' : w.wave ? `第 ${w.wave}／${WAVES_TOTAL} 波　${WAVES[w.wave - 1].name}` : '天快黑了，先買裝備');
    flag(this.count, 'off', !!w.clock); flag(this.count, 'soon', left <= SOON); text(this.countName, w.wave >= WAVES_TOTAL ? '鬧鐘' : '下一波'); text(this.countLeft, mmss(left));
    this.showBoss(w, me);
  }
  // 她正在掉睡眠：掉一截就抖一下、閃一下；掉得很快或快醒了，整塊牌子和畫面四邊都亮起來
  losing(w, k) {
    const s = w.tick / 30; if (!this.past || s < this.past[0][0]) { this.past = [[s, k]]; this.kept = k; this.joltAt = 0; } this.past.push([s, k]); while (s - this.past[0][0] > LOSS.over) this.past.shift();
    if (k > this.kept) this.kept = k; if (this.kept - k > LOSS.jolt && s - this.joltAt > LOSS.rest) { this.kept = k; this.joltAt = s; replay(this.sleep, 'jolt'); }
    this.fast = this.past[0][1] - k > LOSS.fast; const hit = this.root.classList.contains('hit'); this.danger = !w.over && (this.fast || hit && k < .3); flag(this.root, 'danger', this.danger);
  }
  pressed(tick) { this.full = tick + FULL; }
  portrait(type) { const g = this.bossFace.getContext('2d'), h = this.head(type); g.clearRect(0, 0, FACE, FACE); if (h) g.drawImage(h.image, h.x, h.y, h.side, h.side, 0, 0, FACE, FACE); }
  showBoss(w, me) {
    const far = x => Math.hypot(x.x - me.x, x.z - me.z) * (x.id === this.last ? STICK : 1), live = w.foes.filter(x => x.boss && !x.gone).sort((a, b) => far(a) - far(b)), f = live.find(x => x.id === w.clock) ?? live[0]; // 鬧鐘最要緊，先看牠；不然看離自己最近的
    flag(this.boss, 'off', !f); flag(this.root, 'fight', !!f); if (!f) { this.last = null; return; }
    if (this.last !== f.id) { this.last = f.id; this.portrait(f.type); replay(this.boss, 'in'); }
    const k = Math.max(0, f.hp / stats(f).hp), done = w.tick < this.full, nap = f.snooze ?? (done ? { press: PRESS } : null);
    text(this.bossName, done ? '按掉了' : nap ? '牠在賴床，站到牠旁邊就會按掉' : f.round ? `${FOES[f.type].name}　第 ${f.round} 個，共 ${ROUNDS} 個` : FOES[f.type].name); text(this.bossHp, done ? '' : nap ? `${Math.ceil((nap.until - w.tick) / 30)} 秒` : num(f.hp)); flag(this.boss, 'nap', !!nap);
    css(this.bossFill, 'transform', `scaleX(${k.toFixed(3)})`); css(this.bossGhost, 'transform', `scaleX(${k.toFixed(3)})`); css(this.press, 'transform', `scaleX(${nap ? Math.min(1, nap.press / PRESS).toFixed(2) : 0})`);
  }
}
