// 所有聲音從一次玩家操作啟動；場景切換或跳過時可立刻取消排程。
let ctx, master, noise, musicTimer;
let muted = false;
try { muted = localStorage.getItem('game9-muted') === 'yes'; } catch {}
export const isMuted = () => muted;

export function unlockAudio() {
  if (muted || !window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = .42;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * .25, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

export function toggleAudio() {
  muted = !muted;
  try { localStorage.setItem('game9-muted', muted ? 'yes' : 'no'); } catch {}
  if (!muted) unlockAudio();
  if (master) master.gain.setTargetAtTime(muted ? 0 : .42, ctx.currentTime, .012);
}

function voice(type, hz, ms, level, delay = 0, end = hz, group = master) {
  if (!ctx || muted || ctx.state !== 'running' || document.hidden) return;
  const at = ctx.currentTime + delay, until = at + ms / 1000;
  const env = ctx.createGain();
  env.gain.setValueAtTime(.0001, at);
  env.gain.exponentialRampToValueAtTime(level, at + .007);
  env.gain.exponentialRampToValueAtTime(.0001, until);
  env.connect(group);
  const hiss = type === 'noise';
  const source = hiss ? ctx.createBufferSource() : ctx.createOscillator();
  let filter;
  if (hiss) {
    source.buffer = noise;
    filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = hz; filter.Q.value = .8;
    source.connect(filter).connect(env);
  } else {
    source.type = type; source.frequency.setValueAtTime(hz, at);
    source.frequency.exponentialRampToValueAtTime(end, until);
    source.connect(env);
  }
  source.onended = () => { source.disconnect(); filter?.disconnect(); env.disconnect(); };
  source.start(at); source.stop(until);
}

export function sound(name) {
  switch (name) {
    case 'depart': case 'victory': case 'take':
      (name === 'depart' ? [220,330,440] : name === 'victory' ? [330,392,494,659] : [440,659,880]).forEach((hz,i) =>
        voice('sine',hz, name === 'victory' ? 770 : 420,.14,i*(name === 'victory' ? .145 : .072)));
      break;
    case 'guard':
      voice('noise',2400,80,.36); voice('triangle',680,185,.17,0,520);
      voice('sine',1460,230,.075,0,1260); voice('sine',154,85,.34,0,80); break;
    case 'bash':
      voice('noise',900,95,.44); voice('triangle',185,190,.43,0,48); voice('sine',890,145,.085); break;
    case 'draw': voice('noise',3000,95,.12); voice('sine',660,240,.09,.035); break;
    case 'heal': voice('sine',523,230,.09); voice('sine',784,250,.07,.065); break;
    case 'bolt': voice('sine',690,150,.11,0,290); break;
    case 'hit': voice('noise',1250,65,.24); voice('triangle',145,80,.20,0,65); break;
    case 'raise': voice('noise',2800,130,.15); voice('triangle',385,270,.11,0,575); break;
  }
}

let musicBus;
export function stopMusic() {
  clearInterval(musicTimer);
  if (musicBus) {
    const old = musicBus;
    old.gain.setTargetAtTime(.0001,ctx.currentTime,.04);
    setTimeout(() => old.disconnect(),300);
    musicBus = null;
  }
}
export function battleMusic() {
  stopMusic();
  let step = 0;
  const notes = [220,0,330,392,0,330,196,0,294,370,0,294,174.61,0,261.63,330,0,261.63,196,294,0,370,330,0];
  const tick = () => {
    const hz = notes[step];
    if (ctx && !musicBus) { musicBus = ctx.createGain(); musicBus.connect(master); }
    if (hz && musicBus) voice('sine',hz,620,.057,0,hz,musicBus);
    if (step % 6 === 0 && musicBus) voice('triangle',hz/2,1000,.059,0,hz/2,musicBus);
    step = (step + 1) % notes.length;
  };
  tick(); musicTimer = setInterval(tick,310);
}
