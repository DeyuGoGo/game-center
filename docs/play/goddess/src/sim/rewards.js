// 打倒敵人的金幣與經驗。附近的隊友拿得多，遠處的也有一份，守不同路的人才不會被拉開。
import { near } from './math.js';
import { stats } from './stats.js';

export const TOP_LEVEL = 15, SHARE = 15;
export const NEED = [0, 90, 210, 360, 560, 810, 1120, 1500, 1960, 2520, 3200, 4000, 4950, 6050, 7300]; // 每一級的累計經驗

export function gainXp(world, hero, amount) {
  hero.xp += amount;
  while (hero.level < TOP_LEVEL && hero.xp >= NEED[hero.level]) {
    hero.level++; hero.points++; hero.stale = true;
    if (!hero.gone) { const s = stats(hero); hero.hp = Math.min(s.hp, hero.hp + s.hp * .12); hero.mp = Math.min(s.mp, hero.mp + s.mp * .2); }
    world.events.push({ t: 'level', u: hero.id, n: hero.level });
  }
}
// 不滿一塊的零頭先記著，湊滿了再給
export function gainGold(world, hero, amount, show = true) {
  const sum = amount * stats(hero).gold + hero.change, n = Math.floor(sum); hero.change = sum - n;
  hero.gold += n; hero.tally.gold += n;
  if (show && n > 0) world.events.push({ t: 'gold', u: hero.id, n });
}

export function reward(world, src, foe) {
  const last = src?.kind === 'hero' ? src : world.byId[src?.owner];
  world.kills++;
  for (const hero of world.heroes) {
    const close = !hero.gone && near(hero, foe.x, foe.z, SHARE), share = close ? 1 : .55;
    gainXp(world, hero, foe.xp * share * world.xpRate);
    gainGold(world, hero, foe.gold * (share + (hero === last ? .5 : 0)) * world.goldRate, hero === last);
  }
  for (const id in foe.stole) { const u = world.byId[id]; u.gold += foe.stole[id]; world.events.push({ t: 'gold', u: u.id, n: foe.stole[id] }); } // 牠叼走的錢還給本人
  if (last?.tally) last.tally.kills++;
}
