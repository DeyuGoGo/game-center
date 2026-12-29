// 聲音的總線：配樂、介面、戰鬥、人聲、環境各一路，共用兩個空間的殘響，最後過限幅。
// 招式響起時，配樂只在招式那一段頻率讓開一點；大招才整首退一步。
const LEVEL = { ui: 1.3, battle: 1.1, voice: 1.05, air: 1 }, WET = 1.25, EASE = .02;
// 拉桿 0～1 換成音量：耳朵聽起來才是平均變大
const CURVE = { music: v => 1.25 * v ** 1.6, sfx: v => 1.5 * v ** 1.4 };
const LIMIT = { threshold: -5, knee: 4, ratio: 16, attack: .002, release: .14 }, GLUE = { threshold: -20, knee: 10, ratio: 2.6, attack: .006, release: .16 };
const COURT = [.42, .62], VALLEY = [1.35, .5]; // [秒, 高頻消失得多快]：近處的院子、遠處的迴響

// 自製的空間：稀疏的反射，左右不同，高頻先消失
function impulse(ac, seconds, dark) {
  const rate = ac.sampleRate, length = Math.round(seconds * rate), buffer = ac.createBuffer(2, length, rate);
  for (const side of [0, 1]) {
    const data = buffer.getChannelData(side); let low = 0, power = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length, hit = Math.random() < .07 ? (Math.random() * 2 - 1) * Math.exp(-6.2 * t) : 0;
      low += (hit - low) * (1 - dark * (.55 + .45 * t)); data[i] = low; power += low * low;
    }
    const scale = .7 / Math.sqrt(power);
    for (let i = 0; i < length; i++) data[i] *= scale;
  }
  return buffer;
}
const squeeze = (ac, spec, to) => { const c = ac.createDynamicsCompressor(); for (const [k, v] of Object.entries(spec)) c[k].value = v; c.connect(to); return c; };

export class Mixer {
  constructor(ac, prefs) {
    this.ac = ac; this.eased = 0;
    this.out = squeeze(ac, LIMIT, ac.destination);
    this.faders = { music: this.gain(CURVE.music(prefs.music), this.out), sfx: this.gain(CURVE.sfx(prefs.sfx), this.out) };
    this.step = this.gain(1, this.faders.music);
    this.music = ac.createBiquadFilter(); this.music.type = 'peaking'; this.music.frequency.value = 2900; this.music.Q.value = .55; this.music.gain.value = 0; this.music.connect(this.step);
    const { sfx } = this.faders, glue = squeeze(ac, GLUE, sfx);
    this.buses = { ui: this.gain(LEVEL.ui, sfx), battle: this.gain(LEVEL.battle, glue), voice: this.gain(LEVEL.voice, sfx), air: this.gain(LEVEL.air, sfx) };
    this.spaces = [COURT, VALLEY].map(([seconds, dark]) => { const c = ac.createConvolver(); c.normalize = false; c.buffer = impulse(ac, seconds, dark); c.connect(this.gain(WET, sfx)); return c; });
  }
  gain(value, to) { const g = this.ac.createGain(); g.gain.value = value; g.connect(to); return g; }
  set(key, v) { this.faders[key].gain.setTargetAtTime(CURVE[key](v), this.ac.currentTime, EASE); }
  // 配樂讓位 hold 秒：dip 是中高頻降幾分貝，push 是整首降幾分貝
  duck(hold, dip = 3, push = 0) {
    const now = this.ac.currentTime, end = now + hold;
    if (end < this.eased && !push) return;
    this.eased = Math.max(this.eased, end);
    const a = this.music.gain, b = this.step.gain;
    a.cancelScheduledValues(now); a.setTargetAtTime(-dip, now, .012); a.setTargetAtTime(0, this.eased, .2);
    if (push) { b.cancelScheduledValues(now); b.setTargetAtTime(10 ** (-push / 20), now, .03); b.setTargetAtTime(1, end, .3); }
  }
}
