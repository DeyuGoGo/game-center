// 裝備觸發的效果：比招式小一號，不搶畫面。
import { FX, FX2, look, TAU } from './kit.js';
import { line, slash } from './parts.js';
const { random } = Math, WARM = [1, .8, .45], STEEL = [.85, .95, 1.1], GOLD = [1.5, .86, .26];
export const ITEMS = {
  fx: {
    'item.wave'(k, e, a) {
      slash(k, FX2.slash, a.x, a.z, e.dx, e.dz, { reach: e.r * .7, near: 2, life: .34, arc: .3, color: GOLD, glow: .4, out: .7 });
      k.vfx.add({ look: FX2.crown, x: a.x + e.dx, y: .4, z: a.z + e.dz, vx: e.dx * e.r * 2.2, vz: e.dz * e.r * 2.2, mode: 1, size: [1.4, e.r * .9], color: GOLD, glow: .4, alpha: .8, life: .36 });
      k.sparks(a.x + e.dx * 2, a.z + e.dz * 2, 7, { h: .8, dir: [e.dx, e.dz], speed: [6, 12], color: GOLD });
    },
    'item.split'(k, e) { line(k, FX2.jet, e.x, e.z, e.x1, e.z1, { thick: 1.2, color: STEEL, life: .18 }); },
    'item.splash'(k, e) { k.flat(FX.ring, e.x, e.z, { round: false, size: [.8, 3.8], color: GOLD, alpha: .75, life: .28 }); k.sparks(e.x, e.z, 5, { h: .7, color: WARM }); },
    'item.knife'(k, e) { line(k, FX2.jet, e.x, e.z, e.x1, e.z1, { thick: .7, color: STEEL, life: .18 }); k.face(FX.star, e.x1, e.z1, { h: 1, size: [.4, 1.2], rot: random() * TAU, color: STEEL, life: .14 }); },
    'item.bomb'(k, e) { k.face(look('shangxiang', 3), e.x, e.z, { h: .8, near: 1.6, size: [e.r * .6, e.r * 2.1], rot: random() * TAU, life: .32 }); k.flat(FX.ring, e.x, e.z, { round: false, size: [1, e.r * 2.2], color: [1, .6, .25], life: .3 }); k.sparks(e.x, e.z, 14, { h: .5, speed: [4, 11], up: [2, 7], color: [1, .6, .25] }); k.dust(e.x, e.z, 7, { speed: 3.6 }); k.light(e.x, e.z, 6, [2.2, 1, .35], .25); k.shake(.14, e.x, e.z); },
    'item.zap'(k, e) {
      for (let i = 1; i < e.path.length; i++) {
        const delay = (i - 1) * .04, [x, z] = e.path[i];
        line(k, look('zeus', 0), ...e.path[i - 1], ...e.path[i], { thick: 2.3, delay, life: .24, color: [1.1, 1.15, 1.6] });
        k.face(FX.star, x, z, { h: 1, size: [.5, 1.7], rot: random() * TAU, color: [1, .86, .4], delay, life: .2 }); k.sparks(x, z, 4, { h: .9, color: [1, .86, .4] });
      }
      const [x, z] = e.path[0]; k.light(x, z, 5, [.7, .8, 1.5], .18);
    },
    'item.bolt'(k, e) { line(k, look('shangxiang', 0), e.x, e.z, e.x1, e.z1, { thick: 1.6, life: .2, color: [1.2, 1.3, 1.5] }); k.face(FX.star, e.x1, e.z1, { h: 1, size: [.6, 1.8], rot: random() * TAU, color: STEEL, life: .16 }); },
  },
};
