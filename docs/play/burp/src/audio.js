// 音效與配樂：全部即時合成，沒有音檔。配樂是原創的 2-step 節奏，開面板會變悶，時間快到會變急。
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const BARS = [
  { root: 38, keys: [53, 57, 60, 64] }, { root: 43, keys: [53, 57, 59, 64] }, { root: 36, keys: [52, 55, 59, 62] }, { root: 33, keys: [49, 55, 60, 64] },
  { root: 38, keys: [53, 57, 60, 64] }, { root: 41, keys: [52, 57, 60, 64] }, { root: 34, keys: [50, 53, 57, 60] }, { root: 33, keys: [49, 55, 59, 64] },
];
const KICK = ['x.........x.....', 'x..x......x.....', 'x.........x..x..', 'x..x......x...x.'];
const BASS = [[0, 0, 2.6], [3, 0, 0.8], [6, 12, 1.4], [10, 7, 1.2], [13, 10, 0.8], [14, 12, 1.6]];
const STAB = [[0, 3.4], [6, 0.9], [11, 2.2]];
// 主旋律只在後四小節出現：[步, 音高, 長度]。
const HOOK = [[0, 74, 2], [3, 76, 1], [4, 77, 2], [7, 76, 1], [8, 74, 2], [11, 69, 3], [16, 72, 2], [19, 74, 1], [20, 76, 3], [26, 72, 2], [28, 69, 3], [32, 74, 2], [35, 76, 1], [36, 77, 2], [39, 81, 3], [44, 79, 1], [46, 77, 2], [48, 76, 5], [55, 73, 2], [58, 76, 1], [60, 69, 3]];

export function createBand(ac, out) {
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  noise.getChannelData(0).forEach((_, i, d) => { d[i] = Math.random() * 2 - 1; });
  const echo = ac.createDelay(1); echo.delayTime.value = 0.36;
  const again = ac.createGain(); again.gain.value = 0.34; echo.connect(again).connect(echo); echo.connect(out);
  const fade = (t, peak, len, to = out) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + len); g.connect(to); return g; };
  const osc = (type, freq, t, len, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); o.connect(to); o.start(t); o.stop(t + len + 0.03); return o; };
  const filter = (type, freq, q, to) => { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; f.connect(to); return f; };
  const hiss = (t, len, to) => { const s = ac.createBufferSource(); s.buffer = noise; s.connect(to); s.start(t, Math.random() * 0.8, len + 0.03); return s; };

  const kick = (t, v) => { osc('sine', 150, t, 0.26, fade(t, v, 0.26)).frequency.exponentialRampToValueAtTime(47, t + 0.09); };
  const snare = (t, v) => { hiss(t, 0.17, filter('bandpass', 2100, 0.7, fade(t, v, 0.17))); osc('triangle', 196, t, 0.09, fade(t, v * 0.7, 0.09)); };
  const hat = (t, v, len) => hiss(t, len, filter('highpass', 8200, 0.6, fade(t, v, len)));
  const bass = (t, note, len) => {
    const f = filter('lowpass', 200, 7, fade(t, 0.2, len)); f.frequency.setValueAtTime(980, t); f.frequency.exponentialRampToValueAtTime(190, t + Math.min(len, 0.22));
    osc('sawtooth', hz(note), t, len, f); osc('sine', hz(note), t, len, fade(t, 0.15, len));
  };
  // 電鋼琴：正弦波用另一個正弦波推，起音亮、尾音圓。
  const keys = (t, notes, len, v) => notes.forEach((n, i) => {
    const o = osc('sine', hz(n), t + i * 0.006, len, fade(t + i * 0.006, v, len)); const push = ac.createGain();
    push.gain.setValueAtTime(hz(n) * 1.5, t); push.gain.exponentialRampToValueAtTime(4, t + 0.24); push.connect(o.frequency); osc('sine', hz(n) * 2, t, len, push);
  });
  const lead = (t, note, len) => { const env = fade(t, 0.03, len); env.connect(echo); const f = filter('lowpass', 2300, 2, env); osc('square', hz(note), t, len, f); osc('sawtooth', hz(note) * 1.004, t, len, f); };

  return (i, t, step, rush) => {
    const bar = Math.floor(i / 16) % 16; const s = i % 16; const { root, keys: chord } = BARS[bar % 8]; const hooked = bar % 8 > 3;
    if (KICK[bar % 4][s] === 'x') kick(t, 0.52);
    if (s === 4 || s === 12) snare(t, 0.3); else if (s === 7 || s === 15) snare(t, 0.06);
    if (s % 4 === 2) hat(t, 0.11, 0.09); else if (rush || s % 2 || s % 8 === 0) hat(t, 0.035 + (s % 3) * 0.012, 0.035);
    BASS.forEach(([at, up, len]) => { if (at === s) bass(t, root + (up > 9 && root > 40 ? up - 12 : up), len * step); });
    STAB.forEach(([at, len]) => { if (at === s) keys(t, chord, len * step + 0.12, 0.042); });
    if (hooked) HOOK.forEach(([at, note, len]) => { if (at === i % 64) lead(t, note, len * step + 0.05); });
  };
}

/* ---------- 播放 ---------- */
let ctx = null; let muted = false; let main = null; let tone = null; let music = null; let rush = false;
export function unlockAudio() {
  const Ctx = window.AudioContext ?? window.webkitAudioContext;
  if (!ctx && Ctx) {
    ctx = new Ctx();
    main = ctx.createDynamicsCompressor(); main.threshold.value = -14; main.ratio.value = 4;
    const gain = ctx.createGain(); gain.gain.value = muted ? 0 : 0.8; main.connect(gain).connect(ctx.destination); main.volume = gain.gain;
    tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 18000; tone.connect(main);
  }
  ctx?.resume();
}
export function startMusic() {
  if (!ctx || music) return;
  const bus = ctx.createGain(); bus.gain.value = 0.9; bus.connect(tone);
  const band = createBand(ctx, bus); let i = 0; let next = ctx.currentTime + 0.1;
  music = setInterval(() => {
    if (next < ctx.currentTime - 1) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.3) {
      const step = 60 / (rush ? 138 : 124) / 4;
      band(i, next + (i % 2 ? step * 0.16 : 0), step, rush);
      i += 1; next += step;
    }
  }, 90);
}
let muffled = false;
export function tuneMusic({ muffle, hurry }) {
  rush = hurry;
  if (!tone || muffle === muffled) return;
  muffled = muffle; tone.frequency.setTargetAtTime(muffle ? 620 : 18000, ctx.currentTime, 0.12);
}
export const toggleMute = () => { muted = !muted; if (main) main.volume.value = muted ? 0 : 0.8; return muted; };

// 每個音：[頻率, 延遲, 長度, 波形, 音量, 滑到的頻率]。
const NOTES = {
  tap: [[880, 0, 0.05, 'square', 0.05, 1320]], coin: [[1568, 0, 0.07], [2093, 0.06, 0.2]], bad: [[220, 0, 0.16, 'sawtooth', 0.09, 150], [156, 0.13, 0.26, 'sawtooth', 0.09, 104]],
  call: [[784, 0, 0.2], [988, 0.16, 0.2], [1318, 0.32, 0.5]], good: [[740, 0, 0.08, 'square', 0.05], [988, 0.07, 0.08, 'square', 0.05], [1480, 0.14, 0.24, 'square', 0.05]],
  thud: [[130, 0, 0.18, 'sine', 0.45, 44]],
  horn: [[311, 0, 0.36, 'sawtooth', 0.08], [392, 0, 0.36, 'sawtooth', 0.08], [120, 0.02, 0.3, 'sine', 0.5, 38]],
  win: [[587, 0, 0.12, 'square', 0.05], [698, 0.1, 0.12, 'square', 0.05], [880, 0.2, 0.12, 'square', 0.05], [1175, 0.3, 0.6, 'square', 0.06], [1760, 0.3, 0.6, 'triangle', 0.08]],
};
// 濾過的雜訊：腳步是一小段悶響，轉場是一陣風。
let hissBuffer = null;
function hiss(len, from, to, peak) {
  if (!hissBuffer) { hissBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); hissBuffer.getChannelData(0).forEach((_, i, d) => { d[i] = Math.random() * 2 - 1; }); }
  const t = ctx.currentTime; const s = ctx.createBufferSource(); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
  s.buffer = hissBuffer; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f).connect(g).connect(main); s.start(t, Math.random() * 0.4, len);
}
export function play(name) {
  if (!ctx || muted) return;
  if (name === 'step') { hiss(0.055, 700 + Math.random() * 300, 300, 0.22); return; }
  if (name === 'wipe') { hiss(0.5, 500, 5200, 0.2); return; }
  if (name === 'thud') hiss(0.16, 420, 120, 0.5);
  NOTES[name].forEach(([freq, at, len, type = 'triangle', peak = 0.12, slide]) => {
    const o = ctx.createOscillator(); const g = ctx.createGain(); const t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(main); o.start(t); o.stop(t + len);
  });
}
