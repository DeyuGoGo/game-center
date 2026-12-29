// 選角色的房間：左邊大大一張人，右邊是大家的位子，下面十二個人選一個。
import { HERO_IDS, HEROES } from '../sim/heroes.js';
import { HARD } from '../sim/world.js';
import { STYLE, STYLES, farOf } from '../sim/styles.js';
import { SEATS } from '../net/room.js';
import { css, el, flag, replay, text } from './dom.js';
import { feeds } from './gains.js';
import { badgePic, bustURL, facePic, glyph, skillPic } from './icons.js';
import { STAT, skillTip, styleTip } from './words.js';
import { wayCard } from './ways.js';

export const CODE_LENGTH = 4;
const LAST = 'await-goddess-hero', WAYS = 'await-goddess-ways'; // 上次用的角色、每位角色上次走的流派，進房間先幫忙選好
const lastWays = () => { try { return JSON.parse(localStorage.getItem(WAYS)) ?? {}; } catch { return {}; } };
const SKILL = ['p', 'q', 'w', 'e', 'r'], PIPS = [1, 2, 3];
const SHORT = 4; // 名字超過幾個字就縮小、排成兩行
export class RoomScreen {
  constructor(app) {
    this.app = app; this.job = false; this.turn(HERO_IDS[0]);
    this.root = el('div.screen.room.off', {}, this.back = el('div.back'), this.buildStage(), this.buildSide(), this.buildFaces());
  }
  get link() { return this.app.link; }
  buildStage() {
    this.bust = el('img.bust', { alt: '' }); this.title = el('h1'); this.role = el('b.role'); this.feeds = el('span.feeds'); this.say = el('p.say'); this.pips = PIPS.map(() => el('i'));
    this.jobs = [false, true].map(on => el('button', { type: 'button', onclick: () => { this.job = on; this.app.sound('tick'); this.paint(true); } }, on ? '轉職後' : '原本'));
    this.keys = SKILL.map(key => el('button.tile', { type: 'button', 'aria-label': key.toUpperCase(), onpointerenter: () => this.pickKey(key), onfocus: () => this.pickKey(key), onclick: () => this.pickKey(key) }));
    this.about = el('div.about'); this.ways = el('div.ways', { role: 'group', 'aria-label': '流派' });
    return el('section.hero', {}, this.bust,
      el('div.name', {}, this.title, el('div.card-id', {}, el('div.line', {}, this.role, this.feeds), this.say), el('div.looks', {}, el('div.pick', {}, ...this.jobs), el('span.hard', {}, '上手難度', ...this.pips))),
      el('div.moves', {}, this.ways, el('div.tiles', {}, ...this.keys), this.about));
  }
  buildSide() {
    this.code = el('b.n'); this.codeBox = el('button.code', { type: 'button', title: '按一下複製', onclick: () => this.copy() }, el('span', {}, '房間代碼'), this.code);
    this.seats = Array.from({ length: SEATS }, () => el('li.seat')); this.levels = Object.entries(HARD).map(([id, h]) => el('button', { type: 'button', onclick: () => { this.app.sound('tick'); this.link.hard(id); } }, h.name));
    this.go = el('button.btn.main', { type: 'button', onclick: () => this.press() });
    return el('section.side', {},
      el('header', {}, el('button.btn.small', { type: 'button', onclick: () => { this.app.sound('click'); this.app.leave(); } }, '離開'), this.codeBox),
      el('ul.seats', {}, ...this.seats),
      el('footer', {}, el('div.level', {}, el('span', {}, '難度'), el('div.pick', {}, ...this.levels)), this.go));
  }
  buildFaces() {
    this.faces = HERO_IDS.map(id => el('button.face', { type: 'button', 'aria-label': HEROES[id].name, style: { '--tone': HEROES[id].color }, onclick: () => this.choose(id) }, el('span.cut', {}, facePic(id)), el('em', {}, HEROES[id].name), el('i.owner')));
    return el('nav.faces', { 'aria-label': '選角色' }, ...this.faces);
  }

  // 換一位來看：流派用上次走的那條，說明先寫流派
  turn(id, style = lastWays()[id]) { this.look = id; this.style = this.key = (STYLES[id].find(s => s.id === style) ?? STYLES[id][0]).id; }
  choose(id) { localStorage.setItem(LAST, id); this.turn(id); this.app.sound('pick'); this.app.audio.greet(id); this.link.pick(id, this.style); this.paint(true); }
  chooseWay(id) { if (this.style === id) return; const was = this.style; localStorage.setItem(WAYS, JSON.stringify({ ...lastWays(), [this.look]: id })); this.turn(this.look, id); this.app.sound('pick'); this.link.pick(this.look, id); this.paint(false); SKILL.forEach((key, i) => { if (STYLE[was].skills?.[key] || STYLE[id].skills?.[key]) replay(this.keys[i], 'pop'); }); }
  pickKey(key) { if (this.key === key) return; this.key = key; this.paintKit(); }
  async copy() { const { code } = this.room; try { await navigator.clipboard.writeText(code); this.app.toast('代碼複製好了。'); } catch { this.app.toast(`代碼是 ${code}，念給朋友聽就好。`); } } // 用區網網址開的時候，瀏覽器不給剪貼簿
  press() { this.app.sound('ready'); if (this.host) this.link.go(); else this.link.ready(!this.mine.ready); }
  get room() { return this.link.room; }
  get mine() { return this.room.seats.find(s => s?.id === this.link.me); }
  get host() { return this.room.host === this.link.me; }

  show(on) {
    flag(this.root, 'off', !on); if (!on) return;
    const { mine } = this; if (mine?.hero) this.turn(mine.hero, mine.style); else if (mine) { this.turn(this.suggest()); this.link.pick(this.look, this.style); }
    this.paint(true);
  }
  // 進房間先幫忙選好：上次用的，被別人選走就找一個沒人用的
  suggest() { const who = id => this.room.seats.find(s => s?.hero === id), last = localStorage.getItem(LAST); return HERO_IDS.includes(last) && (who(last)?.bot ?? true) ? last : HERO_IDS.find(id => !who(id)) ?? HERO_IDS[0]; }
  // 房間有變就重畫位子
  update() {
    const { room, host, mine } = this; if (!mine) return;
    flag(this.codeBox, 'off', !!this.link.local); text(this.code, room.code);
    room.seats.forEach((s, i) => this.seats[i].replaceChildren(...this.seat(s, i)));
    room.seats.forEach((s, i) => { flag(this.seats[i], 'me', s && s === mine); flag(this.seats[i], 'empty', !s); flag(this.seats[i], 'away', s && !s.here); css(this.seats[i], '--tone', HEROES[s?.hero]?.color ?? '#343950'); });
    Object.keys(HARD).forEach((id, i) => { flag(this.levels[i], 'on', room.hard === id); this.levels[i].disabled = !host; });
    HERO_IDS.forEach((id, i) => { const s = room.seats.find(x => x?.hero === id); flag(this.faces[i], 'taken', s && !s.bot && s !== mine); flag(this.faces[i], 'mine', s && s === mine); text(this.faces[i].lastChild, s ? s === mine ? '你' : s.bot ? '電腦' : s.name : ''); });
    const wait = room.seats.filter(s => s && !s.bot && s !== mine && !s.ready).length;
    text(this.go, !mine.hero ? '先選一個角色' : host ? wait ? `還有 ${wait} 個人沒好` : '開打' : mine.ready ? '等房主開打' : '準備好了');
    this.go.disabled = !mine.hero || host && wait > 0; flag(this.go, 'main', !mine.ready || host); this.go.title = host && wait ? '等太久的話，滑鼠移到他的位子上，可以先請他離開' : '';
  }
  seat(s, i) {
    if (!s) return this.host ? [el('button.add', { type: 'button', onclick: () => { this.app.sound('tick'); this.link.bot(); } }, '加一個電腦隊友')] : [el('span.add', {}, '空位')];
    const state = s.bot ? '電腦' : s.id === this.room.host ? '房主' : s.ready ? '準備好了' : '還在選';
    return [el('span.cut', {}, s.hero ? facePic(s.hero) : badgePic('bag')), el('b' + (s.name.length > SHORT ? '.long' : ''), {}, s.name), s.style ? el('i', {}, STYLE[s.style].name) : null, el('small' + (!s.bot && s.ready ? '.ok' : ''), {}, state), this.host && s !== this.mine && (s.bot || !s.ready) ? el('button.kick', { type: 'button', 'aria-label': `移走${s.name}`, onclick: () => { this.app.sound('tick'); this.link.kick(i); } }, s.bot ? '移走' : '請他離開') : null].filter(Boolean);
  }

  paint(fresh) {
    const h = HEROES[this.look];
    css(this.root, '--tone', h.color); this.bust.src = bustURL(this.look, this.job); if (fresh) { replay(this.bust, 'in'); replay(this.back, 'in'); }
    text(this.title, h.name); const who = { type: this.look, style: this.style }; text(this.role, this.job ? h.job : STYLE[this.style].basic ? farOf(who) ? '遠程普攻' : '近戰普攻' : h.role); this.feeds.replaceChildren(...feeds(who).map(k => el('span', {}, glyph(k), STAT[k]))); text(this.say, h.say); this.pips.forEach((p, i) => flag(p, 'on', i < h.hard)); this.jobs.forEach((b, i) => flag(b, 'on', this.job === !!i));
    this.ways.replaceChildren(...STYLES[this.look].map(s => wayCard(s, { className: 'way' + (s.id === this.style ? ' on' : ''), 'aria-pressed': s.id === this.style, onclick: () => this.chooseWay(s.id), onpointerenter: () => this.pickKey(s.id), onfocus: () => this.pickKey(s.id) })));
    this.keys.forEach((k, i) => k.replaceChildren(el('span.cut', {}, skillPic(this.look, SKILL[i], this.style)), el('b.n', {}, i ? SKILL[i].toUpperCase() : '')));
    this.paintKit(); this.update();
  }
  paintKit() { this.keys.forEach((k, i) => flag(k, 'on', SKILL[i] === this.key)); const { look: type, style, job, key } = this; this.about.replaceChildren(...(STYLE[key] ? styleTip(key, job) : skillTip({ type, style, job }, key, null)).filter(x => x && !x.classList.contains('nums'))); }
}
