// 配樂：四首會一直循環的曲子，加上六段短句。換曲子等到下一個小節的第一拍，兩首疊一下接過去。
const HEAD = .3, DOWN = .25; // 檔案裡循環從第幾秒開始；循環開始後幾秒才是第一拍（鼓前面的滾奏在這一段）
const LOOPS = { // 長度和一小節幾秒都是譜面算出來的（tools/music）
  lull: { len: 86.15385, bar: 3.07692 }, watch: { len: 68.57144, bar: 2.14286 }, war: { len: 78.9041, bar: 1.64384 }, boss: { len: 51.2, bar: 1.6 },
};
// 短句：[起點, 長度, 第一拍之前有幾秒, 幾秒後可以接下一首]
const CUES = { dawn: [.05, 14.22, .62, 13.4], woken: [14.42, 8.8, .6, 7.4], horn: [23.37, 3.03, .03, 3], bossin: [26.55, 4.43, .03, 4.267], jobup: [31.13, 3.52, .12, 3.4], clear: [34.8, 4.43, .03, 4.267] };
const LEAD = .06, CROSS = .7, SOON = .12;
export const TRACKS = [...Object.keys(LOOPS), 'cues'];

export class Bgm {
  constructor(ac, mixer, buffers, shift) { Object.assign(this, { ac, mixer, buffers, shift, now: null, hold: 0, wanted: null }); }
  // 想聽哪一首。level 是比平常大或小多少。
  want(name, { level = 1, slow = false } = {}) {
    if (this.wanted === name && this.level === level) return;
    if (this.wanted === name && this.now) { this.level = level; this.now.gain.gain.setTargetAtTime(level, this.ac.currentTime, .8); return; }
    this.wanted = name; this.level = level; this.slow = slow;
    if (!name) this.drop(this.ac.currentTime, slow ? 2 : .5);
  }
  nextBar(from) { const { name, zero } = this.now, { bar } = LOOPS[name]; return zero + Math.ceil((from - zero) / bar - 1e-4) * bar; }
  drop(at, fade) { const n = this.now; if (!n) return; this.now = null; const g = n.gain.gain; g.cancelScheduledValues(at); g.setTargetAtTime(0, at, fade / 3); n.source.stop(at + fade * 2); }
  start(name, at) {
    const { ac } = this, { len } = LOOPS[name], source = ac.createBufferSource(), gain = this.mixer.gain(0, this.mixer.music), from = HEAD + this.shift + DOWN;
    source.buffer = this.buffers[name]; source.loop = true; source.loopStart = HEAD + this.shift; source.loopEnd = HEAD + this.shift + len; source.connect(gain);
    source.start(at - LEAD, from - LEAD); gain.gain.setValueAtTime(0, at - LEAD); gain.gain.linearRampToValueAtTime(this.level, at - LEAD * .2);
    source.onended = () => { source.disconnect(); gain.disconnect(); }; this.now = { name, source, gain, zero: at };
  }
  // 每一格看一下：要換曲子就排在下一個小節
  frame() {
    const t = this.ac.currentTime, { wanted, now } = this;
    if (this.ac.state !== 'running' || !wanted || now?.name === wanted || t < this.hold - SOON) return;
    const at = Math.max(t + LEAD + .02, this.hold > t ? this.hold : now ? this.nextBar(t + SOON) : t + SOON);
    this.drop(at, this.slow ? 2.4 : CROSS); this.start(wanted, at);
  }
  // 短句。over：疊在正在放的曲子上面（曲子先小聲）；不然就把曲子收掉，放完才接下一首。
  cue(name, { over = false, volume = 1 } = {}) {
    if (this.ac.state !== 'running') return;
    const { ac } = this, [start, length, pre, next] = CUES[name], source = ac.createBufferSource(), gain = this.mixer.gain(volume, over ? this.mixer.faders.music : this.mixer.music), at = ac.currentTime + .03;
    source.buffer = this.buffers.cues; source.connect(gain); source.start(at, start + this.shift, length); source.onended = () => { source.disconnect(); gain.disconnect(); };
    if (over) { this.mixer.duck(length * .8, 0, 9); return; }
    this.cutCue(.3); this.playing = { source, gain }; this.drop(ac.currentTime, .5); this.hold = at + pre + next;
  }
  cutCue(fade) { const p = this.playing; if (!p) return; this.playing = null; const t = this.ac.currentTime; p.gain.gain.setTargetAtTime(0, t, fade / 3); try { p.source.stop(t + fade * 2); } catch { /* 已經放完了 */ } this.hold = 0; }
}
