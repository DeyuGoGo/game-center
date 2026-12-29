// 合成音效（Web Audio），不需要外部音檔。
let ctx = null, master = null, noiseBuf = null;

export function initAudio() {
  if (ctx) return;
  try {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (err) {
    console.warn('音效無法啟用', err);
    ctx = null;
  }
}

export function setVolume(v) { if (master) master.gain.value = v; }

function env(node, t, a, peak, decay) {
  node.gain.setValueAtTime(0.0001, t);
  node.gain.exponentialRampToValueAtTime(peak, t + a);
  node.gain.exponentialRampToValueAtTime(0.0001, t + a + decay);
}

function noise(t, dur, freq, q, peak, type = 'bandpass', vol = 1) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf;
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  env(g, t, 0.004, peak * vol, dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5, dur + 0.05);
}

function tone(t, dur, f0, f1, peak, type = 'sine', vol = 1) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, 0.005, peak * vol, dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const SOUNDS = {
  hit: (t, v) => { noise(t, 0.08, 1800, 1.2, 0.5, 'bandpass', v); tone(t, 0.07, 220, 90, 0.25, 'triangle', v); },
  heavy: (t, v) => { noise(t, 0.16, 900, 0.9, 0.8, 'bandpass', v); tone(t, 0.18, 160, 50, 0.5, 'triangle', v); },
  crit: (t, v) => { noise(t, 0.12, 3200, 2, 0.6, 'bandpass', v); tone(t, 0.2, 900, 200, 0.3, 'sawtooth', v); },
  bow: (t, v) => { noise(t, 0.12, 2400, 4, 0.25, 'bandpass', v); tone(t, 0.08, 500, 260, 0.12, 'triangle', v); },
  arrowHit: (t, v) => noise(t, 0.05, 2600, 3, 0.25, 'bandpass', v),
  bolt: (t, v) => { tone(t, 0.25, 620, 180, 0.25, 'sawtooth', v); noise(t, 0.2, 1200, 1, 0.3, 'lowpass', v); },
  thunder: (t, v) => { noise(t, 0.05, 6000, 0.6, 0.9, 'highpass', v); noise(t + 0.02, 0.9, 260, 0.7, 1.0, 'lowpass', v); tone(t, 0.5, 90, 35, 0.6, 'sine', v); },
  zap: (t, v) => { noise(t, 0.18, 4200, 3, 0.5, 'bandpass', v); tone(t, 0.15, 1400, 400, 0.15, 'square', v); },
  fire: (t, v) => { noise(t, 0.4, 700, 0.6, 0.6, 'lowpass', v); tone(t, 0.3, 300, 120, 0.2, 'sawtooth', v); },
  quake: (t, v) => { noise(t, 0.6, 180, 0.8, 1.0, 'lowpass', v); tone(t, 0.4, 70, 30, 0.8, 'sine', v); },
  chain: (t, v) => { for (let i = 0; i < 6; i++) noise(t + i * 0.035, 0.03, 5000, 6, 0.25, 'bandpass', v); },
  swoosh: (t, v) => noise(t, 0.22, 1500, 0.8, 0.5, 'bandpass', v),
  coin: (t, v) => { tone(t, 0.09, 1900, 1900, 0.15, 'square', v * 0.6); tone(t + 0.07, 0.18, 2500, 2500, 0.15, 'square', v * 0.6); },
  levelup: (t, v) => { [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.08, 0.35, f, f, 0.22, 'triangle', v)); },
  death: (t, v) => { tone(t, 0.6, 300, 60, 0.4, 'sawtooth', v); noise(t, 0.5, 400, 0.6, 0.4, 'lowpass', v); },
  collapse: (t, v) => { noise(t, 1.6, 140, 0.6, 1, 'lowpass', v); noise(t + 0.1, 1.2, 900, 0.5, 0.5, 'bandpass', v); tone(t, 1.2, 60, 25, 0.8, 'sine', v); },
  buy: (t, v) => { tone(t, 0.08, 880, 880, 0.18, 'triangle', v); tone(t + 0.06, 0.12, 1320, 1320, 0.18, 'triangle', v); },
  error: (t, v) => tone(t, 0.18, 180, 160, 0.25, 'square', v),
  click: (t, v) => tone(t, 0.04, 1200, 900, 0.12, 'triangle', v),
  cast: (t, v) => { tone(t, 0.3, 300, 900, 0.18, 'sine', v); noise(t, 0.25, 2000, 1, 0.2, 'bandpass', v); },
  teleport: (t, v) => { tone(t, 0.8, 200, 1200, 0.2, 'sine', v); tone(t, 0.8, 300, 1800, 0.12, 'triangle', v); },
  horn: (t, v) => { tone(t, 1.1, 196, 196, 0.25, 'sawtooth', v * 0.7); tone(t, 1.1, 294, 294, 0.18, 'sawtooth', v * 0.7); },
};

let lastPlay = {};
export function play(name, volume = 1) {
  if (!ctx || !SOUNDS[name] || volume <= 0.02) return;
  const now = ctx.currentTime;
  if (lastPlay[name] && now - lastPlay[name] < 0.03) return;
  lastPlay[name] = now;
  SOUNDS[name](now, Math.min(1, volume));
}

export function resumeAudio() { if (ctx?.state === 'suspended') ctx.resume(); }
