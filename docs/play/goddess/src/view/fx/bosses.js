// 王的招式。範圍大、聲勢大，但警告一律深紅色，落下的瞬間才亮。
import { FX, FX2, look, spread, TAU } from './kit.js';
import { every, fade, fan, fly, motes, stay } from './parts.js';
import { footing } from '../land.js';
import { MARK } from '../marks.js';
const O = i => look('common', i), RED = [1, .22, .16], { cos, random, sin } = Math;
function crash(k, x, z, r, { color = [1.2, .9, .8], bits = [.4, .32, .28], power = 1 } = {}) {
  k.flat(look('lubu', 3), x, z, { y: .05, size: [r * .7, r * 1.05], rot: random() * TAU, life: 1.6, fadeOut: .6, color }); k.flat(FX.ring, x, z, { round: false, size: [1.5, r * 2.4], color: RED, life: .4, alpha: .8 }); k.face(O(7), x, z, { h: .8, near: 2, size: [2, r * 1.7], life: .2, color: [1.3, .9, .6] });
  k.dust(x, z, 18, { r: r * .5, speed: 6, size: [1.2, 3.2], alpha: .5, life: [.6, 1.2] }); k.bits(FX.shard, x, z, 12, { color: bits, size: [.55, .4], speed: [3, 8], up: [4, 9] }); k.light(x, z, r * 2, [2.6, 1.1, .4], .35); k.shake(.5 * power, x, z);
}
const CROW = .52, CRASH = 1.05; // 扇形多寬，跟規則裡的紅圈一樣（sim/foe-moves.js）
export const BOSSES = {
  fx: {
    'boss.crow'(k, e) { fan(k, e, CROW, { code: O(0), color: [1.4, 1.1, .9] }); k.sparks(e.x + e.dx * 2, e.z + e.dz * 2, 26, { dir: [e.dx, e.dz], arc: 1.1, speed: [8, 18], color: RED }); k.dust(e.x + e.dx * 2, e.z + e.dz * 2, 12, { r: 1.4, speed: 6 }); k.light(e.x, e.z, 10, [3, 1.2, .4], .45); k.shake(.5, e.x, e.z); },
    'boss.reveille'(k, e) { for (let i = 0; i < 4; i++) k.flat(FX.ring, e.x, e.z, { round: false, size: [2, e.r * 2], delay: i * .12, color: [1, .6, .3], alpha: .75, life: .7 }); motes(k, e.x, e.z, 16, { r: 3, color: [1, .7, .3], look: FX2.flare, up: [2, 5] }); k.shake(.25, e.x, e.z); },
    'boss.land'(k, e) { crash(k, e.x, e.z, e.r); k.face(look('xigua', 4), e.x, e.z, { h: .6, size: [2, e.r * 1.6], life: .26, color: [.7, 1.2, .8] }); },
    'boss.belly'(k, e) { for (let i = 0; i < 3; i++) k.flat(look('xigua', 6), e.x, e.z, { size: [1, e.r * (1.05 - i * .12)], delay: i * .08, life: .5, color: [.9, 1.2, .9] }); k.dust(e.x, e.z, 16, { r: 2, speed: 7, size: [1, 2.8] }); k.light(e.x, e.z, 9, [1, 2, .8], .4); k.shake(.44, e.x, e.z); },
    'boss.pounce'(k, e) { k.dust(e.x, e.z, 14, { r: 1.4, speed: 5, size: [1, 2.8] }); fly(k, FX2.claws, e.x + e.dx * 2, e.z + e.dz * 2, e.dx, e.dz, { size: [3, 5], speed: 14, life: .34, glow: 1, color: [1, .5, .2] }); k.shake(.3, e.x, e.z); },
    'boss.crash'(k, e) { fan(k, e, CRASH); crash(k, e.x + e.dx * 3, e.z + e.dz * 3, e.r * .7); for (let i = 1; i < 5; i++) k.stand(look('lubu', 5), e.x + e.dx * i * 1.4 + spread(-.8, .8), e.z + e.dz * i * 1.4 + spread(-.6, .6), { size: [1.4, 3], delay: i * .04, life: .4 }); },
    'boss.flop'(k, e) { crash(k, e.x, e.z, e.r, { color: [.7, .95, 1.6], bits: [.8, .9, 1.1], power: 1.25 }); k.face(O(3), e.x, e.z, { h: 1, near: 2.2, size: [3, e.r * 2.2], life: .42 }); k.dust(e.x, e.z, 16, { r: 2.4, speed: 7, size: [1.4, 3.4], color: [.95, 1, 1.1] }); },
    // 鈴聲震出去：地上兩圈亮線從鐘腳推到範圍邊緣
    'boss.ring'(k, e) { const { x, z, r } = e, y = footing(x, z) + .03; for (const [delay, alpha] of [[0, 1], [.1, .6]]) k.play(.42, p => k.marks.put(MARK.wave, x, y, z, r, e.inner ?? 0, 0, RED, alpha, p, true), delay); k.flat(FX.ring, x, z, { round: false, size: [2, r * 1.5], color: [1, .7, .3], life: .34, alpha: .5 }); k.sparks(x, z, 26, { h: 1, speed: [8, 18], color: [1, .7, .3] }); k.light(x, z, 14, [3, 1.8, .7], .45); k.shake(.55, x, z); },
    'boss.hand'(k, e) { for (let i = 1; i < 7; i++) { const x = e.x + e.dx * e.r * i / 7, z = e.z + e.dz * e.r * i / 7; k.face(O(7), x, z, { h: .8, size: [1, 3], delay: i * .012, life: .2, color: [1.3, .9, .5] }); k.flat(FX2.crack, x, z, { round: false, y: .04, size: [2.4, 2.6], rot: random() * TAU, color: [1, .4, .12], alpha: .6, life: .8 }); k.dust(x, z, 2, { speed: 3 }); } k.shake(.24, e.x, e.z); },
    'boss.wind'(k, e) { k.flat(look('zhuge', 5), e.x, e.z, { size: [e.r * 1.6, 1.4], spin: -9, life: .9, color: [1.4, 1, .5] }); motes(k, e.x, e.z, 18, { r: 3, color: [1, .7, .3], up: [2, 6] }); k.shake(.2, e.x, e.z); },
  },
  zones: { mud(k, q, dt) { const a = fade(q, .3, .6), t = k.view.tint; stay.flat(k, FX2.puff, q.x, q.z, { round: false, r: q.r * 1.1, rot: q.id, color: [.17 * t[0], .15 * t[1], .09 * t[2]], alpha: a * .9, glow: 0 }); stay.flat(k, FX.splash, q.x, q.z, { round: false, r: q.r, rot: q.id + 2, color: [.12 * t[0], .1 * t[1], .06 * t[2]], alpha: a * .8, glow: 0 }); every(q, 'plop', .3, dt, () => { const g = random() * TAU, d = random() * q.r * .8; k.face(FX.bubble, q.x + cos(g) * d, q.z + sin(g) * d, { h: .15, size: [.1, .5], life: .4, color: [.5, .45, .3], alpha: .6 }); }); } },
};
