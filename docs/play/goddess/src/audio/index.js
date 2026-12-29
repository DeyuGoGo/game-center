// 聲音的總入口。檔案一開始就載完；瀏覽器要等玩家點一下才准出聲，所以點了才接上喇叭。
import { Mixer } from './mixer.js';
import { Sampler, pulseShift } from './sampler.js';
import { Bgm, TRACKS } from './bgm.js';
import { Ears } from './ears.js';
import { BattleSound } from './battle.js';
import { BANK } from './bank.js';
import { HELLO } from './skills.js';

const RATE = 48000, FILES = ['sfx', 'night', ...TRACKS], WAR_AT = 8, NIGHT = { len: 24, head: .3, title: .1, game: .055 };
// 介面的聲音：[音效, 音量, 音高]
const UI = { click: ['tap', .9], tick: ['tick', .7], pick: ['place', .9], ready: ['lock', .9], buy: ['buy', .6], sell: ['sell', .6], no: ['error', .45], rank: ['rune', .5], open: ['sheet', .9], close: ['sheet', .7, .92], ping: ['ping', .7], alarm: ['danger', .8] };

export class Audio {
  constructor() { this.prefs = { music: .6, sfx: .8 }; this.files = null; this.ac = null; }
  async load() {
    const ctx = new OfflineAudioContext(2, 1, RATE);
    const get = async name => { const r = await fetch(new URL(`../../assets/audio/${name}.mp3`, import.meta.url)); if (!r.ok) throw new Error(`${name}.mp3 ${r.status}`); return [name, await ctx.decodeAudioData(await r.arrayBuffer())]; };
    try { this.files = Object.fromEntries(await Promise.all(FILES.map(get))); } catch (e) { console.warn('聲音載入失敗，這次先不出聲：', e); }
  }
  // 玩家點了畫面。切到別的分頁時先停住。
  unlock() {
    if (!this.files) return;
    if (!this.ac) { this.build(); document.addEventListener('visibilitychange', () => { if (document.hidden) this.ac.suspend(); else this.ac.resume(); }); }
    if (this.ac.state !== 'running') this.ac.resume().catch(() => {});
  }
  build() {
    const ac = this.ac = new AudioContext({ latencyHint: 'interactive' }), shift = pulseShift(this.files.sfx);
    this.mixer = new Mixer(ac, this.prefs); this.sampler = new Sampler(ac, this.mixer, this.files.sfx, shift); this.bgm = new Bgm(ac, this.mixer, this.files, shift);
    this.ears = new Ears(this.sampler); this.battle = new BattleSound(this.ears, this.bgm, this.mixer);
    const air = ac.createBufferSource(), from = NIGHT.head + shift; air.buffer = this.files.night; air.loop = true; air.loopStart = from; air.loopEnd = from + NIGHT.len; this.air = this.mixer.gain(0, this.mixer.buses.air); air.connect(this.air); air.start(0, from);
  }
  set(key, v) { this.prefs = { ...this.prefs, [key]: v }; this.mixer?.set(key, v); }
  play(name) { const [sound, volume, rate] = UI[name] ?? [name, .8]; this.sampler?.play(sound, { volume, rate, bus: 'ui' }); }
  // 選到這位角色時打個招呼
  greet(hero) { if (!this.sampler) return; this.sampler.stop('voice', .06); const line = `say_${hero}`, list = HELLO[hero] ?? (BANK[line] ? [[line, .8]] : []); for (const [name, volume, delay = 0] of list) this.sampler.play(name, { volume, delay: delay + .05, bus: 'voice' }); }
  on(e, w, me) { this.battle?.on(e, w, me); }
  music(screen) { if (screen === 'game') this.battle?.reset(); else this.sampler?.stop('battle', .4); }
  ending(win) { if (!this.bgm) return; this.sampler.stop('battle', .6); this.bgm.want(null); this.bgm.cue(win ? 'dawn' : 'woken'); if (win) this.sampler.play('birds', { volume: .8, delay: 1.2, bus: 'air' }); }

  frame(dt, app) {
    if (this.ac?.state !== 'running') return;
    const w = app.screen === 'game' ? app.play.world : null; this.tune(w, app); this.bgm.frame();
    this.ears.frame(dt, w ? app.show.stage.focus : { x: 0, z: 0 }); if (w && !app.link?.paused) this.battle.frame(dt, w, app.play.me);
    const calm = w ? NIGHT.game : NIGHT.title; if (calm !== this.calm) { this.calm = calm; this.air.gain.setTargetAtTime(calm, this.ac.currentTime, .8); }
  }
  // 現在該放哪一首
  tune(w, app) {
    if (w?.over) { this.bgm.want(null); return; }
    if (!w) { this.bgm.want('lull', { slow: true, level: app.screen === 'result' ? .8 : 1 }); return; }
    const boss = w.foes.some(f => f.boss && !f.gone); this.bgm.want(boss ? 'boss' : w.wave >= WAR_AT ? 'war' : 'watch', { level: app.link?.paused ? .4 : 1 });
  }
}
