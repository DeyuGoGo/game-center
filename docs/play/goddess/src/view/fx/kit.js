// 做特效的工具：把畫好的零件放到對的位置、對的角度，再配上火花、塵土和一閃的光。
import { flash } from '../light.js';
import { footing } from '../land.js';
import { FX, FX2, MODE, chill } from '../vfx.js';
import { isSheet, look } from '../fx-names.js';
import { SLOPE } from '../screen.js';
import { inside } from '../../sim/tells.js';
import { ORDER, PITCH } from '../stage.js';

const { atan2, cos, exp, hypot, max, min, PI, random, sin } = Math;
export const TILT = .68, TAU = PI * 2, ROUND = 4.4; // 地上的方向換成畫面上的方向時，前後會被壓扁成 0.68
export const LEAVE = .28; // 一局結束時，還在演的特效花幾秒淡掉
const ASIDE = .84; // 鬧鐘睡著、女神的手拍下來時，大家的招式淡掉幾成，才看得到牠的臉
const THIN = .28, BRIEF = .88, AWAY = 6, BACK = 2; // 大道具擋到人時淡到剩多少（一閃就過去的不用淡那麼多，太淡反而看不出是什麼）、變淡和變回來的速度
const RISE = cos(PITCH), SNUG = .1, COVER = [.10, .5]; // 往上一單位，畫面上多高；圖的四邊有多少是空的；自己被蓋住多少開始淡、多少淡到底
const THIN_DUST = .7; // 煙塵統一再薄一點，才不會糊住人
const SOLID = .34; // 畫好的彩色特效：不是純粹加亮，底下的地面會被蓋掉一些，火才是紅的、不會糊成一片白
const ink = code => isSheet(code) ? SOLID : 1;
export const spread = (a, b) => a + (b - a) * random();
const pickOne = list => list[Math.floor(random() * list.length)];
const LICKS = ['lick1', 'lick2', 'lick3', 'lick4'], HOT = 1.75; // 火舌的四種畫法；圖是灰的，顏色要給得比 1 亮，火心才會發亮

export class Kit {
  constructor(view) { this.view = view; this.vfx = view.vfx; this.stage = view.stage; this.marks = view.marks; this.acts = []; this.skill = false; this.fore = 0; }
  // 招式現在要留多濃。skill：正在畫的是不是招式（女神的手不算）
  get aside() { return 1 - ASIDE * this.view.nap.quiet; }
  // 一小段每一格都要重畫的動畫：draw(走到哪裡 0～1, 已經過幾秒, 這一格多久)
  play(life, draw, delay = 0) { this.acts.push({ t: -delay, life, draw, skill: this.skill, icy: this.vfx.icy, gain: this.vfx.gain / (this.skill ? this.aside : 1) }); }
  step(dt) {
    this.acts = this.acts.filter(a => {
      a.t += dt; if (a.out !== undefined) a.out += dt; if (a.t < 0) return a.out === undefined; if (a.t > a.life || a.out > LEAVE) return false;
      this.skill = a.skill; this.vfx.icy = a.icy; this.vfx.gain = a.gain * (a.skill ? this.aside : 1) * (a.out === undefined ? 1 : 1 - a.out / LEAVE); a.draw(a.t / a.life, a.t, dt); return true;
    }); this.vfx.gain = 1; this.vfx.icy = this.skill = false;
  }
  threat(x, z, r) { return !!this.view.sim?.tells.some(t => inside(t, { x, z, r: 0 }, r)); } // 這裡是不是敵人要砸下來的地方
  leave() { for (const a of this.acts) a.out ??= 0; } // 一局結束：演到一半的都淡掉
  // 立在場上的實體物件（軍旗、金鐘、王座）：吃光、有影子、會被擋住。只畫這一格
  // solid：蓋到自己也不淡（女神的手）。brief：一閃就過去的（貓掌）
  prop(sheet, cell, x, z, { size = 3, lift = 0, shade = 0, seen = 1, solid = false, brief = false, ...more } = {}) {
    const y = footing(x, z), g = this.vfx.gain, troupe = this.view.cast.troupes[sheet], least = brief ? BRIEF : THIN; seen *= g === 1 ? 1 : max(brief ? BRIEF : 0, min(1, g * 1.12)); // 隊友叫出來的東西半透明，後面的敵人才看得到
    if (!solid && troupe && seen > least) seen = max(least, seen * this.uncover(troupe, cell, x, z, y + lift, size, more));
    const card = { x, y: y + lift, z, size, seen, breath: -1, ...more }; troupe?.put(cell, card);
    if (!shade) return card; const high = max(0, lift), out = max(0, min(1, 1 + lift / size)); // 越高影子越淡；還在地底下往上升的，露出多少才有多少影子
    this.marks.put(0, x, y, z + .04, shade / (1 + high * .12), shade * .6 / (1 + high * .12), 0, [0, 0, .02], .62 * seen * out / (1 + high * .22)); return card;
  }
  // 拿在手上、飄在身邊的東西：跟著那個人一起往前排。自己會在所有特效上面再描一次，東西也跟著描，才不會被自己蓋住
  carry(a, sheet, cell, x, z, o) {
    const { cast, actors, vfx } = this.view, card = this.prop(sheet, cell, x, z, { ...o, ahead: a.ahead ?? 0, solid: true });
    if (a === actors.mine() && z >= a.z) cast.troupes[sheet]?.echo(cell, card, actors.crowd, 1, 0, ORDER.echo + .5);
  }
  // 這張圖蓋住自己多少。蓋得越多越淡，才不會找不到自己。只看位置，所以人或東西慢慢移開時也是慢慢變回來
  uncover({ sheet, cells }, cell, x, z, y, size, { ahead = 0, face = 1 }) {
    const me = this.view.actors.mine(); if (!me) return 1; const front = min(1, (z + ahead - me.z) / .6); if (front <= 0) return 1;
    const [, , w, h, ox, oy] = cells[cell], k = size / sheet.height, wide = w * k, tall = h * k, left = x - me.x + (face > 0 ? ox * k : -ox * k - wide), low = (y - me.y) * RISE - (z - me.z) * SLOPE - (oy + h) * k, half = me.size * .28;
    const part = (a, b, c, d) => max(0, min(b, d) - max(a, c)) / (d - c), hid = front * part(left + wide * SNUG, left + wide * (1 - SNUG), -half, half) * part(low + tall * SNUG, low + tall * (1 - SNUG), me.lift * RISE + me.size * .08, me.lift * RISE + me.size);
    const t = min(1, max(0, (hid - COVER[0]) / (COVER[1] - COVER[0]))); return 1 - (1 - THIN) * t * t * (3 - 2 * t);
  }
  // 金鐘、王座這種大道具後面有沒有人：有就淡掉，沒有了再慢慢變回來。q 記著現在淡到哪裡；wide、tall 是擋得到的一半寬和高
  behind(q, x, z, wide, tall, dt) {
    const { sim } = this.view, hid = u => !u.gone && u.z < z - .05 && (z - u.z) * SLOPE < tall && Math.abs(u.x - x) < wide, now = q.thin ?? 1;
    return q.thin = sim?.heroes.some(hid) || sim?.foes.some(hid) ? max(THIN, now - AWAY * dt) : min(1, now + BACK * dt);
  }
  // 角色身上某個高度的位置；near 是往鏡頭靠多少（負的就是在角色後面）
  at(x, z, h = 1.1, near = 1.3) { return this.stage.lift(x, z, h, near + this.fore, footing(x, z)); }
  // 打在 a 身上的特效。自己常常被排到怪物前面（ahead），還會再描一次在特效上面，所以打在自己身上的要跟著往前、最後才畫
  on(a, draw) {
    const { vfx } = this, was = [this.fore, vfx.over]; this.fore = max(0, a.ahead ?? 0); vfx.over = a === this.view.actors.mine(); draw(); [this.fore, vfx.over] = was;
  }
  // 一直掛在 a 身上的東西：也跟著往前。front：畫在自己前面的（near 大於 0）要排在自己上面，後面的照舊（parts.js 的 stay.face 會看）
  wear(a, draw) { const was = this.fore; this.fore = max(0, a.ahead ?? 0); this.front = a === this.view.actors.mine(); draw(); this.fore = was; this.front = false; }
  // 面向鏡頭的一張圖
  face(code, x, z, { h = 1.1, near = 1.3, size = [1, 2], delay = 0, ...more } = {}) { const p = this.at(x, z, h, near); this.vfx.add({ look: code, x: p.x, y: p.y, z: p.z, size: [size[0] * p.k, size[1] * p.k], mode: MODE.face, delay, glow: ink(code), ...more }); }
  // 平貼在地上的一張圖。畫好的圈是斜看的橢圓（round），攤平時前後拉長一倍才會變回圓的，size 是半徑；其他圖 size 是寬度
  flat(code, x, z, { y = .07, size = [2, 4], round = true, ...more } = {}) { this.vfx.add({ look: code, x, y: footing(x, z) + y, z, size: round ? [size[0] * ROUND, size[1] * ROUND] : size, wide: round ? .5 : 1, mode: MODE.flat, glow: ink(code), ...more }); }
  // 直立在地上的一張圖（火柱、光柱），底邊貼著地面往上長
  stand(code, x, z, { size = [3, 4], forward = .1, ...more } = {}) { this.vfx.add({ look: code, x, y: footing(x, z), z: z + forward, size, mode: MODE.rise, glow: ink(code), ...more }); }
  aim(dx, dz) { return atan2(-dz * TILT, dx); }
  turn(dx, dz) { return atan2(dz, dx); }

  light(x, z, radius, color, life = .3, h = 1.2) { const { gain: g, icy } = this.vfx, c = chill(color, icy); flash(x, footing(x, z) + h, z + .5, radius, g === 1 ? c : c.map(v => v * g), life); }
  // 四散的火花：沿著飛的方向拉長
  sparks(x, z, n, { h = 1, speed = [4, 9], up = [1, 5], size = [.10, .02], long = 7, color = [1, .8, .5], life = [.18, .38], dir = null, arc = TAU, g = 12, drag = 2.5, glow = 1, look: code = FX2.dot } = {}) {
    const p = this.at(x, z, h, .8), base = dir ? atan2(dir[1], dir[0]) : 0;
    for (let i = 0; i < n; i++) { const a = base + (random() - .5) * arc, v = spread(...speed); this.vfx.add({ look: code, x: p.x, y: p.y, z: p.z, vx: cos(a) * v, vz: sin(a) * v, vy: spread(...up), g, drag, size, wide: long, color, glow, mode: MODE.fly, life: spread(...life), fadeOut: .5 }); }
  }
  // 碎片：會旋轉、會落地彈一下
  bits(code, x, z, n, { h = 1, speed = [2, 5], up = [3, 6], size = [.3, .2], color = [1, 1, 1], life = [.5, .9], g = 14, glow = 0, alpha = 1, arc = TAU, dir = null } = {}) {
    const p = this.at(x, z, h, .6), base = dir ? atan2(dir[1], dir[0]) : 0;
    for (let i = 0; i < n; i++) { const a = base + (random() - .5) * arc, v = spread(...speed), s = spread(.7, 1.3); this.vfx.add({ look: code, x: p.x, y: p.y, z: p.z, vx: cos(a) * v, vz: sin(a) * v, vy: spread(...up), g, drag: 1.2, rot: random() * TAU, spin: spread(-9, 9), size: [size[0] * s, size[1] * s], color, glow, alpha, floor: true, life: spread(...life), fadeOut: .35 }); }
  }
  // 一小撮火（或染成青色、紫色的氣）：尖端朝上竄。rot 可以改成往後飄
  lick(x, y, z, { size = [.8, .2], color = [1, .45, .14], alpha = .85, life = .35, vy = 1.4, rot = spread(-.5, .5), glow = .5, ...more } = {}) { this.vfx.add({ look: pickOne(LICKS), x, y, z, vy, rot, spin: spread(-1.4, 1.4), size, color: color.map(c => c * HOT), alpha, glow, life, fadeOut: .6, ...more }); }
  dust(x, z, n = 4, { r = .4, size = [.5, 1.3], color = null, alpha = .34, speed = 1.4, up = .5, life = [.4, .8] } = {}) {
    const tone = color ?? this.ground(x, z);
    for (let i = 0; i < n; i++) { const a = random() * TAU, v = spread(.3, 1) * speed, p = this.at(x + cos(a) * r, z + sin(a) * r, .16 + size[0] * .22, .3 + size[1] * .35); this.vfx.add({ look: pickOne([FX2.puff, FX2.smoke]), x: p.x, y: p.y, z: p.z, vx: cos(a) * v, vz: sin(a) * v, vy: spread(.2, 1) * up, drag: 2.4, rot: random() * TAU, spin: spread(-1, 1), size: [size[0] * spread(.7, 1.2), size[1] * spread(.8, 1.2)], color: tone, alpha: alpha * THIN_DUST, glow: 0, life: spread(...life), fadeOut: .8, fadeIn: .1 }); }
  }
  // 揚起的塵土跟著地盤變色：春夏灰白、秋天帶一點落葉色、冬天雪白。只吃整體亮度，不吃夜裡的藍色
  ground(x, z) { const t = this.view.tint, c = x < 0 && z < 0 ? [.95, .98, 1.05] : x < 0 ? [.98, .84, .70] : [.93, .93, .94], l = (t[0] + t[1] + t[2]) / 3 * 1.02; return [c[0] * l, c[1] * l, c[2] * l]; }
  shake(v, x, z) { const f = this.stage.focus, d = x === undefined ? 0 : hypot(x - f.x, z - f.z); this.stage.shake(v * exp(-d * d / 260)); }
}
export { FX, FX2, MODE, look };
