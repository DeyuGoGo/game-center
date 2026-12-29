// 開頭畫面後面的場景：女神在睡覺，幾個人站在旁邊守著。鏡頭很慢地移動。
import { createWorld, step } from './sim/world.js';
import { DT } from './sim/math.js';

const CREW = [['zhaoyun', -5.4, 4.3, 1], ['luna', -3.3, 6.0, 1], ['corgi', -1.0, 6.9, 1], ['xigua', 1.8, 6.6, -1], ['lubu', 4.3, 5.2, -1], ['zhuge', 6.2, 2.7, -1]], NIGHT = .33;
export class Backdrop {
  constructor(show) {
    this.show = show; this.t = 0; this.acc = 0; this.world = createWorld({ seed: 7, players: CREW.map(([hero]) => ({ hero, name: '' })), hard: 'easy' }); this.world.quietWaves = true;
    this.world.heroes.forEach((u, i) => { const [, x, z, side] = CREW[i]; Object.assign(u, { x, z, px: x, pz: z, side, fx: side }); });
  }
  enter() { const { show } = this; show.reset(0); show.snap(this.world); show.overlay.hide(); show.actors.quiet = true; show.follow = false; show.stage.dist = 28; show.stage.distGoal = 26; this.t = 0; }
  frame(dt) {
    this.t += dt; this.acc += dt; while (this.acc >= DT) { this.acc -= DT; step(this.world, []); this.show.on(this.world); }
    const { show } = this, k = Math.sin(this.t * .11); show.follow = false; show.stage.look(-4.7 + k * .9, 2.5 + Math.cos(this.t * .09) * .35, this.t < .1); show.actors.me = null; show.frame(dt, this.acc / DT, this.world, NIGHT);
  }
}
