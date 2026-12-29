// 轉職：光帶從腳邊往上捲，人浮起來越轉越快，閃一下換成新衣服。光都放在人的後面和腳邊，衣服才看得清楚。
import { FX, TAU, look } from './kit.js';
import { motes, stay } from './parts.js';

export const TURN = .8, SETTLE = 1.15; // 幾秒後換裝、換完歡呼多久
const M = i => look('moon', i), GOLD = [1, .74, .34], { cos, min } = Math;
export function change(k, a, mine) {
  let done = false; k.play(TURN, p => stay.flat(k, FX.ring, a.x, a.z, { round: false, r: 3.5 - 2.7 * p, color: GOLD, alpha: min(1, p / .3, (1 - p) / .2) }));
  k.play(TURN + .2, (_, t, dt) => {
    if (t < TURN) { gather(k, a, t / TURN, t, dt); return; }
    if (!done) { done = true; burst(k, a, mine); }
  });
}
// 光帶一前一後，寬度來回變，看起來像繞著人轉。人在走，光也跟著走
function gather(k, a, p, t) {
  const turn = cos(t * 13), size = 4.4 + p * 2, alpha = min(1, p * 5) * .8, color = [1.35, 1.02, .56];
  stay.stand(k, M(6), a.x, a.z, { size, forward: -.4, wide: turn, alpha, color, glow: .75 }); stay.stand(k, M(6), a.x, a.z, { size: size * .4, forward: .45, wide: -turn, alpha: alpha * .7, color, glow: .6 });
  motes(k, a.x, a.z, 1, { r: 1.5, color: GOLD, up: [2, 5 + p * 4], size: [.18, .46] });
}
// 換好的那一下：光只留在背後和腳邊，不能亮成一片，新衣服才看得清楚。別人轉職時小一點
function burst(k, a, mine) {
  const { x, z } = a, big = mine ? 1 : .66;
  const turn = Math.random() * TAU, grow = p => 1 - (1 - p) ** 2; k.play(.8, p => stay.stand(k, look('common', 4), a.x, a.z, { size: (3.4 + 5.2 * grow(p)) * big, forward: -.6, alpha: .42 * min(1, (1 - p) / .7) })); k.play(.5, p => stay.face(k, M(4), a.x, a.z, { h: 2.4, near: -.8, size: (2.8 + 3.4 * grow(p)) * big, rot: turn, alpha: .5 * min(1, (1 - p) / .8) }));
  k.flat(FX.ring, x, z, { round: false, size: [1.5, 12 * big], color: GOLD, life: .5 }); k.flat(FX.ring, x, z, { round: false, size: [1, 7 * big], color: [1.3, 1.15, .9], life: .4, delay: .06 });
  k.sparks(x, z, mine ? 34 : 14, { h: 1.6, speed: [4, 12], up: [3, 9], color: GOLD, size: [.13, .03], life: [.35, .8] }); motes(k, x, z, mine ? 26 : 10, { r: 2.4, color: GOLD, up: [1.5, 6], size: [.2, .5], life: [.6, 1.4] });
  k.light(x, z, 7, [1.2, .9, .45], .45, 1.8); if (mine) k.stage.shake(.4);
}
