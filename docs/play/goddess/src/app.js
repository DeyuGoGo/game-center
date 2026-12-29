// 進入點：把圖一次載完，之後在開頭、選角、遊戲、結算之間切換。
import { LoadingManager } from '../vendor/three.module.min.js';
import { Show } from './view/show.js';
import { TWO_LOOKS } from './view/poses.js';
import { mapShot } from './view/mapshot.js';
import { HERO_IDS } from './sim/heroes.js';
import { FOES } from './sim/foe-types.js';
import { Backdrop } from './backdrop.js';
import { Play } from './play.js';
import { Audio } from './audio/index.js';
import { LocalLink, RemoteLink, lastSeat } from './net/links.js';
import { bustURL } from './ui/icons.js';
import { Title } from './ui/title.js';
import { RoomScreen } from './ui/room.js';
import { Result } from './ui/result.js';
import { goFull } from './ui/fullscreen.js';
import { helpBody, settingsBody, sheet } from './ui/menu.js';
import { el } from './ui/dom.js';

const PREFS = 'await-goddess-prefs', DEFAULTS = { music: .6, sfx: .8, quality: 'high', shake: true, cast: 'hold' }, PIXELS = { high: 3.6e6, mid: 2.2e6, low: 1.25e6 }, SLOW = 1 / 42, FAST = 1 / 57, LEAST = .5, REVEAL = 850;
const UNITS = [...HERO_IDS.flatMap(h => [[`${h}-1`, 6], [`${h}-3`, 6]]), ...Object.entries(FOES).map(([id, f]) => [id, f.tier === 1 ? 120 : f.tier === 2 ? 60 : f.tier === 3 ? 30 : 4]), ...[...TWO_LOOKS].map(id => [`${id}-b`, 120]), ['cheers', 8], ['ammo', 80], ['objects', 40], ['objects-b', 80], ['objects-c', 16], ['melon', 48], ['news', 90], ['clouds', 60], ['stars', 24], ['chest', 6], ['shelf', 2], ['books', 16], ['pages', 16], ['clock-nap', 2], ['hand', 2]];
const PICTURES = ['skills', 'styles', 'faces', 'items', 'books', 'badges', 'goddess', 'logo'].map(n => `assets/ui/${n}.webp`);
const store = { read: () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS)) }; } catch { return { ...DEFAULTS }; } }, write: v => localStorage.setItem(PREFS, JSON.stringify(v)) };
const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`載不到 ${src}`)); i.src = src; });

class App {
  constructor() {
    this.canvas = document.getElementById('c'); this.prefs = store.read(); this.audio = new Audio(); this.screen = 'load'; this.link = null; this.budget = 1; this.calm = 0; this.kept = [];
    this.cover = document.getElementById('loading'); this.manager = new LoadingManager(); this.manager.onProgress = (_, done, all) => { this.cover.style.setProperty('--k', Math.min(1, done / Math.max(all, 330)).toFixed(3)); };
    this.show = new Show(this.canvas, document.getElementById('ink'), this.manager); this.show.stage.shaking = this.prefs.shake ? 1 : 0; for (const k of ['music', 'sfx']) this.audio.set(k, this.prefs[k]);
  }
  async load() {
    const done = new Promise(ok => { this.manager.onLoad = ok; }), pictures = [...PICTURES, ...HERO_IDS.flatMap(h => [bustURL(h, false), bustURL(h, true)])];
    const [, images] = await Promise.all([this.show.load(UNITS), Promise.all(pictures.map(picture)), this.audio.load(), document.fonts.load('20px Anton'), document.fonts.load('20px GameSans', '女神')]);
    await done; this.kept = images; // 留著，瀏覽器才不會把解好的圖丟掉
    this.warm(); this.build(); this.enter('title'); const seat = lastSeat(); this.reveal(!seat);
    if (seat) this.connect(new RemoteLink(this.title.who, { again: seat }));
  }
  // 載完了：載入時的大標誌直接滑到標題的位置，不要兩個標誌疊在一起淡出淡入
  reveal(slide) {
    const big = this.cover.querySelector('img'), logo = this.title.logo; this.cover.classList.add(slide ? 'slide' : 'done');
    const end = () => { clearTimeout(timer); for (const e of ['pointerdown', 'keydown']) removeEventListener(e, end, true); logo.style.visibility = ''; this.cover.remove(); }, timer = setTimeout(end, REVEAL); // 還在滑就按了按鈕：立刻定位，標誌才不會蓋在打開的面板上
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, end, true); if (!slide) return;
    this.title.root.classList.add('first'); logo.style.visibility = 'hidden'; const a = big.getBoundingClientRect(), b = logo.getBoundingClientRect();
    big.style.transform = `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / a.width})`;
  }
  // 先把圖送進顯示卡，第一次出現時才不會卡一下
  warm() { const { stage, cast, goddess } = this.show; for (const t of Object.values(cast.troupes)) for (const m of t.textures) stage.r.initTexture(m); for (const pair of Object.values(goddess.faces)) for (const m of pair) stage.r.initTexture(m); }
  build() {
    this.backdrop = new Backdrop(this.show); this.title = new Title(this); this.rooms = new RoomScreen(this); this.play = new Play(this); this.result = new Result(this); this.backdrop.enter(); this.frame(1 / 60, [640, 360, 1]); this.play.mapShot = mapShot(this.show.scene); // 先畫一格，影子圖才準備好
    document.body.append(this.title.root, this.rooms.root, this.play.root, this.result.root); for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => this.audio.unlock());
  }
  enter(name) {
    if (name === 'result') this.play.rest(); else { this.result.hide(); if (name !== 'game' && (this.screen === 'game' || this.screen === 'result')) this.play.end(); } if (name === 'title') this.backdrop.enter();
    this.screen = name; this.title.show(name === 'title'); this.rooms.show(name === 'room'); this.audio.music(name); document.body.dataset.screen = name;
  }

  // ── 從按鈕來的 ──
  host() { this.connect(new RemoteLink(this.title.who, { make: true })); }
  join(code) { this.connect(new RemoteLink(this.title.who, { code })); }
  solo() { this.connect(new LocalLink(this.title.who || '你')); }
  leave() { this.link?.leave(); this.link = null; this.lost(null); this.enter('title'); }
  again() { if (this.link?.room?.state === 'lobby') { this.enter('room'); return; } this.link?.end(); this.waiting = true; if (this.link?.local) this.enter('room'); }
  full(on) { goFull(on).catch(() => this.toast('這個瀏覽器不讓網頁放大到全螢幕。', 'bad')); }
  settings() { this.popup('設定', settingsBody(this)); }
  help() { this.popup('怎麼玩', helpBody()); }
  // 開頭畫面的小視窗：一次只開一個，Esc、點外面、按「好」都能關，關掉後回到原本的按鈕
  popup(title, body) {
    this.closePopup?.(); const from = document.activeElement, esc = e => { if (e.key !== 'Escape') return; e.preventDefault(); this.closePopup(); };
    const ok = el('button.btn.main', { type: 'button', onclick: () => { this.sound('click'); this.closePopup(); } }, '好'), node = sheet(title, el('div', {}, body, el('div', { style: { 'margin-top': '2rem' } }, ok)), () => this.closePopup());
    this.closePopup = () => { this.closePopup = null; removeEventListener('keydown', esc); node.remove(); from?.focus?.({ preventScroll: true }); };
    document.body.append(node); addEventListener('keydown', esc); ok.focus({ preventScroll: true });
  }
  set(key, v) { this.prefs = { ...this.prefs, [key]: v }; store.write(this.prefs); if (key === 'music' || key === 'sfx') this.audio.set(key, v); if (key === 'shake') this.show.stage.shaking = v ? 1 : 0; if (key === 'quality') this.budget = 1; }
  sound(name) { this.audio.play(name); }
  toast(what, tone = '') { document.querySelector('.toast')?.remove(); const t = el('div.toast.plate' + (tone ? '.' + tone : ''), { role: 'alert' }, what); document.body.append(t); setTimeout(() => t.remove(), 3400); }

  // ── 連線 ──
  connect(link) {
    this.link?.leave(); this.link = link; const mine = run => (...a) => { if (this.link === link) run(...a); };
    link.on = {
      room: mine(room => { if (this.screen === 'title') this.enter('room'); else if (this.screen === 'result' && room.state === 'lobby' && this.waiting) this.enter('room'); this.waiting = this.waiting && this.screen === 'result'; if (this.screen === 'room') this.rooms.update(); }),
      start: mine(info => { this.play.begin(info, link); this.enter('game'); }), turn: mine(m => this.play.session?.feed(m)), say: mine(m => this.play.heard(m)),
      pause: mine(({ by }) => { link.paused = !!by; if (!link.local) this.lost(by ? `${by} 按了暫停` : null, '大家繼續', () => link.pause(false)); }), lost: mine(n => { if (n > 1 || this.screen === 'game') this.lost('斷線了，正在接回去…'); }), back: mine(() => this.lost(null)),
      gone: mine(out => { this.link = null; this.lost(null); if (this.screen !== 'title') { this.toast(out ? '房主先請你離開了，想回來再輸入一次代碼。' : '房間已經關了。'); this.enter('title'); } }), err: mine(text => { this.toast(text, 'bad'); if (this.screen === 'title') this.link = null; }), drift: mine(({ n }) => console.warn(`第 ${n} 拍跟別人算得不一樣`)),
    };
    link.open();
  }
  lost(what, label, act) { this.block?.remove(); this.block = null; if (what) { this.block = el('div.lost', { role: 'alert' }, el('div.plate', {}, el('p', {}, what), label && el('button.btn.main', { type: 'button', onclick: () => { this.sound('click'); act(); } }, label))); document.body.append(this.block); } }
  finish(w, me) { this.result.show(w, me, this.link?.local || this.link?.room.host === this.link?.me); this.enter('result'); }

  // ── 每一格 ──
  run() { let last = performance.now(); const loop = now => { requestAnimationFrame(loop); const real = Math.max(0, now - last) / 1000; last = now; /* 慢的電腦第一格會拿到比開始還早的時間 */ this.tune(real); this.frame(Math.min(.05, real)); }; requestAnimationFrame(loop); }
  frame(dt, size = null) {
    if (!this.backdrop) return;
    const [w, h, ratio] = size ?? [innerWidth, innerHeight, Math.min(devicePixelRatio, Math.sqrt(PIXELS[this.prefs.quality] * this.budget / (innerWidth * innerHeight)))]; this.show.size(w, h, ratio, Math.min(2, devicePixelRatio));
    if (this.screen === 'game') this.play.frame(dt); else if (this.screen === 'result') this.play.linger(dt); else if (this.screen !== 'room') this.backdrop.frame(dt);
    this.audio.frame(dt, this);
  }
  // 電腦跑不動時自動把畫面解析度降一點，跑得動再慢慢加回來
  tune(dt) { if (dt > .2) return; this.pace = (this.pace ?? dt) * .96 + dt * .04; this.calm += dt; if (this.calm < 1.5) return; if (this.pace > SLOW && this.budget > LEAST) { this.budget = Math.max(LEAST, this.budget * .82); this.calm = 0; } else if (this.pace < FAST && this.budget < 1 && this.calm > 12) { this.budget = Math.min(1, this.budget * 1.12); this.calm = 0; } }
}
const app = window.app = new App();
app.load().then(() => { if (!new URLSearchParams(location.search).has('film')) app.run(); window.ready = true; }).catch(e => { console.error(e); app.cover.querySelector('p').textContent = `載入失敗：${e.message}。重新整理再試一次。`; });
