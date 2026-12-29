// 怪物的招式。敵人的危險一律深紅色，跟自己人的橘、金分得開。
import { FX, FX2, look, spread, TAU, TILT } from './kit.js';
import { fan, heading, line } from './parts.js';
const O = i => look('common', i), RED = [1, .24, .18], HONK = .6, { atan2, hypot, max, min, random, sin } = Math; // HONK：鵝叫的扇形多寬，跟規則裡的紅圈一樣
const lob = (s, high) => high * 4 * s.k * (1 - s.k); // 往上拋的弧線
// 樂器的聲浪：兩圈筆觸一前一後推出去，地上亮一下
function wave(k, { x, z, r }, color, life = .5) {
  const pale = color.map(c => .5 + c * .5);
  k.flat(FX.torn, x, z, { round: false, size: [1.6, r * 2.35], rot: random() * TAU, spin: 1.1, color, alpha: .8, life, fadeOut: .7 });
  k.flat(FX.torn, x, z, { round: false, size: [1, r * 1.6], rot: random() * TAU, spin: -1.4, color: pale, alpha: .5, life: life * .9, delay: .1, fadeOut: .7 });
  k.flat(FX.glow, x, z, { size: [r * .7, r * 1.3], color, alpha: .3, life: life * .7 });
}

// ── 普攻 ── 每種怪出手的樣子。stab 從牠身上刺到對方身上，rake 在對方身上劃過去，send 從牠嘴邊送過去，pound 從對方腳下炸開。後面是用哪一格、多大
const F = i => look('foe', i), B = i => look('bite', i), CLAW = F(0), HORN = F(2), TONGUE = F(4), SMASH = F(5), BOW = B(0), NEEDLE = B(1), BEAK = B(2), HORNS = B(3), ANTLER = B(4), TALON = B(5), DRUM = B(6), PAW = B(7);
const STRIKES = {
  sparrow: ['stab', BEAK, 1.7], woodpecker: ['stab', BEAK, 2.1], goose: ['stab', BEAK, 3.1], rooster: ['rake', CLAW, 5.2],
  mosquito: ['stab', NEEDLE, 2.1], drumfrog: ['pound', DRUM, 3], beetle: ['rake', HORN, 3.6], frogking: ['stab', TONGUE, 4.4],
  cricket: ['send', BOW, 2.1], crow: ['rake', TALON, 2.7], boar: ['rake', HORN, 3.6], tiger: ['rake', PAW, 5.6],
  penguin: ['send', HORNS, 2.1], reindeer: ['rake', ANTLER, 3.4], yeti: ['pound', SMASH, 4], bear: ['rake', PAW, 6], clock: ['pound', SMASH, 5.4],
};
const SENT = .15, SHORT = .62, SKIN = .72, INTO = .25, PECK = .85, WIDE = .5, ASIDE = .5, HOT = [1, .46, .4], MARK = .52, WARM = [1.12, .96, .9], ahead = a => 1.1 + a.u.r * 1.6; // SENT：送過去飛幾秒；SHORT：刺的那一條最短是粗細的幾倍；SKIN：打在離身體中心多遠的地方；INTO：刺進去多深（PECK：鳥嘴要啄在人身上，不然會蓋住鳥自己）；WIDE：聲波再往外多遠，好幾隻一起吹時才看得到人；ASIDE：從背後刺過來的偏到肩膀旁邊多遠，才不會劃過臉；往鏡頭靠多少：大隻的要多一點，才不會畫在自己肚子裡
const BLOW = {
  stab(k, cell, size, a, x, z, dx, dz, h) { // 貼著打的時候也要有一定的長度，才不會縮成一小點
    const long = max(hypot(x - a.x, z - a.z) - a.u.r * .5, size * SHORT), up = spread(-.3, .3), aside = max(0, dz) * ASIDE * (a.u.id % 2 ? 1 : -1);
    const into = cell === BEAK ? PECK : INTO; line(k, cell, x - dx * (long - into + INTO) + aside, z - dz * (long - into + INTO), x + dx * into + aside, z + dz * into, { h: a.size * .46 + (a.def.flies ?? 0), h1: h + up, near: ahead(a), thick: size, fill: .86, color: HOT, alpha: MARK, life: .24, fadeOut: .5 });
  },
  rake(k, cell, size, a, x, z, dx, dz, h) { const s = a.swings % 2 ? 1 : -1; k.face(cell, x - dx * size * .12, z - dz * size * .12, { h, near: ahead(a), size: [size * .82, size * 1.12], ...heading(dx, dz), spin: cell === CLAW ? s * 1.6 : 0, vx: dx * 3.4, vz: dz * 3.4, color: HOT, alpha: MARK, life: .28, fadeOut: .5 }); },
  send(k, cell, size, a, x, z, dx, dz, h) {
    const far = max(hypot(x - a.x, z - a.z) - a.u.r, .5), turn = heading(dx, dz), show = { near: ahead(a), color: WARM, alpha: .92, ...turn }, ex = x - dx * WIDE, ez = z - dz * WIDE;
    k.face(cell, x - dx * far, z - dz * far, { ...show, h, size: [size * .5, size], vx: dx * far / SENT, vz: dz * far / SENT, life: SENT, fadeOut: 0 }); k.face(cell, ex, ez, { ...show, h: h - dz * WIDE * .5, size: [size * .8, size], vx: dx * 1.6, vz: dz * 1.6, delay: SENT, life: .15, fadeOut: .95 });
  },
  pound(k, cell, size, a, x, z) { k.stand(cell, x, z, { size: [size * .72, size * 1.1], forward: .3, color: HOT, alpha: MARK, life: .34, fadeOut: .5 }); k.dust(x, z, 5, { r: size * .2, speed: 3.4, size: [.6, 1.6] }); },
};
// a 是出手的怪，(tx, tz) 是打誰、h 多高。打在靠牠那一側的身上，四面八方圍著打時才不會全疊在正中間
export function strike(k, a, tx, tz, h) {
  const [how, cell, size] = STRIKES[a.u.type] ?? []; if (!how) return; const l = hypot(tx - a.x, tz - a.z) || 1, dx = (tx - a.x) / l, dz = (tz - a.z) / l, x = tx - dx * SKIN, z = tz - dz * SKIN;
  BLOW[how](k, cell, size, a, x, z, dx, dz, h); if (a.u.tier < 3) return;
  k.sparks(x, z, a.u.boss ? 14 : 7, { h, dir: [dx, dz], arc: 1.6, speed: [4, a.u.boss ? 13 : 9], color: RED }); if (a.u.boss) { k.dust(x, z, 6, { r: 1, speed: 4, size: [.8, 2.2] }); k.light(x, z, 5, [2.2, .7, .4], .2); k.shake(.16, x, z); }
}

export const FOE = {
  tint: RED,
  hit(k, x, z, h) { k.face(O(7), x, z, { h, size: [.5, 1.3], rot: random() * TAU, color: [1.2, .5, .3], life: .15, alpha: .85 }); },
  shots: {
    // 嗩吶鶴的音波
    toot: { draw(k, s) { const p = k.at(s.x, s.z, 1.3, 1); k.vfx.once({ look: O(0), x: p.x, y: p.y, z: p.z, rot: atan2(-s.dz * TILT, s.dx), size: 1.5 + sin(s.t * 30) * .12, color: [1, .8, .7], alpha: .95 }); s.trail(FX2.dot, RED, .4, .18); } },
    scream: { draw(k, s) { const p = k.at(s.x, s.z, 1.2, 1); k.vfx.once({ look: O(0), x: p.x, y: p.y, z: p.z, rot: atan2(-s.dz * TILT, s.dx), size: 1.7 + sin(s.t * 36) * .16, color: [.9, 1, .4], alpha: .95 }); s.trail(FX2.dot, [.8, 1, .3], .4, .18); } },
    pumpkin: { draw(k, s) { s.solid('ammo', 0, 1, 1.0 + lob(s, 2.4), s.t * 9); s.trail('lick', [1, .5, .15], .7, .3); } },
    snowball: { draw(k, s) { s.solid('ammo', 1, .85, 1.0 + lob(s, 1.8), s.t * 12); s.trail(FX2.puff, [.8, .9, 1], .45, .3, .5); } },
    snore: { draw(k, s) { const p = k.at(s.x, s.z, 1.3, 1); k.vfx.once({ look: FX.bubble, x: p.x, y: p.y, z: p.z, size: 1.8 + sin(s.t * 7) * .2, color: [.6, .8, 1], alpha: .8 }); } },
  },
  fx: {
    'foe.honk'(k, e) { fan(k, e, HONK, { code: O(0), color: [1.3, 1, .9] }); k.sparks(e.x + e.dx, e.z + e.dz, 12, { h: 1.2, dir: [e.dx, e.dz], arc: 1.3, speed: [6, 12], color: RED }); k.light(e.x, e.z, 6, [2.4, .8, .3], .3); k.shake(.2, e.x, e.z); },
    'foe.march'(k, e) { wave(k, e, [1, .5, .25]); for (let i = 0; i < 5; i++) k.vfx.add({ look: FX2.flare, x: e.x + spread(-1, 1), y: 1.6, z: e.z, vy: spread(1, 2), size: [.7, .2], color: [1, .7, .3], life: .6, delay: i * .06 }); },
    'foe.drum'(k, e) { k.flat(FX.ring, e.x, e.z, { round: false, size: [1.2, e.r * 2.2], color: [.5, .74, .34], alpha: .34, life: .36, fadeOut: .7 }); k.dust(e.x, e.z, 4, { r: .6, speed: 3 }); }, // 只是幫旁邊的怪打氣，畫淡一點
    'foe.bells'(k, e) { wave(k, e, [.5, .82, 1]); k.face(FX.twinkle, e.x, e.z, { h: 1.8, size: [.6, 2], life: .3 }); },
    'foe.ram'(k, e) { k.face(O(7), e.x, e.z, { h: .8, size: [1.2, 3.2], life: .2, color: [1.2, .7, .4] }); k.dust(e.x, e.z, 8, { speed: 4, size: [.8, 2] }); k.shake(.2, e.x, e.z); },
    'foe.slam'(k, e) { k.flat(look('lubu', 3), e.x, e.z, { size: [e.r * .8, e.r], life: 1.1, color: [.8, .9, 1.4], alpha: .9 }); k.face(O(3), e.x, e.z, { h: .9, size: [2, e.r * 2], life: .34 }); k.dust(e.x, e.z, 14, { r: 1.4, speed: 5, size: [1, 2.6], color: [.9, .96, 1.05] }); k.shake(.34, e.x, e.z); },
    'foe.cracker'(k, e) { k.face(O(2), e.x, e.z, { h: .7, size: [1, 2.9], rot: spread(-.4, .4), life: .3 }); k.sparks(e.x, e.z, 14, { h: .4, speed: [3, 10], up: [2, 7], color: [1, .7, .3] }); k.light(e.x, e.z, 5, [2.6, 1.2, .4], .22); k.shake(.12, e.x, e.z); },
    'foe.toss'(k, e) { k.dust(e.x, e.z, 4); },
    'foe.slide'(k, e) { k.dust(e.x, e.z, 6, { color: [.9, .96, 1.05], speed: 2.4 }); },
    'foe.splat'(k, e) { k.face(O(e.look === 'snow' ? 3 : 7), e.x, e.z, { h: .5, size: [.8, min(4, e.r * 1.6)], life: .3, color: [1.1, .9, .7] }); k.dust(e.x, e.z, 7, { r: .5, speed: 3 }); k.bits(FX.shard, e.x, e.z, 6, { color: [.9, .5, .2], size: [.3, .24] }); },
  },
  zones: {},
};
