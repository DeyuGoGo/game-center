// 蓋在上面的小視窗：Esc 選單、設定、怎麼玩。
import { el } from './dom.js';
import { canFull, isFull, onFull } from './fullscreen.js';
import { badgePic, bookPic, foePic, glyph, lampPic, stylePic } from './icons.js';

const PICK = { quality: [['high', '清楚'], ['mid', '普通'], ['low', '順暢']], cast: [['hold', '按住瞄準，放開出招'], ['tap', '按下去馬上出招']], shake: [[true, '開'], [false, '關']] };
export function sheet(title, body, close, { cls = '' } = {}) {
  const wrap = el('div.sheet-wrap', { onpointerdown: e => { if (e.target === wrap) close(); } }, el('section.panel.plate' + cls, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, el('div.sheet'), el('h2', {}, title), body));
  return wrap;
}
export function settingsBody(app) {
  const slide = (key, name) => { const input = el('input', { type: 'range', min: 0, max: 100, value: Math.round(app.prefs[key] * 100), style: { '--v': Math.round(app.prefs[key] * 100) }, oninput: () => { input.style.setProperty('--v', input.value); app.set(key, input.value / 100); } }); return el('label', {}, el('span', {}, name), input); };
  const full = () => { const row = el('div.pick'), paint = () => row.replaceChildren(...[[true, '開'], [false, '關']].map(([v, label]) => el('button' + (isFull() === v ? '.on' : ''), { type: 'button', onclick: () => { app.sound('tick'); app.full(v); } }, label))); onFull(row, paint); return el('div.r', {}, el('span', {}, '全螢幕'), row); };
  const pick = (key, name) => { const row = el('div.pick'), paint = () => row.replaceChildren(...PICK[key].map(([v, label]) => el('button' + (app.prefs[key] === v ? '.on' : ''), { type: 'button', onclick: () => { app.sound('tick'); app.set(key, v); paint(); } }, label))); paint(); return el('div.r', {}, el('span', {}, name), row); };
  return el('div.rows', {}, slide('music', '音樂'), slide('sfx', '音效'), canFull() ? full() : null, pick('quality', '畫面'), pick('shake', '畫面震動'), pick('cast', '出招方式'));
}
const KEYS = [['右鍵／左鍵', '走路，點到敵人就打'], ['A', '邊走邊打，走到滑鼠那裡。按住看普攻打得到多遠'], ['S', '停下來'], ['Q W E R', '招式。按住看範圍，放開就出招'], ['Shift＋招式', '學招，點圖示上的 + 也行'], ['D', '喝藥水'], ['B', '回女神身邊補滿'], ['P', '商店'], ['F', '直接買推薦的下一件'], ['T', '轉職'], ['1　2', '換流派，要在女神身邊'], ['G　V　C', '叫大家過來／這裡危險／來幫我。電腦隊友也聽得懂'], ['滾輪', '拉近、拉遠'], ['小地圖', '左鍵按住看那裡，右鍵走過去'], ['Tab', '看戰績'], ['Enter', '打字聊天']];
export function helpBody() {
  const step = (pic, text) => el('li', {}, pic, el('span', {}, text));
  return el('div.help', {},
    el('section', {}, el('h3', {}, '要做的事'), el('ol', {}, 
      step(badgePic('mask'), '女神睡在中間。四個角落會來 15 波動物，別讓她被吵醒。'),
      step(foePic(), '怪看到人就追著打，附近沒人才會走向女神。'),
      step(badgePic('coin'), '打怪有錢。回女神身邊開商店買裝備，也能買東西讓她睡得更熟。'),
      step(el('i.pair', {}, glyph('ad'), glyph('ap')), '招式吃物攻或魔攻。買對裝備，招式就跟著變強。'),
      step(stylePic('blood'), '每個人有兩條流派，一條靠普攻打，一條把招式玩得更兇。選角色時挑一條，回女神身邊還能換。'),
      step(bookPic('might'), '床邊的書架賣書。讀了能力永久增加，不佔裝備格。'),
      step(lampPic(true), '路邊的燈會打怪，站在旁邊會補血和魔力。燈熄了，清掉旁邊的怪再站四秒就會亮。'),
      step(badgePic('chest'), '路和路中間偶爾會掉寶箱，站過去打開，每個人都有錢。'),
      step(badgePic('job'), '第 6 波之後、8 級以上，回女神身邊可以轉職，每一招都變強。'),
      step(badgePic('clock'), '早上六點鬧鐘會親自過來。把牠打到賴床，再站到旁邊按掉。'))),
    el('section', {}, el('h3', {}, '按鍵'), el('div.keys', {}, ...KEYS.flatMap(([k, v]) => [el('kbd', {}, k), el('span', {}, v)]))));
}
// 遊戲中的 Esc 選單
export class GameMenu {
  constructor(play) { this.play = play; this.node = null; }
  get open() { return !!this.node; }
  toggle() { if (this.open) this.close(); else this.show(); }
  close() { this.node?.remove(); this.node = null; if (this.play.link?.local) this.play.link.pause(false); }
  swap(title, body, cls) { this.node?.remove(); this.node = sheet(title, body, () => this.close(), { cls }); document.body.append(this.node); }
  show() {
    const { play } = this, { app } = play, b = (label, act, cls = '') => el('button.btn' + cls, { type: 'button', onclick: () => { app.sound('click'); act(); } }, label), back = body => el('div', {}, body, el('div', { style: { 'margin-top': '2rem' } }, b('回上一頁', () => this.show())));
    if (play.link.local) play.link.pause(true);
    this.swap('先等一下', el('div.stack-v', {}, b('繼續打', () => this.close(), '.main'), b('設定', () => this.swap('設定', back(settingsBody(app)))), b('怎麼玩', () => this.swap('怎麼玩', back(helpBody()))), play.link.local ? null : b(play.link.paused ? '大家繼續' : '叫大家暫停', () => { play.link.pause(!play.link.paused); this.close(); }), b('離開這一局', () => this.sure(b), '.leave')));
  }
  // 離開前先問一次
  sure(b) {
    const { play } = this;
    this.swap('要離開嗎？', el('div.stack-v', {}, el('p', {}, play.link.local ? '離開之後，這一局就沒了。' : '電腦會接手你的角色。這一局打完以前，不能再回來。'), b('繼續打', () => this.close(), '.main'), b('離開', () => { this.close(); play.app.leave(); }, '.leave')));
  }
}
