// 一局結束。贏了：晨光從她身邊往外掃，怪一隻隻化成光點，大家也化成光飛回去，鏡頭跟著滑回床邊、一路推到她臉前面；她睜開一隻眼、打個哈欠，再伸懶腰醒過來，花瓣噴出來，鏡頭拉開，大家一起跳。
// 輸了：燈一盞盞熄掉，大家低頭站好，只剩她身上有光。
import { HERO_IDS } from '../sim/heroes.js';
import { FX, FX2, spread, TAU } from './fx/kit.js';
import { motes, stay } from './fx/parts.js';
import { PAUSE } from './snooze.js';

const { cos, hypot, max, min, PI, random, sin } = Math, OUT = .35, RING = 6.5, DEEP = 4.9, FAR = 60, MANY = 5; // 圍在床邊的圈多寬、往前站多遠；晨光掃多遠；超過幾個人就照橫的平均分開站
const SWEEP = { at: .1, speed: 34 }, NEAR = 34; // 晨光多久後開始往外掃、每秒掃多遠；多遠以內的怪才需要灑光點
// 鏡頭：在原地停多久、花多久滑回床邊。最後停在多遠、看哪裡、放低多少。arrive：大家什麼時候站到床邊
// 贏：推到她臉前面（face：看哪裡、多近，停下來以後再慢慢靠近多少），第幾秒睜眼、第幾秒伸懶腰、花多久拉開。時間對著 assets/audio/cues.mp3 裡〈天亮〉那一段的小節
// 輸：第幾秒開始推近、推多久
const SHOT = { win: { hold: .95, glide: 1.4, face: { x: -.7, z: -2.1, dist: 15, creep: 1.6 }, wake: 2.72, cheer: 3.82, back: 2.5, dist: 21.6, x: 0, z: -.4, tilt: -.15, arrive: 1.72 }, lose: { hold: .25, glide: 1.1, push: 1.4, close: 4.6, dist: 21, x: 0, z: 1.7, tilt: -.05, arrive: .6 } };
export const FACE = [-1.7, 4.6, 0, 2.2]; // 女神的臉在哪裡、多大：這附近不飄葉子和花瓣，提示的牌子也會讓開
const CLEAR = { x: 0, y: 1, z: 4.6, r: 8.5, over: 1.1 }; // 贏了以後，整排人的臉前面都不要飄葉子：中心、多大、花幾秒擴到這麼大
const GLIDE = { at: .78, step: .045, out: .3, in: .34, high: 1.7, arc: 3.4, drops: 220 }; // 化成光飛回床邊：第幾秒開始、一個接一個隔多久、變成光要多久、從光裡出來要多久、飄多高、飛的時候拱多高、每秒灑幾顆光點
const HOME = { dist: 25, z: 2.6 }, PETAL = [[1.25, .5, .72], [1.3, .95, .45], [.62, .8, 1.35], [1.2, .55, .3]], GOLD = [1.35, 1.02, .55];
const SORRY = { corgi: 10, mira: 10, zhuge: 9, luna: 9, xigua: 11 }; // 反省時擺哪一張
const mix = (a, b, k) => a + (b - a) * k, glide = k => { const t = min(1, max(0, k)); return t * t * t * (t * (t * 6 - 15) + 10); };

// 第 i 個人站哪裡。人少時照角度排成半圈；人多時左右平均分開，兩邊的人才不會疊在一起
function place(i, n) {
  if (n <= MANY) { const g = PI * (1 - (i + .5) / n); return [cos(g) * RING, 1.9 + sin(g) * DEEP]; }
  const k = (2 * i + 1) / n - 1; return [k * (RING + (n - MANY) * .7), 1.9 + Math.sqrt(1 - k * k) * DEEP];
}

export class Finale {
  constructor(show, sim, win) {
    const { focus, dist } = show.stage, n = sim.heroes.length, shot = { ...(win ? SHOT.win : SHOT.lose) };
    Object.assign(this, { show, win, shot, t: win && show.nap.slap ? -PAUSE : 0, drop: 0, dawn: 0, wave: 0, dark: new Set(), from: { x: focus.x, z: focus.z, dist } }); for (const l of show.props.lights) delete l.offAt;
    if (n > MANY) shot.dist += (n - MANY) * .7; // 人多就退遠一點，兩邊的才不會被切掉
    this.crew = sim.heroes.map((u, i) => {
      const [x, z] = place(i, n), a = show.actors.get(u), still = u.type === 'xigua', cheer = HERO_IDS.indexOf(u.type) * 2 + (u.job ? 1 : 0), more = { cheer, look: SORRY[u.type] ?? 0, still, win, beat: i * .41, tempo: 1.62 + (i * .618 % 1) * .34 };
      return { a, up: !u.gone, here: false, off: GLIDE.at + i * GLIDE.step, at: shot.arrive + i * .03, spot: { x, z, face: x > .3 ? -1 : 1, ...more } };
    });
  }
  // 最後那一掌拍完，才真的開始
  begin() {
    const { show, win, crew } = this; this.begun = true; if (!win) { show.stage.shake(.55); show.kit.light(0, 3.4, 15, [2.6, .7, .4], 1.1); return; }
    crew.forEach(({ a, up, spot }, i) => { if (up) a.spot = { ...spot, x: a.x, z: a.z, face: a.face, since: show.time + .2 + i * .09, off: show.time + GLIDE.at + i * GLIDE.step }; }); show.kit.light(0, 3.4, 22, [1, .76, .45], 1.4); // 先在原地跳
  }
  // 輸的時候，燈從她身邊往外一盞一盞熄掉
  out(lamp) {
    if (this.win) return false; const [x, z] = lamp.at, when = lamp.offAt ??= OUT + hypot(x, z) * .045 + random() * .25, off = this.t > when;
    if (off && !this.dark.has(lamp)) { this.dark.add(lamp); this.show.kit.sparks(x, z, 7, { h: 3, color: [1, .7, .3], speed: [1, 4] }); }
    return off;
  }
  // 她現在的表情：贏的時候先繼續睡，鏡頭靠近了才睜開一隻眼
  get face() { const { t, win, shot } = this; return !win ? 'angry' : t < shot.wake ? 'sleep' : t < shot.cheer ? 'wake' : 'happy'; }
  camera(stage) { if (this.win) this.closer(stage); else this.sorry(stage); }
  closer(stage) {
    const { t, shot, from } = this, { face } = shot, there = shot.hold + shot.glide, near = glide((t - shot.hold) / shot.glide), creep = glide((t - there + .4) / (shot.cheer - there + .4)), back = glide(min(1, max(0, (t - shot.cheer) / shot.back)) ** .62);
    stage.look(mix(mix(from.x, face.x, near), shot.x, back), mix(mix(from.z, face.z, near), shot.z, back)); stage.distGoal = mix(mix(from.dist, face.dist, near) - face.creep * creep, shot.dist, back); stage.tilt = shot.tilt * back;
  }
  sorry(stage) {
    const { t, shot, from } = this, back = glide((t - shot.hold) / shot.glide), push = glide((t - shot.push) / shot.close);
    stage.look(mix(from.x, shot.x * push, back), mix(from.z, mix(HOME.z, shot.z, push), back)); stage.distGoal = mix(mix(from.dist, HOME.dist, back), shot.dist, push); stage.tilt = shot.tilt * push;
  }
  // real：真的過了多久（停格的時候時間變慢，但是音樂不會等）
  frame(dt, real = dt) {
    this.t += real; const { show, win, shot } = this; if (this.t < 0) return; if (!this.begun) this.begin();
    if (!win) show.scene.gloom = min(1, max(0, (this.t - .25) / 1.5));
    for (const c of this.crew) { if (win && c.up && !c.flew && this.t > c.off + GLIDE.out * .7) this.fly(c); if (c.flew && !c.here) this.comet(c, dt); if (!c.here && this.t > c.at) this.arrive(c); }
    if (!win) return; const k = glide((this.t - shot.arrive) / CLEAR.over), [x, y, z, r] = FACE; show.scene.motes.face.value.set(mix(x, CLEAR.x, k), mix(y, CLEAR.y, k), mix(z, CLEAR.z, k), mix(r, CLEAR.r, k));
    this.sweep(dt); this.dawn = min(1, this.dawn + dt * .55); show.stage.post.final.uDawn.value = this.dawn * this.dawn * (3 - 2 * this.dawn); this.rain(dt);
    if (this.t > shot.cheer && !this.burst) { this.burst = true; this.cheer(); }
  }
  // 整個人已經是光了：炸成一把光點，往床那邊飛
  fly(c) {
    c.flew = this.t; c.from = [c.a.x, c.a.z]; c.drip = 0; const { kit } = this.show, { x, z, lift } = c.a, l = hypot(x, z) || 1, h = 1.4 + lift + GLIDE.high * .6;
    kit.sparks(x, z, 18, { h, dir: [-x / l, -z / l], arc: .7, speed: [9, 24], up: [1, 6], g: 1, drag: 1.2, size: [.24, .05], long: 5, color: GOLD, life: [.45, .9] }); motes(kit, x, z, 12, { r: .7, h: h - .8, up: [.6, 3], size: [.24, .5], color: GOLD, life: [.5, 1], delay: .1 }); kit.face(FX.twinkle, x, z, { h, near: 1.6, size: [2.4, 4.6], color: GOLD, life: .3, fadeOut: .7 });
  }
  // 飛在路上：一顆光球拖著一串光點，先慢後快再慢
  comet(c, dt) {
    const { kit, vfx } = this.show, k = min(1, (this.t - c.flew) / (c.at - c.flew)), p = k * k * (3 - 2 * k), x = mix(c.from[0], c.spot.x, p), z = mix(c.from[1], c.spot.z, p), h = 1.9 + sin(k * PI) * GLIDE.arc, big = min(1, k * 6, .35 + (1 - k) * 4), at = kit.at(x, z, h, .8);
    stay.face(kit, FX.glow, x, z, { h, near: .8, size: 4.8 * big, color: GOLD, alpha: .8 }); stay.face(kit, FX.twinkle, x, z, { h, near: 1, size: 3.5 * big, rot: this.t * 4, color: [1.6, 1.35, .9] });
    for (c.drip += dt * GLIDE.drops; c.drip > 1; c.drip--) vfx.add({ look: FX.twinkle, x: at.x + spread(-.3, .3), y: at.y + spread(-.3, .3), z: at.z + spread(-.2, .2), vx: spread(-.8, .8), vy: spread(-1.6, .5), vz: spread(-.5, .5), size: [spread(.4, 1), .08], color: GOLD, life: spread(.45, 1), fadeOut: .6 });
  }
  arrive(c) {
    c.here = true; const { x, z } = c.spot; c.spot.born = this.win ? this.show.time : undefined; c.spot.since = this.show.time + (this.shot.cheer ?? 0) - this.t; Object.assign(c.a, { spot: c.spot, dead: null, swing: null, trail: null, mount: null, speed: 0, lift: 0, flash: 0, squash: -.2, x, z });
    if (this.win) motes(this.show.kit, x, z, 8, { r: .9, up: [1.5, 4], size: [.2, .45], life: [.5, 1.1] }); else this.show.kit.dust(x, z, 7, { speed: 2.2 });
  }
  // 晨光掃過去：碰到的怪慢慢浮起來、變成光點散掉
  sweep(dt) {
    if (this.t < SWEEP.at || this.wave > FAR) return; const { show } = this, { kit, actors, stage } = show; this.wave += dt * SWEEP.speed; const k = 1 - this.wave / FAR;
    if (k > 0) { stay.flat(kit, FX.ring, 0, 1.2, { r: this.wave, round: false, color: GOLD, alpha: .9 * k }); stay.flat(kit, FX.ring, 0, 1.2, { r: this.wave * .9, round: false, color: [1.2, .8, .5], alpha: .35 * k }); }
    for (const a of actors.map.values()) {
      if (a.u.kind === 'hero' || a.dead || a.asleep || a.dawn !== undefined || hypot(a.x, a.z) > this.wave) continue; a.dawn = 0;
      if (hypot(a.x - stage.focus.x, a.z - stage.focus.z) < NEAR) motes(kit, a.x, a.z, 7 + Math.round(a.size * 2.5), { r: a.size * .34, h: a.size * .2, up: [1.4, 4.6], size: [.22, .5], color: GOLD, life: [.6, 1.5], delay: .45 });
    }
  }
  // 伸懶腰的那一刻：床後面噴出花瓣和金粉
  cheer() {
    const { kit, vfx } = this.show; kit.light(0, -4.5, 13, [1.5, 1.1, .6], 1.2); kit.flat(FX.ring, 0, 1.2, { round: false, size: [6, 26], color: GOLD, life: .9, alpha: .8 });
    for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, gold = i % 3 === 0, grain = gold ? spread(.3, .7) : spread(.3, .52); vfx.add({ look: gold ? FX2.flare : 'blossom', x: s * spread(3, 4.6), y: spread(1, 2.4), z: spread(-2.2, -.6), vx: s * spread(.4, 6.5), vy: spread(7, 14.5), vz: spread(-1, 4), g: 9, drag: .7, size: [grain, grain * .9], wide: spread(.6, 1), rot: random() * TAU, spin: spread(-6, 6), life: spread(1.6, 2.8), color: gold ? GOLD : PETAL[random() * PETAL.length | 0], glow: gold ? 1 : .35, fadeOut: .3 }); }
  }
  // 灑花瓣
  rain(dt) {
    if (this.t < 1) return;
    for (this.drop += dt * 40; this.drop > 1; this.drop--) { const grain = spread(.26, .5), x = spread(-13, 13); if (Math.abs(x - FACE[0]) < FACE[3]) continue; this.show.vfx.add({ look: random() < .22 ? FX2.flare : 'blossom', x, y: spread(6, 10), z: spread(-7, 8), vx: spread(-1.2, .4), vy: spread(-2.6, -1.5), vz: spread(-.4, .4), size: [grain, grain], wide: spread(.6, 1), rot: random() * TAU, spin: spread(-4, 4), life: spread(3, 4.4), color: PETAL[random() * PETAL.length | 0], glow: .35, fadeIn: .1, fadeOut: .2, floor: true }); }
  }
}
// 站在床邊的樣子。贏了：一蹲、一跳，跳起來時換成歡呼那張；第一下大家一起跳，之後各跳各的
export function photo(spot, out, time) {
  out.face = spot.face; out.lean = 0; out.breath = spot.beat; posed(spot, out, time); if (spot.off !== undefined) turned(out, (time - spot.off) / GLIDE.out, 1); if (spot.born !== undefined) turned(out, 1 - (time - spot.born) / GLIDE.in, .7); return out;
}
// 變成光：k 從 0 到 1 是越來越亮、越飄越高，最後只剩光。high：飄多高（比例）
function turned(out, k, high) {
  if (k <= 0) return; const p = min(1, k), white = min(1, p * 1.9); out.tone = [1.2, .82, .38, white * white * (3 - 2 * white) * .97]; out.lift += GLIDE.high * high * p * p; out.squash -= .22 * p * p; out.seen *= 1 - max(0, (p - .62) / .38);
}
function posed(spot, out, time) {
  if (!spot.win) { out.cell = spot.look; out.squash = .05 + sin(time * 1.3 + spot.beat * 5) * .015; out.lean = .05; out.tone = [.05, .07, .2, .22]; return out; }
  const t = (time - spot.since) * spot.tempo; if (t < 0) { out.squash = max(0, .12 + t * .8); return out; }
  const k = t % 2 - .06, up = k > 0 && k < 1 ? 4 * k * (1 - k) : 0, dip = k <= 0 ? .13 : k >= 1 && k < 1.3 ? .13 * sin((k - 1) / .3 * PI) : k > 1.7 ? .13 * (k - 1.7) / .24 : 0;
  out.lift += up * (spot.still ? .22 : .85); out.squash = dip - up * .03; out.lean = up * .03 * sin(t * 2); if (up > .05) { out.sheet = 'cheers'; out.cell = spot.cheer; }
  return out;
}
