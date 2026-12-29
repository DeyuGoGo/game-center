// 對局狀態與主迴圈：兵線、建築、野怪、武將、投射物、碰撞。
import * as D from '../data.js';
import * as M from './map.js';
import './skills.js';
import { botThink } from './ai.js';
import {
  spawnUnit, recalcHero, updateVision, runTimers, emit, rand, canAttack, inRange, startAttack, updateAttack,
  navigate, runCastOrder, finishCast, interrupt, updateProjectiles, updateMissiles, isStructure,
  isLaneCreep, isHero, visibleTo, isInvulnerable, message,
} from './combat.js';

function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function statsFrom(def) {
  return {
    hp: def.hp, maxHp: def.hp, armor: def.armor, dmgMin: def.dmg[0], dmgMax: def.dmg[1], range: def.range,
    bat: def.bat, attackPoint: def.attackPoint, radius: def.radius, projectile: def.projectile ?? null,
  };
}

function spawnStructure(g, kind, team, p, extra = {}) {
  const def = D.STRUCTURES[kind];
  return spawnUnit(g, { kind, team, name: def.name, x: p.x, y: p.y, facing: team ? Math.PI * 1.25 : Math.PI * 0.25, ...statsFrom(def), acquire: def.range, ...extra });
}

function spawnHero(g, team, key, bot) {
  const def = D.HEROES[key], f = g.fountains[team];
  const p = M.nearestOpen(f.x + (team ? -60 : 60), f.y + (team ? -380 : 380));
  const h = spawnUnit(g, {
    kind: 'hero', team, heroKey: key, name: def.name, x: p.x, y: p.y, facing: team ? Math.PI * 1.25 : Math.PI * 0.25,
    radius: def.radius, range: def.range, bat: def.bat, attackPoint: def.attackPoint, projectile: def.projectile ?? null,
    acquire: 650, level: 1, xp: 0, skillPoints: 1, gold: D.START_GOLD, kills: 0, deaths: 0, lastHits: 0, denies: 0,
    respawnAt: 0, items: Array(D.INVENTORY_SIZE).fill(null), isBot: bot,
    skills: def.skills.map(id => ({ id, rank: 0, cdUntil: 0 })),
    ai: { nextThink: 0, mode: 'lane', offset: rand(g, -120, 120) },
  });
  recalcHero(h);
  h.hp = h.maxHp;
  h.mana = h.maxMana;
  return h;
}

export function createGame({ heroes, bots = [false, true], difficulty = 'normal', seed = Date.now() }) {
  const g = {
    time: 0, nextId: 0, units: [], byId: new Map(), projectiles: [], missiles: [], timers: [], dangers: [],
    events: [], messages: [], rng: makeRng(seed), nextWave: D.WAVE.first, waves: 0, winner: null, difficulty,
    visible: [new Uint8Array(D.GRID * D.GRID), new Uint8Array(D.GRID * D.GRID)],
    explored: [new Uint8Array(D.GRID * D.GRID), new Uint8Array(D.GRID * D.GRID)],
    visionAt: 0, heroAggro: [null, null], heroes: [], towers: [[], []], bases: [], fountains: [], shops: [], camps: [],
    firstBlood: false,
  };
  for (const team of [0, 1]) {
    g.bases.push(spawnStructure(g, 'base', team, M.BASES[team]));
    g.towers[team] = M.TOWERS[team].map((p, tier) => spawnStructure(g, 'tower', team, p, { tier }));
    g.fountains.push(spawnStructure(g, 'fountain', team, M.FOUNTAINS[team]));
    g.shops.push(spawnStructure(g, 'shop', team, M.SHOPS[team]));
  }
  g.camps = M.CAMPS.map((p, i) => ({ id: i, x: p.x, y: p.y, respawnAt: 30, units: [] }));
  g.heroes = [spawnHero(g, 0, heroes[0], bots[0]), spawnHero(g, 1, heroes[1], bots[1])];
  updateVision(g);
  message(g, '歡迎來到中路合戰！摧毀西軍本陣即可獲勝。', '#ffe8a8');
  return g;
}

// ---- 兵線 ----
function spawnWave(g) {
  g.waves += 1;
  const growth = 1 + Math.min(D.WAVE.growthCap, D.WAVE.growth * (g.waves - 1));
  const siege = g.waves % D.WAVE.siegeEvery === 0;
  const kinds = [...Array(D.WAVE.melee).fill('melee'), ...Array(D.WAVE.ranged).fill('ranged'), ...(siege ? ['siege'] : [])];
  for (const team of [0, 1]) {
    kinds.forEach((kind, i) => {
      const def = D.CREEPS[kind];
      const s = team === 0 ? 150 - i * 80 : M.LANE_LENGTH - 150 + i * 80;
      const p = M.lanePoint(s);
      const stats = statsFrom(def);
      spawnUnit(g, {
        kind, team, name: def.name, x: p.x, y: p.y, ...stats, hp: def.hp * growth, maxHp: def.hp * growth,
        dmgMin: def.dmg[0] * growth, dmgMax: def.dmg[1] * growth, speed: def.speed, acquire: def.acquire,
        gold: def.gold, xp: def.xp, vsStructure: def.vsStructure, vsHero: def.vsHero,
        laneOffset: rand(g, -80, 80), facing: team ? Math.PI * 1.25 : Math.PI * 0.25,
      });
    });
  }
  g.nextWave += D.WAVE.interval;
}

function acquireNearest(g, u, radius, preferCreeps = true) {
  let best = null, bestScore = Infinity;
  for (const v of g.units) {
    if (!canAttack(g, u, v)) continue;
    const d = Math.hypot(v.x - u.x, v.y - u.y) - v.radius;
    if (d > radius) continue;
    const score = d + (preferCreeps && isHero(v) ? 300 : 0) + (isStructure(v) ? 150 : 0);
    if (score < bestScore) { bestScore = score; best = v; }
  }
  return best;
}

function aggroTarget(g, u) {
  const ag = g.heroAggro[u.team];
  if (!ag || ag.until <= g.time) return null;
  const a = g.byId.get(ag.id);
  return a && canAttack(g, u, a) && Math.hypot(a.x - u.x, a.y - u.y) < u.acquire + 100 ? a : null;
}

function creepTick(g, u, dt) {
  const state = updateAttack(g, u);
  if (state) return;
  if (g.time >= u.thinkAt) {
    u.thinkAt = g.time + 0.3;
    let t = g.byId.get(u.targetId);
    const laneDrift = M.distToLane(u.x, u.y);
    if (!canAttack(g, u, t) || Math.hypot(t.x - u.x, t.y - u.y) > u.acquire + 250 || laneDrift > 650) t = null;
    t = aggroTarget(g, u) ?? t ?? acquireNearest(g, u, u.acquire);
    u.targetId = t?.id ?? null;
  }
  const t = g.byId.get(u.targetId);
  u.moving = false;
  if (t && canAttack(g, u, t)) {
    if (inRange(u, t)) startAttack(g, u, t);
    else navigate(g, u, t.x, t.y, dt);
    return;
  }
  const dir = u.team === 0 ? 1 : -1;
  const s = M.laneProgress(u.x, u.y) + dir * 160;
  const p = M.lanePoint(s);
  const nx = p.x + u.laneOffset * 0.7, ny = p.y - u.laneOffset * 0.7;
  navigate(g, u, M.isOpen(nx, ny) ? nx : p.x, M.isOpen(nx, ny) ? ny : p.y, dt);
}

// ---- 野怪 ----
function spawnCamp(g, camp) {
  camp.units = [['alpha', 0, 0], ['wolf', 90, 70], ['wolf', -90, 70]].map(([kind, ox, oy]) => {
    const def = D.CREEPS[kind];
    const p = M.nearestOpen(camp.x + ox, camp.y + oy);
    return spawnUnit(g, {
      kind, team: D.NEUTRAL, name: def.name, x: p.x, y: p.y, ...statsFrom(def), speed: def.speed, acquire: def.acquire,
      gold: def.gold, xp: def.xp, campId: camp.id, home: { x: p.x, y: p.y }, facing: rand(g, 0, 6.28),
    });
  });
}

function updateCamps(g) {
  for (const camp of g.camps) {
    const alive = camp.units.some(u => u.alive);
    if (alive) continue;
    if (camp.units.length && !camp.clearedAt) camp.clearedAt = g.time;
    if (camp.units.length && g.time < camp.clearedAt + D.CAMP_RESPAWN) continue;
    if (!camp.units.length && g.time < camp.respawnAt) continue;
    if (g.heroes.some(h => h.alive && Math.hypot(h.x - camp.x, h.y - camp.y) < 700)) continue;
    camp.clearedAt = 0;
    spawnCamp(g, camp);
  }
}

function neutralTick(g, u, dt) {
  if (updateAttack(g, u)) return;
  let t = g.byId.get(u.targetId);
  const fromHome = Math.hypot(u.x - u.home.x, u.y - u.home.y);
  if (t && (!t.alive || t.hiddenUntil > g.time || fromHome > 850 || Math.hypot(t.x - u.home.x, t.y - u.home.y) > 950)) {
    u.targetId = null;
    t = null;
  }
  u.moving = false;
  if (t) {
    if (inRange(u, t)) startAttack(g, u, t);
    else navigate(g, u, t.x, t.y, dt);
    return;
  }
  if (fromHome > 30) navigate(g, u, u.home.x, u.home.y, dt);
  else if (u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.25 * dt);
}

// ---- 建築 ----
function structureTick(g, u) {
  if (u.kind === 'shop' || updateAttack(g, u)) return;
  let t = g.byId.get(u.targetId);
  if (!canAttack(g, u, t) || !inRange(u, t)) t = null;
  if (u.kind === 'fountain') {
    t = g.heroes.find(h => h.team !== u.team && h.alive && inRange(u, h)) ?? null;
  } else {
    const ag = aggroTarget(g, u);
    if (ag && inRange(u, ag)) t = ag;
    if (!t) t = acquireNearest(g, u, u.range + u.radius, true);
  }
  u.targetId = t?.id ?? null;
  if (t && inRange(u, t)) startAttack(g, u, t);
}

// ---- 武將 ----
function respawn(g, h) {
  const f = g.fountains[h.team];
  const p = M.nearestOpen(f.x + (h.team ? -60 : 60), f.y + (h.team ? -380 : 380));
  Object.assign(h, { alive: true, x: p.x, y: p.y, px: p.x, py: p.y, hp: h.maxHp, mana: h.maxMana, order: null, path: null, stunUntil: 0, rootUntil: 0, slowUntil: 0, airUntil: 0, z: 0 });
  h.mods = [];
  emit(g, { type: 'respawn', id: h.id });
  if (h.isBot) h.ai.mode = 'lane';
}

function regen(g, h, dt) {
  const atFountain = Math.hypot(h.x - g.fountains[h.team].x, h.y - g.fountains[h.team].y) < D.FOUNTAIN_RANGE;
  h.hp = Math.min(h.maxHp, h.hp + (h.hpRegen + (atFountain ? h.maxHp * 0.06 : 0)) * dt);
  h.mana = Math.min(h.maxMana, h.mana + (h.manaRegen + (atFountain ? h.maxMana * 0.06 : 0)) * dt);
}

function idle(g, h, hold) {
  if (h.isBot) return;
  const t = acquireNearest(g, h, h.range + h.radius + (hold ? 40 : 160), true);
  if (!t || (isStructure(t) && !hold && isInvulnerable(g, t))) return;
  if (inRange(h, t)) startAttack(g, h, t);
  else if (!hold) navigate(g, h, t.x, t.y, 0.05);
}

function runOrder(g, h, dt) {
  const o = h.order;
  h.moving = false;
  if (!o) return idle(g, h, false);
  if (o.type === 'hold') return idle(g, h, true);
  if (o.type === 'move') { if (navigate(g, h, o.x, o.y, dt)) h.order = null; return; }
  if (o.type === 'cast') return runCastOrder(g, h, o, dt);
  if (o.type === 'attack') {
    const t = g.byId.get(o.targetId);
    if (!canAttack(g, h, t, true)) { h.order = null; return; }
    if (inRange(h, t)) startAttack(g, h, t);
    else navigate(g, h, t.x, t.y, dt);
    return;
  }
  if (o.type === 'attackMove') {
    const t = acquireNearest(g, h, h.acquire, true);
    if (t) {
      if (inRange(h, t)) startAttack(g, h, t);
      else navigate(g, h, t.x, t.y, dt);
    } else if (navigate(g, h, o.x, o.y, dt)) h.order = null;
  }
}

function tickChannel(g, h) {
  const c = h.channel;
  if (c.targetId) {
    const t = g.byId.get(c.targetId);
    if (!t || !t.alive || !visibleTo(g, h.team, t) || Math.hypot(t.x - h.x, t.y - h.y) > c.maxRange) {
      h.channel = null;
      return;
    }
    h.facing = Math.atan2(t.y - h.y, t.x - h.x);
  }
  if (g.time >= c.until) {
    h.channel = null;
    c.finish();
  }
}

function heroTick(g, h, dt) {
  if (!h.alive) { if (g.time >= h.respawnAt) respawn(g, h); return; }
  regen(g, h, dt);
  if (h.motion) { if (h.motion.update(g, h, dt)) h.motion = null; return; }
  if (h.stunUntil > g.time || h.airUntil > g.time) { interrupt(g, h); h.moving = false; return; }
  if (h.channel) { tickChannel(g, h); return; }
  if (h.cast) { if (g.time >= h.cast.at) finishCast(g, h); return; }
  const state = updateAttack(g, h);
  if (state === 'busy') return;
  if (state === 'backswing') {
    if (h.order?.type === 'move' || h.order?.type === 'cast') h.attack = null;
    else return;
  }
  if (h.isBot) botThink(g, h);
  runOrder(g, h, dt);
}

// ---- 碰撞 ----
function separate(g) {
  const list = g.units.filter(u => u.alive && u.kind !== 'shop' && u.airUntil <= g.time && u.hiddenUntil <= g.time);
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      const sa = isStructure(a), sb = isStructure(b);
      if (sa && sb) continue;
      const min = a.radius + b.radius - (sa || sb ? 0 : 14);
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= min || d < 0.01) continue;
      const push = min - d, ux = dx / d, uy = dy / d;
      const wa = sa || a.motion ? 0 : sb || b.motion ? 1 : isHero(a) ? 0.25 : isHero(b) ? 0.75 : 0.5;
      shove(a, -ux * push * wa, -uy * push * wa);
      shove(b, ux * push * (1 - wa), uy * push * (1 - wa));
    }
  }
}

function shove(u, dx, dy) {
  if (!dx && !dy) return;
  if (M.isOpen(u.x + dx, u.y + dy)) { u.x += dx; u.y += dy; }
}

export function tick(g) {
  if (g.winner !== null) return;
  const dt = D.DT;
  g.time += dt;
  for (const u of g.units) { u.px = u.x; u.py = u.y; }
  runTimers(g);
  if (g.time >= g.nextWave) spawnWave(g);
  updateCamps(g);
  for (const h of g.heroes) if (h.alive) h.gold += D.PASSIVE_GOLD * dt;
  if (g.time >= g.visionAt) { updateVision(g); g.visionAt = g.time + 0.2; }
  g.dangers = g.dangers.filter(z => z.until > g.time);
  for (const u of g.units) {
    if (g.winner !== null) break;
    if (isHero(u)) heroTick(g, u, dt);
    else if (!u.alive) continue;
    else if (u.stunUntil > g.time || u.airUntil > g.time) { u.moving = false; u.attack = null; }
    else if (isStructure(u)) structureTick(g, u);
    else if (u.team === D.NEUTRAL) neutralTick(g, u, dt);
    else if (isLaneCreep(u)) creepTick(g, u, dt);
  }
  updateMissiles(g, dt);
  updateProjectiles(g, dt);
  separate(g);
  if (g.units.some(u => !u.alive && !isHero(u) && !isStructure(u) && g.time - u.diedAt > 4)) {
    g.units = g.units.filter(u => u.alive || isHero(u) || isStructure(u) || g.time - u.diedAt <= 4);
    for (const [id, u] of g.byId) if (!g.units.includes(u)) g.byId.delete(id);
  }
}

