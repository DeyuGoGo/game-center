// 耳朵：鏡頭看著哪裡就在哪裡聽。離得遠比較小聲、比較悶，太遠聽不到；同一類聲音太密就跳過幾個。
const NEAR = 10, FAR = 34, WIDE = 17, SIDE = .8, DEEP = 1.12, COOL = .45, CROWD = .055, THIN = .16; // THIN：越吵，別人的聲音放得越疏

export class Ears {
  constructor(sampler) { this.sampler = sampler; this.focus = { x: 0, z: 0 }; this.reset(); }
  reset() { this.lanes = new Map(); this.heat = 0; }
  get now() { return this.sampler.ac.currentTime; }
  frame(dt, focus) { this.focus = focus; this.heat *= Math.exp(-dt / COOL); }
  hear(x, z) {
    const dx = x - this.focus.x, d = Math.hypot(dx, (z - this.focus.z) * DEEP); if (d >= FAR) return null;
    const k = Math.max(0, (d - NEAR) / (FAR - NEAR));
    return { volume: (1 - k) ** 1.8, pan: Math.max(-1, Math.min(1, dx / WIDE)) * SIDE, dull: Math.min(.75, k * 1.15) };
  }
  thin(lane, gap) { return this.gate(lane, gap * (1 + this.heat * THIN)); }
  gate(lane, gap) { const t = this.now; if (t - (this.lanes.get(lane) ?? -9) < gap) return false; this.lanes.set(lane, t); return true; }
  // 一疊聲音在場上某個位置響起。mine：自己弄出來的，不受人多影響。
  layers(list, x, z, { volume = 1, rate = 1, delay = 0, mine = false, bus } = {}) {
    if (!list?.length) return null;
    const h = this.hear(x, z); if (!h) return null;
    const v = volume * h.volume * (mine ? 1 : 1 / (1 + this.heat * CROWD)); if (v < .02) return null;
    if (!mine) this.heat += 1;
    let voice = null;
    for (const [name, loud, late = 0, pitch = 1] of list) voice = this.sampler.play(name, { volume: v * loud, pan: h.pan, dull: h.dull, rate: rate * pitch, delay: delay + late, bus });
    return voice;
  }
  // 不管鏡頭在哪都要聽到的（自己升級、頭目登場）
  plain(list, { volume = 1, rate = 1, bus = 'ui' } = {}) { for (const [name, loud, late = 0, pitch = 1] of list) this.sampler.play(name, { volume: volume * loud, delay: late, rate: rate * pitch, bus }); }
}
