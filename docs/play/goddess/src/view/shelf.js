// 女神床邊的書架：每個畫面都在。滑鼠指到會亮、寫著「看書」，點下去就翻到書那一頁；有人讀書時跟著亮一下。
import { FX } from './vfx.js';
import { ALTAR_TOP } from './land.js';

const AT = { x: -3.25, z: 3.86, size: 2.6 }, HAND = [.44, .46], WARM = [1, .74, .36], { abs, exp, max, min, sin } = Math; // HAND：滑鼠要指到多準（寬、高的幾成）
export class Shelf {
  constructor(world) { this.world = world; this.lit = 0; this.flare = 0; this.hover = false; this.call = false; this.card = { x: AT.x, z: AT.z, y: ALTAR_TOP, size: AT.size, breath: -1 }; }
  // call：買得起推薦的書，輕輕一亮一亮叫人來看
  step(dt) {
    const { cast, marks, stage, vfx, mood, time } = this.world, goal = this.hover ? 1 : this.call ? .28 + .22 * sin(time * 3.2) : 0;
    this.lit += (goal - this.lit) * (1 - exp(-dt * 10)); this.flare = max(0, this.flare - dt * 1.1);
    const k = min(1.4, this.lit + this.flare), lamp = .35 + .65 * mood.lamp; this.card.glow = .08 + k * .3; cast.troupes.shelf.put(0, this.card);
    marks.put(0, AT.x + .06, ALTAR_TOP, AT.z + .06, AT.size * .5, AT.size * .26, 0, [0, 0, .02], .95);
    const at = stage.lift(AT.x + .42, AT.z, AT.size * .84, .2, ALTAR_TOP); vfx.once({ look: FX.glow, ...at, size: (1.7 + k * 1.6) * at.k, color: WARM, alpha: .13 * lamp + k * .14 });
  }
  // 滑鼠有沒有指著它。spot 把場上的高度換成畫面上的位置
  under({ x, y }, spot) { const [x0, y0] = spot(AT.x, ALTAR_TOP, AT.z, 0), [, y1] = spot(AT.x, ALTAR_TOP, AT.z, AT.size), tall = y0 - y1; return abs(x - x0) < tall * HAND[0] && abs(y - (y0 + y1) / 2) < tall * HAND[1]; }
  get top() { return { x: AT.x, z: AT.z, lift: AT.size * .7 }; } // 書從哪裡飛出來
  get sign() { return [AT.x, ALTAR_TOP, AT.z, AT.size * 1.12]; }
}
