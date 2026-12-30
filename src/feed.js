// 螢幕上的畫面：一支八格的影片給整排，站到某一台前面再換成那台自己的清楚版。兩支時間軸一樣，換的時候看不出來。
import { nap, take } from './again.js';
import { Screens } from './shop/screens.js';
const video = () => Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' });
const size = v => { v.width = v.videoWidth; v.height = v.videoHeight; };   // three 讀的是這兩個，影片預設是 0
// 每換一格就叫一次；舊瀏覽器沒有這個功能，改看播放時間有沒有動
const watch = (v, call) => { let dead = false, last = -1; const ready = () => v.readyState > 1 && v.videoWidth > 0; const step = v.requestVideoFrameCallback ? () => { if (dead) return; if (ready()) call(); v.requestVideoFrameCallback(step); } : () => { if (dead) return; if (ready() && v.currentTime !== last) { last = v.currentTime; call(); } requestAnimationFrame(step); }; v.requestVideoFrameCallback ? v.requestVideoFrameCallback(step) : step(); return () => { dead = true; }; };
const picture = async url => { const at = URL.createObjectURL(await (await take(url)).blob()), i = new Image(); i.src = at; try { await i.decode(); } finally { URL.revokeObjectURL(at); } return Screens.texture(i); };

export class Feed {
  // small：手機用小支的影片；saving：省流量，只放靜止畫面；onBlock：瀏覽器不給自動播
  constructor(base, shop, { small = false, saving = false, onBlock = () => {} } = {}) { Object.assign(this, { base, shop, saving, onBlock }); this.tail = small ? '-s.mp4' : '.mp4'; this.crt = shop.mat.crt.uniforms; this.mix = this.goal = this.turn = 0; this.want = null; this.stopped = true; this.fresh = false; }
  async still() { this.shop.setAtlas(await picture(`${this.base}atlas.webp`)); this.fresh = true; }
  async play(v) { try { await v.play(); } catch (e) { if (e.name === 'NotAllowedError' && !this.stopped) { this.stop(true); this.onBlock(); } } }
  // 影片漏掉也再抓幾次，都抓不到才算壞
  retry(v, lost) { let n = 0; v.addEventListener('loadeddata', () => { n = 0; }); v.addEventListener('error', () => { if (!v.src) return; if (n > 3) return lost?.(); const src = v.src; nap(n++).then(() => { if (!v.error || v.src !== src) return; v.load(); if (!this.stopped) this.play(v); }); }); }
  // 開始放；第一次按下去才會去抓影片
  start() {
    this.stopped = false; if (!this.row) { const v = this.row = video(); this.near = video(); this.retry(v, () => { this.broken = true; }); this.retry(this.near); v.src = `${this.base}atlas${this.tail}`;
      watch(v, () => { if (!this.live) { size(v); this.live = Screens.texture(v); this.shop.setAtlas(this.live); this.want = null; } this.live.needsUpdate = true; this.shop.fresh = true; this.fresh = true; }); }
    if (this.near.paused && !this.near.src) this.near.load();   // 手機要在按下去的當下先碰過，之後才准自己播
    this.play(this.row); if (this.near.src && this.shown) this.play(this.near);
  }
  stop(yes) { if (!yes) return this.start(); this.stopped = true; this.row?.pause(); this.near?.pause(); }
  // 站到第 i 台前面（null = 離開）
  focus(i, id) {
    if (this.want === id) return; this.want = id; clearTimeout(this.wait); this.goal = 0; if (!id) return; const turn = ++this.turn;
    this.wait = setTimeout(() => this.live && !this.broken ? this.moving(i, id, turn) : this.frozen(i, id, turn), 160);
  }
  show(t, i, id) { const old = this.crt.uClear.value; if (old?.isTexture && old !== this.live && old !== this.shop.atlas) old.dispose(); this.crt.uClear.value = t; this.crt.uFocus.value = i; this.fresh = true; if (this.want === id) this.goal = 1; }
  async frozen(i, id, turn) { this.shown = false; try { const t = await picture(`${this.base}${id}.webp`); if (turn === this.turn) this.show(t, i, id); else t.dispose(); } catch { /* 沒有清楚版就用整排那張 */ } }
  moving(i, id, turn) {
    const v = this.near; this.off?.(); this.off = null; v.pause(); this.shown = true; v.src = `${this.base}${id}${this.tail}`;
    v.onloadeddata = () => { if (turn !== this.turn) return; v.onloadeddata = null; v.currentTime = (this.row.currentTime + (this.stopped ? 0 : .06)) % (v.duration || 12); if (!this.stopped) this.play(v); let on = null;
      this.off = watch(v, () => { if (turn !== this.turn || v.seeking) return; if (!on) { size(v); on = Screens.texture(v); this.show(on, i, id); } on.needsUpdate = true; this.fresh = true; if (this.want === id) this.goal = 1; }); };
  }
  tick(dt) { if (this.mix !== this.goal) { const s = dt / .35; this.mix = this.mix < this.goal ? Math.min(this.goal, this.mix + s) : Math.max(this.goal, this.mix - s); this.crt.uClearMix.value = this.mix; this.fresh = true; }
    const n = this.near; if (n && this.shown && this.mix === 1 && !n.paused) { let d = this.row.currentTime - n.currentTime; const L = n.duration || 12; if (d > L / 2) d -= L; if (d < -L / 2) d += L; n.playbackRate = Math.abs(d) > .5 ? 1 : 1 + Math.max(-.06, Math.min(.06, d)); if (Math.abs(d) > .5) n.currentTime = this.row.currentTime; } }
}
