// 開頭畫面：後面是真的遊戲場景，女神在睡覺。
import { el, text } from './dom.js';
import { canFull, isFull, onFull } from './fullscreen.js';
import { CODE_LENGTH } from './room.js';

const NAME = 'await-goddess-name';
export class Title {
  constructor(app) {
    this.app = app;
    this.name = el('input', { value: localStorage.getItem(NAME) ?? '', maxLength: 10, placeholder: '取個名字', 'aria-label': '你的名字', autocomplete: 'off', spellcheck: false, oninput: () => localStorage.setItem(NAME, this.name.value) });
    this.code = el('input.code', { maxLength: CODE_LENGTH, placeholder: '房間代碼', 'aria-label': '房間代碼', autocomplete: 'off', spellcheck: false, oninput: () => { this.code.value = this.code.value.toUpperCase().replace(/[^A-Z]/g, ''); } });
    const button = (cls, label, act, note) => el(`button.btn${cls}`, { type: 'button', onclick: () => { app.sound('click'); act(); } }, label, note ? el('small', {}, note) : null);
    this.logo = el('img.logo', { src: 'assets/ui/logo.webp', alt: '誒，你守一下' });
    this.full = canFull() ? button('.small', '全螢幕', () => app.full()) : null;
    this.root = el('div.screen.title.off', {},
      el('div.veil'), this.logo, el('p.line', {}, '守住睡著的女神，撐到天亮'),
      el('div.menu', {},
        el('label.field.who', {}, this.name),
        button('.main', '自己玩', () => app.solo(), '配三個電腦隊友')),
      el('p.narrow', {}, `視窗有點小，拉大一點${this.full ? '，或按右下角的全螢幕，' : ''}字會清楚很多。`),
      el('div.corner', {}, this.full, button('.small', '怎麼玩', () => app.help()), button('.small', '設定', () => app.settings())));
    if (this.full) onFull(this.full, () => text(this.full, isFull() ? '離開全螢幕' : '全螢幕'));
  }
  get who() { return this.name.value.trim(); }
  join() { this.app.sound('click'); if (this.code.value.length < CODE_LENGTH) { this.code.focus(); this.app.toast('先輸入四個英文字母的房間代碼。'); return; } this.app.join(this.code.value); }
  show(on) { this.root.classList.toggle('off', !on); if (on) this.root.classList.remove('first'); if (on && !this.name.value) this.name.focus({ preventScroll: true }); }
}
