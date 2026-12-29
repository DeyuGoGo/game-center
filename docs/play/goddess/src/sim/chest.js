// 寶箱：有幾波一開始，兩條路中間的空地會掉下一個。站在旁邊兩秒多就打得開：全隊都有錢，去開的人多拿一半，再多一瓶藥水。
// 要離開自己那條路才拿得到，所以誰去拿、什麼時候去，得大家商量。
import { DT, pick } from './math.js';
import { CLEARINGS } from './map.js';
import { emit, heroesIn, ticks } from './combat.js';
import { POTIONS } from './items.js';
import { gainGold } from './rewards.js';

const STAY = 46, SHOW = 2.2; // 放多久沒人拿就收走、打開後留在畫面上多久
export const OPEN = 2.4, REACH = 2.6;

export function dropChest(world) {
  const [x, z] = pick(world, CLEARINGS);
  world.chest = { id: world.nextId++, x, z, born: world.tick, until: world.tick + ticks(STAY), hold: 0, opened: 0 };
  emit(world, { t: 'chest', x, z });
}
function openChest(world, c, hands) {
  c.opened = world.tick; const n = 130 + world.wave * 15;
  for (const h of world.heroes) gainGold(world, h, hands.includes(h) ? n * 1.5 : n);
  for (const h of hands) h.potions = Math.min(POTIONS, h.potions + 1);
  emit(world, { t: 'opened', u: hands[0].id, x: c.x, z: c.z, n });
}
export function stepChest(world) {
  const c = world.chest;
  if (!c) return;
  if (c.opened) { if (world.tick > c.opened + ticks(SHOW)) world.chest = null; return; }
  const hands = heroesIn(world, c.x, c.z, REACH);
  c.hold = Math.max(0, c.hold + DT * (hands.length ? .75 + hands.length * .25 : -1));
  if (c.hold >= OPEN) openChest(world, c, hands);
  else if (world.tick > c.until && !hands.length) { world.chest = null; emit(world, { t: 'chestgone', x: c.x, z: c.z }); }
}
