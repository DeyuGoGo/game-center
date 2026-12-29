// 睡著的時候頭上飄 Z：女神，和賴床的鬧鐘。
// 鬧鐘腳邊有一圈，站進來的人越多，女神的手從天上伸得越快；條滿了就一掌拍下去。前兩次牠會再嚇醒，第三次才真的睡著。
import { PRESS, PRESS_R } from '../sim/clock.js';
import { FX, look } from './fx/kit.js';
import { motes } from './fx/parts.js';
import { footing } from './land.js';
import { flash } from './light.js';
import { MARK } from './marks.js';
import { SLOPE } from './screen.js';
import { WATER } from './stage.js';

const GOLD = [1, .62, .14], WARM = [1.35, 1, .5], HEAD = { x: -.9, z: 2.6, h: 5.9 }, SLOW = 2.3; // HEAD：女神的頭上方；SLOW：她多久飄一個
const { cos, exp, hypot, max, min, PI, sin } = Math, mix = (a, b, k) => a + (b - a) * k, soft = k => { const t = min(1, max(0, k)); return t * t * (3 - 2 * t); };
const SHEET = 'clock-nap', POSE = { nap: 0, flat: 1, wake: 2, sound: 3 }; // 賴床、被按扁、嚇醒、睡熟
const PLOP = .2; // 站不住之後幾秒坐下去
// 手：多大、從多高伸下來、停在牠頭上多高、拍下去之前往上收多少、按到底時多高、放開後往上收多遠
const HAND = { size: 9, high: 12, near: 6.9, wind: 1.7, low: 4.5, away: 9 };
// 拍下去之後第幾秒：碰到、手抬起來、手不見了、牠嚇醒、跳完。最後一次手多按一下，不會再醒
const SLAP = { hit: .075, off: .40, gone: .72, up: .62, end: 1.05 }, LAST = { ...SLAP, off: .8, gone: 1.5, up: 99, end: 99 };
const RING = { wide: 3.4, more: .36, deep: 3.8, low: .7, far: 1 }; // 大家圍著牠站的半圈：多寬、每多一個人再寬多少、多深、往下挪多少；離圈子多遠以內的人才算進來
const HUSH = { nod: 1.1, least: .4, from: .35, over: .3, stay: .3, in: 9, out: 4 }; // 剛睡著時全部讓開幾秒、之後至少讓開多少、按到幾成又全部讓開（從 from 開始、過 over 讓完）、手抬起來以後再留幾秒、讓開和回來多快
export const PAUSE = .6, HIT = SLAP.hit, AWAKE = SLAP.up; // 最後一次按下去之後，隔幾秒天才亮。拍到、嚇醒的時間給字和聲音對

export class Nap {
  constructor(show) { this.show = show; this.reset(); }
  reset() { Object.assign(this, { a: null, slap: null, seats: null, seen: 0, lift: HAND.high, sat: -9, gap: 0, dozeAt: -9, dreamAt: -9, quiet: 0 }); }

  // ── 規則那邊發生的事 ──
  nod(a, since = this.show.time) { Object.assign(this, { a, sat: since, sit: false, slap: null, seen: 0, lift: HAND.high }); a.swing = null; this.settle(a); }
  // 按下去了。last：第三次
  press(a, last) { this.slap = { t: 0, a, last, at: last ? LAST : SLAP, from: this.lift, x: a.x, z: a.z, face: a.face }; a.asleep = last; this.show.overlay.hush(); }
  // 沒按到：手散掉，牠直接嚇醒
  miss(a) { this.show.overlay.hush(); this.slap = { t: SLAP.up, a, at: SLAP, from: this.lift, x: a.x, z: a.z, missed: true }; }

  // ── 鬧鐘的姿勢 ── 回傳 true：這一格照這裡的
  pose(a, out, time) {
    const { slap } = this; if (a !== this.a || !slap && !a.u.snooze) return false; if (slap?.face) out.face = slap.face; out.lift = max(out.lift, WATER + .02 - a.y); // 坐在水池裡的時候坐在水面上：整隻壓在金色的圈上，下半身不要染成水色
    out.breath = -1; out.lean = 0; const breathe = sin(time * 1.7), t = slap?.t ?? 0, { hit, off, up, end } = slap?.at ?? SLAP;
    if (!slap || t < hit) { this.slump(out, time - this.sat, breathe); return true; }
    out.sheet = SHEET;
    if (t < off) { const p = t - hit; out.cell = POSE.flat; out.squash = .2 * exp(-p * 11) * cos(p * 34); return true; }
    if (t < up) { const p = t - off; out.cell = slap.last ? POSE.sound : POSE.nap; out.squash = -.17 * exp(-p * 8) * cos(p * 24) + breathe * .025; if (!slap.last) out.dx += p > .1 ? sin(t * 95) * .05 : 0; return true; } // 再睡一下，開始發抖
    if (t > end) return false;
    const p = (t - up) / (end - up); out.cell = POSE.wake; out.lift += sin(p * PI) * 1.5; out.squash = -.14 * (1 - p); out.glow = .9 * (1 - p); out.dx += sin(t * 80) * .06; return true;
  }
  // 先晃兩下，再一屁股坐下去
  slump(out, t, breathe) {
    if (t < PLOP) { out.cell = 7; out.lean = -.1 - t * .8; return; }
    const p = t - PLOP; out.sheet = SHEET; out.cell = POSE.nap; out.squash = .26 * exp(-p * 8) * cos(p * 25) + .03 + breathe * .035; out.lean = sin(p * .85) * .025;
  }
  // 被按住、還沒嚇醒之前，牠待在原地；嚇醒跳起來時才回到規則裡的位置
  hold(a, x, z) { const s = this.slap; if (s?.a !== a) return [x, z]; const k = 1 - soft((s.t - s.at.up) / (s.at.end - s.at.up)); return [mix(x, s.x, k), mix(z, s.z, k)]; }

  // 隊友圍成半圈，才看得到牠睡著、被按扁的樣子，也分得出誰是誰（只有畫面，規則裡的位置不變）。自己站哪就是哪：離自己最近的位子空下來，其他人照現在的左右順序分
  settle(a) {
    const { sim, me } = this.show, n = sim.heroes.length, wide = RING.wide + n * RING.more, arc = Array.from({ length: 65 }, (_, i) => ({ x: a.x - cos(PI * i / 64) * wide, z: a.z + RING.low + sin(PI * i / 64) * RING.deep }));
    let long = 0; const run = arc.map((p, i) => long += i ? hypot(p.x - arc[i - 1].x, (p.z - arc[i - 1].z) * SLOPE) : 0), spots = Array.from({ length: n }, (_, i) => arc[run.findIndex(l => l >= long * (i + .5) / n)]); // 照畫面上看到的距離平均分，兩頭的人才不會疊在一起
    const far = p => hypot(p.x - me.x, p.z - me.z), mine = spots.reduce((b, p) => far(p) < far(b) ? p : b), rest = spots.filter(p => p !== mine); this.seats = new Map(sim.heroes.filter(u => u !== me).sort((p, q) => p.x - q.x).map((u, i) => [u.id, rest[i]]));
  }
  seat(u) { const { a, slap } = this; return a && !u.dash && (a.u.snooze || slap && slap.t < slap.at.up) && hypot(u.x - a.x, u.z - a.z) < PRESS_R + RING.far ? this.seats?.get(u.id) : null; }

  // ── 每一格 ──
  frame(sim, dt) {
    this.dream(); this.soften(dt); const f = sim.clock && sim.byId[sim.clock]; if (f?.snooze && this.a?.u !== f) { this.nod(this.show.actors.get(f), -9); this.sit = true; } // 中途加入：牠已經在睡了
    const { a, slap } = this, z = a?.u.snooze; if (!a) return;
    if (this.sat + PLOP < this.show.time && !this.sit) { this.sit = true; this.show.kit.dust(a.x, a.z, 14, { r: 1.8, size: [.9, 2.2], speed: 4 }); this.show.kit.shake(.3, a.x, a.z); }
    if (slap) { this.slapping(slap, dt); return; } if (!z || a.u.gone) return;
    const k = min(1, z.press / PRESS); this.circle(a, k, 1); this.offer(a, sim, k, dt);
    if (this.show.time - this.dozeAt > .62) { this.dozeAt = this.show.time; this.show.overlay.snore(a.x + 1.3, a.z, 5, 30); }
    const goal = mix(HAND.high, HAND.near, soft(k / .72)) + HAND.wind * soft((k - .76) / .24); this.lift += (goal - this.lift) * (1 - exp(-dt * 16)); this.seen += (min(1, k * 6) - this.seen) * (1 - exp(-dt * 9));
    this.hand(a, 0, this.lift + sin(this.show.time * 2.4) * .14, this.seen, { light: max(0, 1 - k * 1.5), turn: sin(this.show.time * 1.9) * .03 + soft((k - .76) / .24) * .16, squash: -.03 * soft((k - .76) / .24) });
  }
  // 牠剛睡著、手快拍下來的時候，大家的特效、分身、血條、數字先讓開，看得清楚牠的臉和那一掌。quiet：讓開多少，0～1
  soften(dt) {
    const { a, slap } = this, z = a?.u.snooze, want = slap ? +(!slap.missed && slap.t < slap.at.off + HUSH.stay) : z ? this.show.time - this.sat < HUSH.nod ? 1 : max(HUSH.least, soft((z.press / PRESS - HUSH.from) / HUSH.over)) : 0; this.quiet += (want - this.quiet) * (1 - exp(-dt * (want > this.quiet ? HUSH.in : HUSH.out)));
  }
  // 女神睡得好好的才飄，皺眉、翻身、生氣時停下來
  dream() { const { show } = this; if (show.finale || show.goddess.turn || show.goddess.face !== 'sleep' || show.time - this.dreamAt < SLOW) return; this.dreamAt = show.time; show.overlay.snore(HEAD.x, HEAD.z, HEAD.h, 22); }
  circle(a, k, show) {
    const { marks, time } = this.show, y = footing(a.x, a.z), beat = .5 + .5 * sin(time * 7);
    marks.put(MARK.disc, a.x, y + .02, a.z, PRESS_R, PRESS_R, 0, GOLD, (.75 + beat * .25) * show, k, true); if (show === 1) marks.put(MARK.click, a.x, y + .03, a.z, PRESS_R * 1.35, PRESS_R * 1.35, 0, GOLD, .9, time * .9 % 1, true);
  }
  // 站進來的人，各送一點光上去給那隻手
  offer(a, sim, k, dt) {
    this.gap -= dt; if (this.gap > 0 || k <= 0) return; this.gap = .055; const { kit, actors, vfx } = this.show, life = .46;
    for (const u of sim.heroes) {
      const h = !u.gone && hypot(u.x - a.x, u.z - a.z) < PRESS_R + .2 && actors.map.get(u.id); if (!h) continue;
      const p = kit.at(h.x, h.z, 1.4, .5), q = kit.at(a.x + (Math.random() - .5) * 3, a.z, this.lift + 1.6, .6); vfx.add({ look: FX.twinkle, x: p.x, y: p.y, z: p.z, vx: (q.x - p.x) / life, vy: (q.y - p.y) / life, vz: (q.z - p.z) / life, size: [.62, .2], color: WARM, life, fadeIn: .15, fadeOut: .25 });
    }
  }
  // 手從女神那一邊伸過來。light：還有多少是光，沒有全部成形
  hand(a, cell, lift, seen, { light = 0, turn = 0, squash = 0 } = {}) {
    if (seen < .02) return; const { kit } = this.show, side = a.x > 0 ? -1 : 1, x = a.x + side * .5;
    kit.prop('hand', cell, x, a.z, { solid: true, size: HAND.size, lift, seen, squash, face: side, turn: turn * side, ahead: .5, glow: .1 + light * .4, tone: [1.3, .95, .42, light * .5] });
    flash(a.x, footing(a.x, a.z) + lift * .7, a.z + 1.4, 9, WARM.map(v => v * seen * .8), .05);
  }
  slapping(s, dt) {
    const { a, at } = s; s.t += dt; const { t } = s;
    if (s.missed) { this.seen = max(0, this.seen - dt * 4); this.hand(a, 0, this.lift += dt * 5, this.seen, { light: 1 }); if (t > at.end) this.slap = null; return; }
    if (t < at.hit) { const k = t / at.hit; this.circle({ x: s.x, z: s.z }, 1, .99); this.hand({ x: s.x, z: s.z }, 0, mix(s.from, HAND.low, k * k), max(this.seen, .9), { squash: -.1 * k }); return; }
    if (!s.done) { s.done = true; this.smack(s); }
    const p = t - at.hit, up = soft((t - at.off) / (at.gone - at.off)); this.circle({ x: s.x, z: s.z }, 1, max(0, 1 - p / .4) * .99);
    if (up < 1) this.hand({ x: s.x, z: s.z }, up > .04 ? 0 : 1, HAND.low + .25 * exp(-p * 12) * sin(p * 40) + up * HAND.away, min(1, (1 - up) * 2.4), { squash: .16 * exp(-p * 12) * cos(p * 34) - .06 * sin(up * PI) });
    if (t > at.end) this.slap = null;
  }
  // 拍到的那一下
  smack({ x, z, last }) {
    const { kit, overlay, stage } = this.show, big = last ? 1.4 : 1, side = x > 0 ? 1 : -1;
    kit.face(look('moon', 4), x, z, { h: 4.6, near: -1.4, size: [7, 17 * big], life: .34, fadeOut: .7, alpha: .9 }); // 光從後面炸開，臉才看得到
    kit.flat(FX.ring, x, z, { round: false, size: [3, 17 * big], color: WARM, life: .5 }); kit.flat(FX.ring, x, z, { round: false, size: [2, 11 * big], color: WARM, life: .5, delay: .07, alpha: .7 });
    kit.dust(x, z, 20, { r: 2.6, size: [1, 2.8], speed: 6.5 }); kit.sparks(x, z, 36, { h: 4.2, speed: [5, 14], up: [2, 9], color: [1, .8, .42], size: [.15, .03], life: [.3, .7] }); motes(kit, x, z, 16, { r: 3, h: 1, up: [1.5, 5], size: [.24, .6], color: WARM, life: [.6, 1.3] });
    kit.light(x, z, 15 * big, [1.7, 1.2, .55], .5, 4); stage.shake(last ? .6 : .45); this.show.pause(last ? .13 : .05);
    if (!last) overlay.number({ id: 'press', x: x + side * 4.4, z, y: 0, lift: 0, size: 9 }, `按掉第 ${this.a.u.round - 1} 個`, 'stamp', { side: 0 });
  }
}
