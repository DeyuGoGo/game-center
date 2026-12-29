// 按住招式時在地上畫出範圍：打得到多遠、會打到哪一塊。
import { skillOf } from '../sim/styles.js';
import { footing } from './land.js';
import { MARK } from './marks.js';

const COLOR = [.42, .80, 1], SHOW = .62, LANE = .75, { atan2, hypot, min } = Math;
// 按住 A：普攻打得到多遠
export const drawReach = (show, me, far) => show.marks.put(MARK.disc, me.x, footing(me.x, me.z) + .02, me.z, far, far, 0, COLOR, SHOW * .5, 1, true);
export function drawAim(show, me, key, x, z) {
  const s = skillOf(me, key), far = s.range, dx = x - me.x, dz = z - me.z, l = hypot(dx, dz) || 1, y = footing(me.x, me.z) + .02, turn = atan2(dz, dx), put = (...a) => show.marks.put(...a, true);
  if (s.aim === 'self') { put(MARK.disc, me.x, y, me.z, far, far, 0, COLOR, SHOW * .7, 1); return; }
  if (s.aim === 'dir') {
    if (s.cone) put(MARK.cone, me.x, y, me.z, far, far * s.cone, turn, COLOR, SHOW, 1);
    else { const half = s.half ?? LANE; put(MARK.lane, me.x + dx / l * far / 2, y, me.z + dz / l * far / 2, far / 2, half, turn, COLOR, SHOW, 1); }
    return;
  }
  put(MARK.disc, me.x, y, me.z, far, far, 0, COLOR, SHOW * .34, 1);
  const k = min(l, far), r = s.r ?? .9; put(MARK.disc, me.x + dx / l * k, y, me.z + dz / l * k, r, r, 0, COLOR, SHOW, 1);
}
