// 告訴玩家發生了什麼：中間的大字（新的一波、頭目、轉職）、右邊一條一條的小事、下面的提醒。
import { SEASONS } from '../sim/map.js';
import { ROUNDS } from '../sim/clock.js';
import { FOES } from '../sim/foe-types.js';
import { GIFTS } from '../sim/goddess.js';
import { HEROES } from '../sim/heroes.js';
import { ITEMS } from '../sim/items.js';
import { STYLE } from '../sim/styles.js';
import { el, flag, replay, text } from './dom.js';
import { badgePic, facePic, itemPic, lampPic, stylePic } from './icons.js';
import { SEASON, sideOf } from './words.js';
import { cornersOf } from './guide.js';
import { CutIn } from './cutin.js';
import { AWAKE } from '../view/snooze.js';
const WIPE = 250; // 字卡淡掉要幾毫秒（跟 hud.css 的 .big.gone 一致）

const LINES = 5, LIFE = 6500, LOW = 450, // LOW：放在左下角的那種，晚幾毫秒才滑進來（跟 hud.css 的 .big.end 一致）
  SPOT = { winter: 0, spring: 1, autumn: 2, summer: 3 }; // 四個角落在畫面上的位置：左上、右上、左下、右下
export class Notice {
  constructor(play) {
    this.play = play; this.queue = []; this.busy = false;
    this.big = el('div.big', { role: 'status' }); this.feed = el('ul.feed', { 'aria-live': 'polite' }); this.hint = el('div.hint.plate.off', { role: 'status' }, this.hintBig = el('b'), this.hintSmall = el('span'));
    this.cutin = new CutIn(); this.nodes = [this.big, this.feed, this.cutin.root]; // hint 放在女神面板右邊，不會擋到她的臉和瞄準
  }
  clear() { this.cutin.clear(); this.queue = []; this.busy = false; clearTimeout(this.timer); this.big.replaceChildren(); this.feed.replaceChildren(); }
  fade() { this.cutin.clear(); this.queue = []; this.busy = false; clearTimeout(this.timer); flag(this.big, 'gone', true); this.timer = setTimeout(() => this.big.replaceChildren(), WIPE); } // 一局結束：講到一半的淡掉
  shout(title, sub = '', { lanes = null, tone = '', time = 2900, now = false, end = false } = {}) { if (now) { clearTimeout(this.timer); this.queue = []; this.busy = false; } this.queue.push({ title, sub, lanes, tone, time, end }); if (!this.busy) this.pop(); } // now：前面還沒講完的都不講了，馬上換這一句
  pop() {
    clearTimeout(this.timer); flag(this.big, 'gone', false); const m = this.queue.shift(); this.busy = !!m; if (!m?.title) { this.big.replaceChildren(); if (m) this.timer = setTimeout(() => this.pop(), m.time); return; } flag(this.big, 'end', m.end); // 沒有字的：先空著一會兒
    const map = m.lanes && el('div.four', { 'aria-hidden': 'true' }, ...Array.from({ length: 4 }, (_, i) => { const s = SEASONS.find(x => SPOT[x] === i); return el('i' + (m.lanes.includes(s) ? '.on' : ''), {}, SEASON[s]); }));
    this.big.replaceChildren(el('div.card' + (m.tone ? '.' + m.tone : ''), { style: { '--time': m.time + 'ms' } }, map, el('div', {}, el('h2', {}, m.title), m.sub ? el('p', {}, m.sub) : null)));
    this.timer = setTimeout(() => this.pop(), m.time + (m.end ? LOW : 0));
  }
  line(pic, what, tone = '') {
    const node = el('li' + (tone ? '.' + tone : ''), {}, pic ? el('span.cut', {}, pic) : null, el('span', {}, what)); this.feed.append(node);
    while (this.feed.children.length > LINES) this.feed.firstChild.remove();
    setTimeout(() => node.classList.add('gone'), LIFE); setTimeout(() => node.remove(), LIFE + 400);
  }
  remind(what) {
    flag(this.hint, 'off', !what); if (!what) return; const [big, small, tone] = what;
    if (this.said !== big) { this.said = big; replay(this.hint, 'in'); } text(this.hintBig, big); text(this.hintSmall, small ?? ''); flag(this.hint, 'bad', tone === 'bad');
  }

  // ── 遊戲裡的事件 ──
  on(e, w, me) { this[`on_${e.t}`]?.(e, w, me); }
  on_wave(e) { this.shout(`第 ${e.n} 波　${e.name}`, `從${cornersOf(e.lanes)}來`, { lanes: e.lanes }); }
  on_boss(e, w) { this.shout(FOES[e.type].name, e.type === 'clock' ? '打到牠賴床，再一起站過去按掉' : `從${cornersOf([e.season])}過來`, { lanes: [e.season], tone: 'bad', time: 3400 }); }
  on_snooze(e) {
    if (e.on) this.shout('牠在賴床', '站進圈裡，女神的手就會過來按掉', { tone: 'good', time: 3000, now: true });
    else if (e.late) this.shout('沒按到', '牠又響了，再打一次', { tone: 'bad', time: 2200, now: true });
    else { this.shout('', '', { time: AWAKE * 1000, now: true }); this.shout('又響了', e.round === ROUNDS ? '這是最後一個鬧鐘' : '牠不只設了一個鬧鐘', { tone: 'bad', time: 2400 }); } // 先讓大家看清楚那一掌
  }
  on_toss() { this.shout('女神翻身了', '旁邊的敵人都被掃開', { tone: 'good', time: 2200 }); }
  on_job(e, w, me) { const u = w.byId[e.u]; if (u === me) this.cutin.show(u.type); else this.line(facePic(u.type, true), `${u.name}轉職成${HEROES[u.type].job}`); }
  on_style(e, w, me) { const u = w.byId[e.u]; this.line(stylePic(e.id), `${u === me ? '你' : u.name}改用${STYLE[e.id].name}`); }
  on_die(e, w, me) { const u = w.byId[e.u]; if (u?.kind === 'hero') this.line(facePic(u.type, u.job), u === me ? '你倒下了，等一下就回來' : `${u.name} 倒下了`, 'bad'); else if (u?.kind === 'lamp') this.line(lampPic(false), `${SEASON[u.season]}天那邊的燈被打熄了`, 'bad'); else if (u?.boss) this.line(badgePic('cup'), `打倒${FOES[u.type].name}了`, 'good'); }
  on_chest(e) { this.line(badgePic('chest'), `${sideOf(e.x, e.z)}掉了一個寶箱，站過去就能打開`, 'good'); }
  on_chestgone() { this.line(badgePic('chest'), '寶箱沒人拿，收走了', 'bad'); }
  on_opened(e, w, me) { const u = w.byId[e.u]; this.line(badgePic('chest'), u === me ? `你打開了寶箱，多拿一半，其他人各 ${e.n} 塊錢` : `${u.name}打開了寶箱，每個人多 ${e.n} 塊錢`, 'good'); }
  on_early(e) { this.line(badgePic('coin'), e.n ? `清光了，下一波提早來。每個人多 ${e.n} 塊錢` : '清光了，鬧鐘提早來', 'good'); }
  // 電腦隊友聽到了：誰要過來
  on_coming(e, w, me) {
    const who = e.who.map(id => w.byId[id]), names = who.map(u => u.name).join('、'), mine = e.u === me.id;
    if (e.type === 'guard') { this.line(facePic(who[0].type, who[0].job), `${names}回去守女神了`); return; }
    if (who.length) this.line(facePic(who[0].type, who[0].job), `${names}${e.type === 'danger' ? '先避開了' : '來了'}`, 'good'); else if (mine && e.type !== 'danger') this.line(null, '電腦隊友現在走不開');
  }
  on_relit(e, w) { this.line(lampPic(true), `${SEASON[w.byId[e.u].season]}天那邊的燈又亮了`, 'good'); }
  on_gift(e, w, me) { const u = w.byId[e.u]; this.line(badgePic(e.id), `${u === me ? '你' : u.name}幫女神${e.n > 1 ? '換了更好的' : '買了'}${GIFTS[e.id].name}`, 'good'); }
  on_angel(e, w, me) { const u = w.byId[e.u]; this.line(itemPic('angelwing'), u === me ? '天使之翼救了你一次' : `${u.name}被天使之翼救了一次`, 'good'); }
  on_buy(e, w, me) { const u = w.byId[e.u]; if (u !== me && ITEMS[e.id].tier === 3) this.line(itemPic(e.id), `${u.name} 做出${ITEMS[e.id].name}`); }
  on_steal(e, w, me) { if (e.b === me.id) this.line(badgePic('coin'), `烏鴉叼走 ${e.n} 塊錢，打倒牠拿回來`, 'bad'); }
}
