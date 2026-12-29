// 電腦武將：補刀、反補、消耗、閃避、回家補給、推塔、技能連招。
import * as D from '../data.js';
import * as M from './map.js';
import {
  issueOrder, learnSkill, buyItem, useItem, canCast, skillRange, visibleTo, isStructure, isLaneCreep,
  damageRange, armorOf, isInvulnerable, nearShop, attackInterval, skillRank,
} from './combat.js';

const physical = a => (a >= 0 ? 1 - (0.06 * a) / (1 + 0.06 * a) : 1);
const hpRatio = u => u.hp / u.maxHp;
const laneDir = h => (h.team === 0 ? 1 : -1);

function moveTo(g, h, x, y) {
  const o = h.order;
  if (o?.type === 'move' && Math.hypot(o.x - x, o.y - y) < 90) return;
  issueOrder(g, h, { type: 'move', x, y });
}

function attackUnit(g, h, t) {
  if (h.order?.type === 'attack' && h.order.targetId === t.id) return;
  issueOrder(g, h, { type: 'attack', targetId: t.id });
}

function frontStructure(g, team) {
  const [outer, inner] = g.towers[team];
  return outer.alive ? outer : inner.alive ? inner : g.bases[team];
}

function learn(g, h) {
  const order = D.BOT_BUILD[h.heroKey].skills;
  while (h.skillPoints > 0) {
    const seen = [0, 0, 0, 0];
    let learned = false;
    for (const slot of order) {
      seen[slot] += 1;
      if (h.skills[slot].rank < seen[slot] && learnSkill(g, h, slot)) { learned = true; break; }
    }
    if (!learned) learned = [3, 0, 1, 2].some(slot => learnSkill(g, h, slot));
    if (!learned) break;
  }
}

function shop(g, h) {
  if (!nearShop(g, h)) return;
  const owned = key => h.items.some(it => it?.key === key);
  const next = D.BOT_BUILD[h.heroKey].items.find(key => !owned(key));
  if (next && h.gold >= D.ITEMS[next].cost) buyItem(g, h, next);
  const potions = h.items.find(it => it?.key === 'potion')?.charges ?? 0;
  if (potions < 2 && h.gold >= 50) buyItem(g, h, 'potion');
  if (!owned('scroll') && h.gold >= 100 && h.items.filter(Boolean).length >= 2) buyItem(g, h, 'scroll');
}

function goHome(g, h) {
  const f = g.fountains[h.team];
  const far = M.dist(h, f) > 2600;
  const scroll = h.items.findIndex(it => it?.key === 'scroll');
  const foe = g.heroes[1 - h.team];
  if (far && scroll >= 0 && !h.channel && (!foe.alive || M.dist(h, foe) > 1100)) {
    useItem(g, h, scroll);
    return;
  }
  moveTo(g, h, f.x, f.y);
}

function usePotion(g, h) {
  if (h.hp > h.maxHp - 250) return false;
  const slot = h.items.findIndex(it => it?.key === 'potion');
  return slot >= 0 && useItem(g, h, slot);
}

function dodge(g, h, diff) {
  const danger = g.dangers.find(z => z.team !== h.team && z.until > g.time && Math.hypot(h.x - z.x, h.y - z.y) < z.radius + h.radius);
  if (!danger || g.rng() > diff.dodge) return false;
  let dx = h.x - danger.x, dy = h.y - danger.y;
  const d = Math.hypot(dx, dy) || 1;
  if (d < 10) { dx = 1; dy = 0; }
  const p = M.nearestOpen(danger.x + (dx / d) * (danger.radius + 120), danger.y + (dy / d) * (danger.radius + 120));
  issueOrder(g, h, { type: 'move', x: p.x, y: p.y });
  return true;
}

function myHitDamage(g, h, t) {
  return damageRange(g, h)[0] * physical(armorOf(g, t));
}

function incomingDamage(g, t, seconds) {
  let total = 0;
  for (const u of g.units) {
    if (!u.alive || u.team === t.team || isStructure(u) && u.targetId !== t.id) continue;
    if (u.targetId === t.id || u.attack?.targetId === t.id) total += ((u.dmgMin + u.dmgMax) / 2 / attackInterval(g, u)) * seconds * physical(t.armor);
  }
  return total;
}

function lastHit(g, h, diff) {
  const delay = h.attackPoint + (h.projectile ? 500 / h.projectile.speed : 0);
  const near = g.units.filter(u => u.alive && isLaneCreep(u) && M.dist(h, u) < 750 && visibleTo(g, h.team, u));
  let best = null;
  for (const c of near) {
    const enemy = c.team !== h.team;
    if (!enemy && (c.hp > c.maxHp * 0.5 || g.rng() > diff.deny)) continue;
    const predicted = c.hp - incomingDamage(g, c, delay);
    if (predicted <= myHitDamage(g, h, c) + diff.lastHit && predicted > -30) {
      if (!best || (enemy && best.team === h.team)) best = c;
    }
  }
  if (best) {
    attackUnit(g, h, best);
    return true;
  }
  // 沒有能補的刀：先站到快死的小兵旁邊等。
  const soon = near.filter(c => c.team !== h.team && c.hp < myHitDamage(g, h, c) * 2.6)
    .sort((a, b) => a.hp - b.hp)[0];
  if (!soon || underEnemyTower(g, h, soon)) return false;
  const d = M.dist(h, soon), reach = h.range + h.radius + soon.radius - 30;
  if (d <= reach) {
    if (h.order) issueOrder(g, h, { type: 'stop' });
    return true;
  }
  const p = { x: soon.x + ((h.x - soon.x) / d) * reach, y: soon.y + ((h.y - soon.y) / d) * reach };
  moveTo(g, h, p.x, p.y);
  return true;
}

function underEnemyTower(g, h, p = h) {
  const fort = frontStructure(g, 1 - h.team);
  return fort.alive && Math.hypot(p.x - fort.x, p.y - fort.y) < fort.range + fort.radius + 60;
}

function hookClear(g, h, foe) {
  const d = M.dist(h, foe), ux = (foe.x - h.x) / d, uy = (foe.y - h.y) / d;
  return !g.units.some(u => {
    if (u === h || u === foe || !u.alive || isStructure(u)) return false;
    const f = (u.x - h.x) * ux + (u.y - h.y) * uy, side = Math.abs((u.y - h.y) * ux - (u.x - h.x) * uy);
    return f > 0 && f < d && side < D.SKILLS.hook.width / 2 + u.radius;
  });
}

function lead(foe, seconds) {
  return { x: foe.x + ((foe.x - foe.px) / D.DT) * seconds, y: foe.y + ((foe.y - foe.py) / D.DT) * seconds };
}

const tryCast = (g, h, slot, order) => canCast(g, h, slot) && issueOrder(g, h, { type: 'cast', slot, ...order });

const COMBOS = {
  hanzo(g, h, foe, d, roll) {
    if (d < skillRange(h, 3) && hpRatio(foe) < 0.55 && tryCast(g, h, 3, { targetId: foe.id })) return true;
    if (roll && d < skillRange(h, 0) - 60 && hookClear(g, h, foe)) {
      const p = lead(foe, d / D.SKILLS.hook.speed);
      if (tryCast(g, h, 0, p)) return true;
    }
    return roll && d < 620 && tryCast(g, h, 1, { x: foe.x, y: foe.y });
  },
  huang(g, h, foe, d, roll) {
    const ult = D.lv(D.SKILLS.dingjun.damage, Math.max(1, skillRank(h, 3))) * physical(foe.armor);
    if (d < skillRange(h, 3) && foe.hp < ult * 1.1 && tryCast(g, h, 3, { targetId: foe.id })) return true;
    if (roll && d < 720 && tryCast(g, h, 0, { targetId: foe.id })) return true;
    return d < h.range + 80 && hpRatio(foe) < 0.6 && tryCast(g, h, 1, {});
  },
  guan(g, h, foe, d, roll) {
    if (d < 750 && hpRatio(foe) < 0.5 && tryCast(g, h, 3, { x: foe.x, y: foe.y })) return true;
    if (roll && d < 620 && d > 200 && hpRatio(h) > 0.5 && tryCast(g, h, 1, { x: foe.x, y: foe.y })) return true;
    return d < 360 && tryCast(g, h, 0, { targetId: foe.id });
  },
  dosetsu(g, h, foe, d, roll) {
    if (d < 950 && hpRatio(foe) < 0.6 && tryCast(g, h, 3, { x: foe.x, y: foe.y })) return true;
    if (d < 670 && roll && tryCast(g, h, 1, { targetId: foe.id })) return true;
    return roll && d < 820 && tryCast(g, h, 0, lead(foe, 0.55));
  },
};

function tryFight(g, h, foe, diff) {
  const d = M.dist(h, foe);
  if (d > 1300 && h.heroKey !== 'huang') return false;
  const foeSafe = underEnemyTower(g, h, foe);
  const roll = g.rng() < diff.skill;
  if (!foeSafe || hpRatio(foe) < 0.2) {
    if (COMBOS[h.heroKey](g, h, foe, d, roll)) return true;
  }
  const winning = hpRatio(h) > hpRatio(foe) + 0.1 && hpRatio(h) > 0.45;
  if (!foeSafe && d < 700 && (winning || hpRatio(foe) < 0.25)) { attackUnit(g, h, foe); return true; }
  if (!foeSafe && d < h.range + 90 && g.rng() < diff.harass * 0.5) { attackUnit(g, h, foe); return true; }
  return false;
}

function pushStructure(g, h) {
  const fort = frontStructure(g, 1 - h.team);
  if (!fort.alive || isInvulnerable(g, fort) || M.dist(h, fort) > 1100) return false;
  const tankers = g.units.some(u => u.alive && u.team === h.team && isLaneCreep(u) && M.dist(u, fort) < fort.range + fort.radius);
  if (!tankers && fort.targetId !== null && fort.targetId !== h.id) return false;
  if (!tankers && hpRatio(h) < 0.7) return false;
  attackUnit(g, h, fort);
  return true;
}

function avoidTower(g, h) {
  const fort = frontStructure(g, 1 - h.team);
  if (!fort.alive || fort.targetId !== h.id) return false;
  const back = M.lanePoint(M.laneProgress(h.x, h.y) - laneDir(h) * 500);
  moveTo(g, h, back.x, back.y);
  return true;
}

function farm(g, h) {
  const creeps = g.units.filter(u => u.alive && isLaneCreep(u) && u.team !== h.team && M.dist(h, u) < h.range + 260);
  const target = creeps.sort((a, b) => a.hp - b.hp)[0];
  if (!target || target.hp < myHitDamage(g, h, target) * 2.2 || g.rng() < 0.4) return false;
  attackUnit(g, h, target);
  return true;
}

function position(g, h) {
  const dir = laneDir(h);
  const mine = g.units.filter(u => u.alive && u.team === h.team && isLaneCreep(u));
  const myTower = frontStructure(g, h.team);
  let front = M.laneProgress(myTower.x, myTower.y);
  for (const c of mine) front = dir > 0 ? Math.max(front, M.laneProgress(c.x, c.y)) : Math.min(front, M.laneProgress(c.x, c.y));
  let s = front - dir * (h.range < 200 ? 110 : 380);
  const fort = frontStructure(g, 1 - h.team);
  const fortS = M.laneProgress(fort.x, fort.y);
  const tanking = mine.some(c => M.dist(c, fort) < fort.range + fort.radius);
  if (!tanking && !isInvulnerable(g, fort)) {
    const limit = fortS - dir * (fort.range + fort.radius + 160);
    s = dir > 0 ? Math.min(s, limit) : Math.max(s, limit);
  }
  const p = M.lanePoint(s);
  const target = M.nearestOpen(p.x + h.ai.offset * 0.7, p.y - h.ai.offset * 0.7);
  if (Math.hypot(target.x - h.x, target.y - h.y) > 110) moveTo(g, h, target.x, target.y);
}

export function botThink(g, h) {
  const ai = h.ai, diff = D.DIFFICULTY[g.difficulty];
  if (g.time < ai.nextThink) return;
  ai.nextThink = g.time + diff.think * (0.75 + g.rng() * 0.5);
  learn(g, h);
  shop(g, h);
  if (h.cast || h.channel) return;
  const foe = g.heroes[1 - h.team];
  const foeSeen = visibleTo(g, h.team, foe);
  if (ai.mode === 'home') {
    if (hpRatio(h) > 0.82 && h.mana > h.maxMana * 0.4) ai.mode = 'lane';
    else return goHome(g, h);
  }
  const outmatched = foeSeen && foe.hp > h.hp * 1.6 && M.dist(h, foe) < 900;
  const pressured = (foeSeen && M.dist(h, foe) < 1200) || g.time - (h.lastHurtAt ?? -9) < 2;
  if (hpRatio(h) < 0.5 && usePotion(g, h)) return;
  if ((hpRatio(h) < diff.retreat && pressured) || hpRatio(h) < 0.16 || (hpRatio(h) < diff.retreat + 0.15 && outmatched)) {
    if (usePotion(g, h)) return;
    ai.mode = 'home';
    return goHome(g, h);
  }
  if (dodge(g, h, diff)) return;
  if (avoidTower(g, h)) return;
  if (foeSeen && tryFight(g, h, foe, diff)) return;
  if (lastHit(g, h, diff)) return;
  if (pushStructure(g, h)) return;
  if (farm(g, h)) return;
  position(g, h);
}
