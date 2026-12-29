// 音效取樣機：整包音效一個檔，照時間表切段播。同一種聲音輪流用不同版本，音高和音量各差一點，連續聽才不會像機關槍。
import { BANK, SPACES } from './bank.js';

const PULSE = .05, MOST = 30; // 檔頭校正脈衝在第幾秒、同時最多幾個聲音
// 有音高的聲音不變調，才會和配樂同調
const TUNED = new Set('heal shield aegis rune proc star2 star3 levelup augment craft craft2 craft3 castHoly castStage riff riffbig closingBell crown chime arc loot ward cast lampOn revive recall arrive chestOpen guqin aria concert gong ping snooze'.split(' '));

// 不同瀏覽器解 MP3 時，檔頭的空白去不去掉不一定。量脈衝實際落在哪裡，整張時間表跟著移。
export function pulseShift(buffer) {
  const data = buffer.getChannelData(0), until = Math.min(data.length, Math.round(.16 * buffer.sampleRate)); let top = 0, at = 0;
  for (let i = 0; i < until; i++) if (Math.abs(data[i]) > top) { top = Math.abs(data[i]); at = i; }
  return top > .1 ? at / buffer.sampleRate - PULSE : 0;
}

export class Sampler {
  constructor(ac, mixer, buffer, shift) { Object.assign(this, { ac, mixer, buffer, shift, live: new Set(), last: new Map() }); }
  // 不連放同一個版本
  pick(name) {
    const n = BANK[name].length; if (n === 1) return 0;
    const before = this.last.get(name) ?? -1; let k = Math.floor(Math.random() * (n - (before >= 0 ? 1 : 0)));
    if (before >= 0 && k >= before) k++;
    this.last.set(name, k); return k;
  }
  // pan −1 左到 1 右；delay 幾秒後才響；dull 越遠越悶；wide 左右各放一個版本，像從四周圍上來（治療、護盾）
  play(name, { wide = false, ...o } = {}) {
    if (!wide) return this.one(name, o);
    const volume = (o.volume ?? 1) * .72;
    this.one(name, { ...o, volume, pan: .7, delay: (o.delay ?? 0) + .011 }); return this.one(name, { ...o, volume, pan: -.7 });
  }
  one(name, { volume = 1, pan = 0, rate = 1, delay = 0, skip = 0, bus = 'battle', take, wet = 1, dull = 0 } = {}) {
    const { ac, mixer } = this;
    if (ac.state !== 'running' || volume < .012) return null;
    if (!BANK[name]) { console.warn('沒有這個音效：' + name); return null; }
    const [offset, length] = BANK[name][take ?? this.pick(name)], loose = TUNED.has(name) ? 0 : bus === 'ui' ? .012 : .03;
    const source = ac.createBufferSource(), level = ac.createGain(), place = ac.createStereoPanner(), nodes = [source, level, place];
    source.buffer = this.buffer; source.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * loose);
    level.gain.value = volume * (bus === 'ui' ? 1 : 1 + (Math.random() * 2 - 1) * .09); place.pan.value = Math.max(-1, Math.min(1, pan));
    let head = source;
    if (dull > 0) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 14000 * (1 - dull) ** 2 + 900; f.Q.value = .4; source.connect(f); head = f; nodes.push(f); }
    head.connect(level).connect(place).connect(mixer.buses[bus]);
    SPACES[name]?.forEach((amount, k) => { if (!(amount * wet > 0)) return; const send = ac.createGain(); send.gain.value = amount * wet; place.connect(send).connect(mixer.spaces[k]); nodes.push(send); });
    const voice = { name, bus, source, level, volume, at: ac.currentTime + delay };
    source.onended = () => { this.live.delete(voice); for (const n of nodes) n.disconnect(); };
    source.start(voice.at, Math.max(0, offset + this.shift + skip), Math.max(.02, length + .02 - skip)); this.live.add(voice);
    if (this.live.size > MOST) this.fade([...this.live].sort((a, b) => a.volume - b.volume || a.at - b.at)[0], .03);
    return voice;
  }
  fade(voice, seconds) {
    if (!voice || !this.live.delete(voice)) return;
    const now = this.ac.currentTime, g = voice.level.gain;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + seconds); voice.source.stop(now + seconds + .01);
  }
  stop(bus, seconds = .1) { for (const v of [...this.live]) if (!bus || v.bus === bus) this.fade(v, seconds); }
  cut(name, seconds = .04) { for (const v of [...this.live]) if (v.name === name) this.fade(v, seconds); }
}
