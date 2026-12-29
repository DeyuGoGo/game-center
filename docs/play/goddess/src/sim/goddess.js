// 女神：不能動，血條叫「睡眠」。被吵到六成、三成時會翻身，一口氣把旁邊的敵人掃開。大家可以花錢讓她睡得更熟。
import { alive, emit, foesIn, hurt, shoveFrom, stun, ticks } from './combat.js';
import { stats } from './stats.js';

const SOFTER = .06, THICKER = 500, SLEEPIER = 3, MUFFLED = 8; // 每送一次：少聽到幾成、上限多多少、每秒多睡回多少、耳塞擋幾下
export const GIFTS = {
  mask: { name: '眼罩', text: `女神受到的吵鬧少 ${SOFTER * 100}%`, cost: [300, 450, 650, 900, 1200] },
  quilt: { name: '棉被', text: `睡眠上限加 ${THICKER}`, cost: [300, 450, 650, 900, 1200] },
  pillow: { name: '枕頭', text: `每秒多補 ${SLEEPIER} 點睡眠`, cost: [300, 450, 650, 900, 1200] },
  plug: { name: '耳塞', text: `每 40／32／24 秒，幫她擋掉 ${MUFFLED} 下普通攻擊`, cost: [400, 650, 950] },
};
const TOSS_AT = [.6, .3], TOSS_R = 15, CALM = 5, DOZE = 3; // 安靜幾秒後開始慢慢睡回去、每秒睡回多少
const BESIDE = 9, FEW = 8, MORE = .3; // 床邊多遠以內算數；幾隻以內每隻照算，再多的每隻只算三成：一路沒守住很糟，但還有時間趕回來
export const giftCost = (goddess, id) => GIFTS[id]?.cost[goddess.gifts[id]] ?? null;

export function give(world, u, id) {
  const g = world.goddess, cost = giftCost(g, id);
  if (cost === null || u.gold < cost) return false;
  u.gold -= cost; u.tally.spent += cost; u.tally.gifts++; g.gifts[id]++; g.giftAt = world.tick;
  if (id === 'mask') world.goddessTaken = world.hardTaken * (1 - SOFTER * g.gifts.mask);
  if (id === 'quilt') { g.base = { ...g.base, hp: g.base.hp + THICKER }; g.stale = true; stats(g); }
  if (id === 'plug') g.plug = MUFFLED;
  emit(world, { t: 'gift', u: u.id, id, n: g.gifts[id] });
  return true;
}

function toss(world, g) {
  g.tossed++; g.tossAt = world.tick;
  emit(world, { t: 'toss', r: TOSS_R });
  for (const f of foesIn(world, 0, 0, TOSS_R)) {
    hurt(world, null, f, f.boss ? stats(f).hp * .05 : 120 + stats(f).hp * .45, { kind: 'skill', school: 'true' });
    shoveFrom(world, f, 0, 0, 5, .4); stun(world, f, 1.2, null);
  }
}

export function stepGoddess(world) {
  const g = world.goddess, s = stats(g);
  if (!alive(g)) return;
  const crowd = foesIn(world, 0, 0, BESIDE).filter(f => !f.boss).length; world.racket = crowd <= FEW ? 1 : (FEW + (crowd - FEW) * MORE) / crowd;
  const quiet = world.tick - g.hitAt > ticks(CALM);
  g.hp = Math.min(s.hp, g.hp + ((quiet ? DOZE : 0) + SLEEPIER * g.gifts.pillow) / 30);
  if (g.gifts.plug && world.tick % ticks(48 - 8 * g.gifts.plug) === 0) g.plug = MUFFLED;
  if (g.tossed < TOSS_AT.length && g.hp / s.hp < TOSS_AT[g.tossed]) toss(world, g);
}

const BOTHER = 75, NEAR = 10; // 被吵到之後皺眉幾拍；頭目走到多近她就睡不安穩
const uneasy = ({ tick, goddess, foes }) => tick - goddess.hitAt < BOTHER || foes.some(f => f.boss && alive(f) && f.x * f.x + f.z * f.z < NEAR * NEAR);
// 女神現在的表情：畫面上的她和上方的小頭像用同一個判斷。只給畫面用，不影響規則
export function faceOf(world) {
  const g = world.goddess, k = g.hp / stats(g).hp, since = at => at !== undefined && world.tick - at < 80;
  if (world.over) return world.over.win ? 'happy' : 'angry';
  if (since(g.tossAt)) return 'toss';
  if (since(g.giftAt) && k > .5) return 'dream';
  return k < .3 ? 'toss' : k < .62 || uneasy(world) ? 'frown' : 'sleep'; // 睜開眼睛的兩張只留給結局
}
