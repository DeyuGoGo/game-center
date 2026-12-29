// 畫面外的事：沿著螢幕邊緣放一塊小牌子加箭頭，指出女神、頭目、寶箱、求救的人在哪個方向。
import { FOES } from '../sim/foe-types.js';
import { PING } from './minimap.js';
import { bossHead, chestHead, foeHead, goddessHead, heroHead, plaque } from './portraits.js';
import { NEWBIE, fronts } from './guide.js';
import { FACE } from '../view/finale.js';

// 牌子貼著螢幕邊，碰到介面的底板就往中間退，退到不碰為止。EDGE：離左右、上、下邊多遠　ROOM：牌子連箭頭和字要空出多大（半寬、半高）　ABOVE：下面那排的上緣再多空一點，那裡有加點的按鈕　RISE：從畫面中心往上多少的地方往外指　EASE：牌子換位置多快，差超過 LEAP 就直接換過去
// BADGE：牌子多大　REACH：箭頭離牌子中心多遠　APART：兩塊牌子（連同上面的字）至少隔多遠
const EDGE = [62, 66, 70], ROOM = [58, 62], ABOVE = 36, RISE = 22, EASE = 11, LEAP = 260, BADGE = 46, REACH = 43, APART = 112, HIT = 45, DANGER = '#ff2b3a', LILAC = '#a78bfa', GOLD = '#ffc247', { abs, atan2, cos, exp, hypot, max, min, sin } = Math;
function arrow(g, x, y, turn, color, s) {
  g.save(); g.translate(x, y); g.rotate(turn); g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * .5, -s * .85); g.lineTo(-s * .12, 0); g.lineTo(-s * .5, s * .85); g.closePath(); g.lineJoin = 'round'; g.lineWidth = s * .5; g.strokeStyle = 'rgba(8,9,14,.92)'; g.stroke(); g.fillStyle = color; g.fill(); g.restore();
}
// 從畫面中間往某個方向看，牌子該放在哪裡
function placer({ w, h, unit: u, holes }) {
  const cx = w / 2, cy = h / 2 - RISE * u, [side, top, foot] = EDGE.map(v => v * u), slab = (at, way, from, to) => abs(way) < 1e-6 ? [at > from && at < to ? -Infinity : Infinity, Infinity] : [(from - at) / way, (to - at) / way].sort((a, b) => a - b);
  return turn => {
    const c = cos(turn), s = sin(turn); let far = min(slab(cx, c, side, w - side)[1], slab(cy, s, top, h - foot)[1]);
    const walls = holes.map(r => { const [x0, x1] = slab(cx, c, r.x - ROOM[0] * u, r.x + r.w + ROOM[0] * u), [y0, y1] = slab(cy, s, r.y - (ROOM[1] + (r.y > cy ? ABOVE : 0)) * u, r.y + r.h + ROOM[1] * u); return [max(x0, y0), min(x1, y1)]; }).filter(([from, to]) => from > 0 && from < to).sort((a, b) => b[0] - a[0]);
    for (const [from, to] of walls) if (far > from && far < to) far = from;
    return [cx + c * far, cy + s * far];
  };
}
// 兩塊牌子太近就沿著邊往兩旁讓開；箭頭還是指著真正的方向
function part(a, b, place, gap) {
  const [ax, ay] = place(a.turn), [bx, by] = place(b.turn), d = hypot(ax - bx, ay - by); if (d >= gap) return;
  const push = (sin(b.turn - a.turn) >= 0 ? 1 : -1) * (gap - d) / gap * .1; a.turn -= push; b.turn += push;
}
// 蓋到女神的臉、頭目的身體也要讓開。x、y：在畫面上的位置，room：要離多遠
function dodge(a, place, [x, y, room]) {
  const away = turn => { const [px, py] = place(turn); return hypot(px - x, py - y); }, d = away(a.turn); if (d >= room) return;
  a.turn += (away(a.turn + .05) >= d ? 1 : -1) * (.03 + (room - d) / room * .2);
}
function spread(list, place, gap, solid) {
  for (let pass = 0; pass < 12; pass++) { for (const a of list) for (const it of solid) dodge(a, place, it); list.forEach((a, i) => { for (const b of list.slice(i + 1)) part(a, b, place, gap); }); }
}
function faceSpot(o, u) { const [x, y, z, r] = FACE, [fx, fy] = o.spot(x, y, z, 0); return [fx, fy, o.spot(x + r, y, z, 0)[0] - fx + BADGE * u * .7]; }
function bodySpot(o, a, u) { const { tall } = FOES[a.u.type], [x, y] = o.spot(a.x, 0, a.z, tall * .5); return [x, y, o.spot(a.x + tall * .42, 0, a.z, tall * .5)[0] - x + BADGE * u * .7]; } // 倒在地上的也算
const LEAD = 2, BUSY = 15; // 最多指幾路、敵人多近就不用再指
function incoming({ show, world: w, me: u }) {
  if (w.wave > NEWBIE || u.gone || w.foes.some(f => !f.gone && hypot(f.x - u.x, f.z - u.z) < BUSY)) return [];
  return fronts(w).sort((a, b) => hypot(a.x - u.x, a.z - u.z) - hypot(b.x - u.x, b.z - u.z)).slice(0, LEAD).map(f => [f.season, f.x, f.z, DANGER, '怪從這裡來', () => foeHead(show.cast.troupes[f.type])]);
}
// 每一塊：認得出是同一個東西的代號、在地圖上的位置、顏色、字、畫誰的頭、（頭目）多高
function wanted(play) {
  const { show, world: w, pings } = play;
  const list = incoming(play).concat(pings.map(p => [p, p.x, p.z, PING[p.type], p.name, () => heroHead(w.byId[p.u])]));
  if (w.tick - w.goddess.hitAt < HIT) list.push(play.top.danger ? ['goddess', 0, 0, DANGER, '女神快醒了', goddessHead] : ['goddess', 0, 0, LILAC, '女神', goddessHead]);
  for (const f of w.foes) if (f.boss && !f.gone) list.push([f.id, f.x, f.z, DANGER, f.snooze ? '快來按' : '頭目', () => bossHead(show.cast.troupes[f.type], f.type), FOES[f.type].tall]);
  if (w.chest && !w.chest.opened) list.push(['chest', w.chest.x, w.chest.z, GOLD, `寶箱 ${max(0, Math.ceil((w.chest.until - w.tick) / 30))} 秒`, chestHead]);
  return list;
}
// 頭目那麼大一隻，身體露出三成以上就不用再指
const BARS = [186, 190], ENOUGH = .3;
function inView(o, [x, z, tall], u) { const [px, low] = o.spot(x, 0, z, 0), [, top] = o.spot(x, 0, z, tall); return px > -30 * u && px < o.w + 30 * u && (min(low, o.h - BARS[1] * u) - max(top, BARS[0] * u)) / max(1, low - top) > ENOUGH; }
// 牌子剛好壓在隊友身上時變透明。tags 是每個人頭上血條的位置，身體在它下面一點
function veil(o, x, y, u) { const d = min(999, ...o.tags.map(t => hypot(t.x - x, t.y + 34 * u - y))); return .34 + .66 * min(1, max(0, (d - 48 * u) / (40 * u))); }
export function drawEdges(play, dt) {
  const { show } = play, o = show.overlay, { g, w: W, h: H, unit: u } = o, beat = 1 + .1 * sin(performance.now() / 130), out = [], old = play.badges ?? new Map();
  play.pings = play.pings.filter(p => (p.t += dt) < 3); play.badges = new Map();
  if (play.ending || play.intro > 0 || play.plain || play.shop.edge) return; // plain：拍影片、沒有操作列的時候不放牌子。開著商店時也收起來，不要擠在自己身上
  for (const [key, x, z, color, label, head, tall] of wanted(play)) {
    if (tall && inView(o, [x, z, tall], u)) continue;
    const [px, py] = o.spot(x, 0, z, 1.2); if (px > 20 && px < W - 20 && py > 70 * u && py < H - 60 * u) continue;
    // 太遠的點投影會不準，直接用地圖上的方向
    const aim = atan2((z - show.stage.focus.z) * .72, x - show.stage.focus.x - show.slip); out.push({ key, aim, turn: aim, color, label, head });
  }
  const place = placer(o); spread(out, place, APART * u, [faceSpot(o, u), ...[...show.actors.map.values()].filter(a => a.u.boss).map(a => bodySpot(o, a, u))]);
  for (const { key, aim, turn, color, label, head } of out) {
    const [tx, ty] = place(turn), last = old.get(key), was = last && hypot(tx - last.x, ty - last.y) < LEAP * u ? last : null, k = was ? 1 - exp(-dt * EASE) : 1, ex = was ? was.x + (tx - was.x) * k : tx, ey = was ? was.y + (ty - was.y) * k : ty, seen = min(1, (was?.seen ?? 0) + dt * 5); play.badges.set(key, { x: ex, y: ey, seen });
    g.globalAlpha = veil(o, ex, ey, u) * seen; arrow(g, ex + cos(aim) * REACH * u, ey + sin(aim) * REACH * u, aim, color, 15 * u * beat); plaque(g, head(), ex, ey, BADGE * u, color);
    o.outline(label, max(40 * u, min(W - 40 * u, ex)), ey + (sin(aim) > .5 ? -1 : 1) * 37 * u, 14 * u, '#fff', 'GameSans'); g.globalAlpha = 1;
  }
}
