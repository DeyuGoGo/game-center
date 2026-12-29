// 涉水：在池子裡走路會起漣漪、濺一點水花；跳進去和招式打到水面，波紋更大。平常也有花瓣落水的小圈。
import { FX, FX2, MODE, TAU, spread } from './fx/kit.js';
import { poolEdge } from './land.js';
import { POOL } from '../sim/map.js';
import { WATER } from './stage.js';

const STRIDE = .7, AIR = .5, REST = .4, DEEP = .2, PETAL = [.35, .9], IDLE = 1.15; // 走多遠起一圈、離水面多高算在空中、離岸多遠才算在水裡、隔多久落一片花瓣；REST 是同一個目標多久才能再濺一次；IDLE 是站著不動時多久晃一圈
const CALM = 5; // 鬧鐘賴床的時候，牠身邊多近不濺水花，才看得清楚牠睡著的樣子
const FOAM = [.62, .80, 1], { abs, cos, hypot, min, random, sin, sqrt } = Math;

export class Wading {
  constructor(view) { this.view = view; this.wait = 0; this.heard = null; } // heard：濺起水花時通知聲音
  wet(x, z) { return poolEdge(x, z) > DEEP; }
  // 走路、站著、從空中掉下來
  step(dt) {
    for (const a of this.view.actors.map.values()) this.walk(a, dt);
    if ((this.wait -= dt) > 0) return;
    this.wait = spread(...PETAL); const t = random() * TAU, r = POOL[0] + (POOL[1] - POOL[0]) * sqrt(random()), x = cos(t) * r, z = sin(t) * r; if (this.wet(x, z)) this.view.water.drop(x, z, .2, -.16);
  }
  walk(a, dt) {
    const old = a.wade, now = a.wade = { x: a.x, z: a.z, far: old?.far ?? 0, side: old?.side ?? 1, up: a.lift > AIR };
    if (!old || a.dead || a.def?.flies || !this.wet(a.x, a.z)) return;
    if (old.up && !now.up) { this.splash(a.x, a.z, .7 + a.size * .22); return; }
    const d = hypot(a.x - old.x, a.z - old.z); if (now.up || d > 2) return;
    now.still = d > .004 ? 0 : (old.still ?? random() * IDLE) + dt; if (now.still > IDLE) { now.still = 0; this.view.water.drop(a.x, a.z, .3 + a.size * .09, -.34); } // 站著呼吸也會晃出一圈水紋
    now.far += d; if (now.far < STRIDE * (.6 + a.size * .16)) return;
    now.far = 0; now.side = -now.side; const x = a.x + now.side * a.size * .07, big = a.size / 2.5; this.view.water.drop(x, a.z, .18 + big * .26, -.7); this.ring(x, a.z, big * 1.1, .1); this.crown(x, a.z, big * .72, .5); this.spray(x, a.z, 2, .6 + big * .3);
  }
  // 水面被打到：r 是多大一圈
  splash(x, z, r = 1, power = 1) {
    const { a, quiet } = this.view.nap; if (!this.wet(x, z) || a && quiet > .2 && hypot(x - a.x, z - a.z) < CALM) return;
    this.heard?.(x, z, r); this.view.water.drop(x, z, min(1.7, .3 + r * .42), -1.1 * power); this.ring(x, z, r * 1.7, .14 * power); this.crown(x, z, r * 1.25, .85 * power); this.spray(x, z, 3 + Math.round(r * 3), .9 + r * .5);
  }
  // 往外擴的一圈白線、往上濺的水冠
  ring(x, z, r, alpha) { this.view.vfx.add({ look: FX.ring, x, y: WATER + .03, z, size: [r * .5, r * 2.2], mode: MODE.flat, color: FOAM, alpha, glow: 1, life: .6, fadeOut: .85 }); }
  crown(x, z, r, alpha) { this.view.vfx.add({ look: FX.splash, x, y: WATER - .06 * r, z: z + .12, size: [r * .7, r * 1.5], wide: random() < .5 ? 1 : -1, mode: MODE.rise, color: FOAM, alpha, glow: .3, life: .36, fadeOut: .6 }); }
  spray(x, z, n, force) {
    for (let i = 0; i < n; i++) { const t = random() * TAU, v = spread(.5, 1.6) * force; this.view.vfx.add({ look: FX2.dot, x, y: WATER + .06, z, vx: cos(t) * v, vz: sin(t) * v, vy: spread(1.6, 3.4) * sqrt(force), g: 13, size: [spread(.09, .17), .05], color: FOAM, alpha: .9, glow: .5, life: spread(.24, .42), fadeOut: .4 }); }
  }
  // 站在水裡挨打
  struck(a, power, time) { if (a.def?.flies || a.lift > AIR || time - (a.wetAt ?? -9) < REST || !this.wet(a.x, a.z)) return; a.wetAt = time; this.splash(a.x, a.z, .5 + power * .5, .8); }
  // 規則那邊送來的特效
  touch(x, z, r) { if (x === undefined || abs(x) > POOL[1] || abs(z) > POOL[1]) return; this.splash(x, z, min(3, r)); }
}
