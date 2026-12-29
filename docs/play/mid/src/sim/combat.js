// 單位、傷害、視野、普攻、指令等共用戰鬥規則。技能實作透過 SKILL_IMPL 掛進來。
import * as D from '../data.js';
import * as M from './map.js';

export const SKILL_IMPL = {};

export const isHero = u => u.kind === 'hero';
export const isStructure = u => u.kind === 'tower' || u.kind === 'base' || u.kind === 'fountain' || u.kind === 'shop';
export const isLaneCreep = u => u.kind === 'melee' || u.kind === 'ranged' || u.kind === 'siege';
export const isNeutral = u => u.team === D.NEUTRAL;
export const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
export const isNight = g => (g.time % D.DAY_LENGTH) / D.DAY_LENGTH >= 0.5;

export function emit(g, e) { g.events.push({ ...e, at: g.time }); }
export function message(g, text, color = '#ffffff') { g.messages.push({ text, color, at: g.time }); }
export function rand(g, lo, hi) { return lo + (hi - lo) * g.rng(); }
export function schedule(g, delay, fn) { g.timers.push({ at: g.time + delay, fn }); }

export function runTimers(g) {
  if (!g.timers.length) return;
  const due = g.timers.filter(t => t.at <= g.time);
  if (!due.length) return;
  g.timers = g.timers.filter(t => t.at > g.time);
  for (const t of due) t.fn();
}

export function spawnUnit(g, fields) {
  const u = {
    id: ++g.nextId, alive: true, x: 0, y: 0, z: 0, facing: 0, radius: 40,
    hp: 1, maxHp: 1, mana: 0, maxMana: 0, hpRegen: 0, manaRegen: 0,
    armor: 0, dmgMin: 0, dmgMax: 0, range: 0, bat: 1, attackPoint: 0.3, acquire: 500, speed: 0,
    projectile: null, ias: 0, bonusDamage: 0, lifesteal: 0,
    order: null, path: null, pathGoal: null, repathAt: 0, targetId: null, thinkAt: 0,
    attack: null, nextAttackAt: 0, cast: null, channel: null, motion: null,
    stunUntil: 0, rootUntil: 0, silenceUntil: 0, slowUntil: 0, slowAmt: 0, airUntil: 0, hiddenUntil: 0,
    mods: [], moving: false, diedAt: 0, lastHeroHit: null,
    ...fields,
  };
  u.px = u.x;
  u.py = u.y;
  g.units.push(u);
  g.byId.set(u.id, u);
  return u;
}

// ---- 屬性與增益 ----
export function addMod(g, u, key, duration, fields) {
  u.mods = [...u.mods.filter(m => m.key !== key), { key, until: g.time + duration, ...fields }];
}

export function modSum(g, u, field) {
  let total = 0;
  for (const m of u.mods) if (m.until > g.time && m[field]) total += m[field];
  return total;
}

export function skillRank(h, slot) { return h.skills?.[slot]?.rank ?? 0; }
export function skillId(h, slot) { return h.skills?.[slot]?.id; }
export function skillDef(h, slot) { return D.SKILLS[skillId(h, slot)]; }

function passiveBonus(g, u, field) {
  if (!isHero(u)) return 0;
  let total = 0;
  for (const s of u.skills) {
    const impl = SKILL_IMPL[s.id];
    if (s.rank > 0 && impl?.bonus) total += impl.bonus(g, u, s.rank)?.[field] ?? 0;
  }
  return total;
}

export function attackInterval(g, u) {
  const ias = u.ias + modSum(g, u, 'ias') + passiveBonus(g, u, 'ias');
  return Math.max(0.3, u.bat / (1 + Math.max(-80, ias) / 100));
}

export function moveSpeed(g, u) {
  if (u.rootUntil > g.time || u.stunUntil > g.time) return 0;
  let s = u.speed + modSum(g, u, 'speed');
  if (u.slowUntil > g.time) s *= 1 - u.slowAmt;
  return Math.max(100, s);
}

export function armorOf(g, u) { return u.armor + modSum(g, u, 'armor'); }

export function damageRange(g, u) {
  const bonus = u.bonusDamage + modSum(g, u, 'damage') + passiveBonus(g, u, 'damage');
  return [u.dmgMin + bonus, u.dmgMax + bonus];
}

export function lifestealOf(g, u) { return u.lifesteal + passiveBonus(g, u, 'lifesteal'); }

export function recalcHero(h) {
  const def = D.HEROES[h.heroKey];
  const items = h.items.filter(Boolean).map(it => D.ITEMS[it.key]);
  const sum = field => items.reduce((s, it) => s + (it[field] ?? 0), 0);
  const level = h.level - 1;
  const attr = key => def[key][0] + def[key][1] * level + sum(key);
  const hpRatio = h.maxHp > 1 ? h.hp / h.maxHp : 1;
  const manaRatio = h.maxMana > 0 ? h.mana / h.maxMana : 1;
  h.str = attr('str');
  h.agi = attr('agi');
  h.int = attr('int');
  h.maxHp = Math.round(200 + h.str * 20 + sum('hp'));
  h.maxMana = Math.round(50 + h.int * 13 + sum('mana'));
  h.hp = Math.max(1, h.maxHp * hpRatio);
  h.mana = h.maxMana * manaRatio;
  h.armor = def.armor + h.agi * 0.15;
  h.bonusArmor = sum('armor');
  h.armor += h.bonusArmor;
  const primary = Math.floor(h[def.primary]);
  h.dmgMin = def.dmg[0] + primary;
  h.dmgMax = def.dmg[1] + primary;
  h.bonusDamage = sum('damage');
  h.ias = h.agi;
  h.hpRegen = 0.6 + h.str * 0.04 + sum('regen');
  h.manaRegen = 0.4 + h.int * 0.04 + sum('manaRegen');
  h.speed = def.speed + (items.some(it => it.unique && it.speed) ? 60 : 0);
  h.lifesteal = sum('lifesteal');
}

// ---- 視野 ----
export function updateVision(g) {
  const night = isNight(g) ? 1 : 0;
  for (const team of [0, 1]) {
    const vis = g.visible[team];
    vis.fill(0);
    for (const u of g.units) {
      if (!u.alive || u.team !== team) continue;
      const kind = isHero(u) ? 'hero' : isStructure(u) ? 'structure' : 'creep';
      revealCircle(vis, g.explored[team], u.x, u.y, D.VISION[kind][night]);
    }
  }
}

function revealCircle(vis, explored, x, y, radius) {
  const r = Math.ceil(radius / D.CELL);
  const cx = Math.floor((x + D.MAP_HALF) / D.CELL), cy = Math.floor((y + D.MAP_HALF) / D.CELL);
  const r2 = (radius / D.CELL) ** 2;
  for (let dy = -r; dy <= r; dy++) {
    const yy = cy + dy;
    if (yy < 0 || yy >= D.GRID) continue;
    for (let dx = -r; dx <= r; dx++) {
      const xx = cx + dx;
      if (xx < 0 || xx >= D.GRID || dx * dx + dy * dy > r2) continue;
      vis[yy * D.GRID + xx] = 1;
      explored[yy * D.GRID + xx] = 1;
    }
  }
}

export function visibleTo(g, team, u) {
  if (!u || !u.alive) return false;
  if (u.team === team) return true;
  if (u.hiddenUntil > g.time) return false;
  const i = M.cellIndex(u.x, u.y);
  if (isStructure(u)) return g.explored[team][i] === 1;
  return g.visible[team][i] === 1;
}

// ---- 可否攻擊 ----
export function isInvulnerable(g, u) {
  if (D.STRUCTURES[u.kind]?.invulnerable) return true;
  if (u.hiddenUntil > g.time) return true;
  if (u.kind === 'tower' && u.tier === 1) return g.towers[u.team][0].alive;
  if (u.kind === 'base') return g.towers[u.team][1].alive;
  return false;
}

export function canAttack(g, u, t, allowDeny = false) {
  if (!t || !t.alive || t === u || isInvulnerable(g, t)) return false;
  if (!visibleTo(g, u.team, t)) return false;
  if (t.team !== u.team) return true;
  return allowDeny && isLaneCreep(t) && t.hp < t.maxHp * 0.5;
}

export function inRange(u, t, extra = 0) {
  return M.dist(u, t) <= u.range + u.radius + t.radius + extra;
}

export function enemiesNear(g, team, x, y, radius, filter = () => true) {
  return g.units.filter(v => v.alive && v.team !== team && !isStructure(v) && v.hiddenUntil <= g.time &&
    Math.hypot(v.x - x, v.y - y) <= radius + v.radius && filter(v));
}

// ---- 傷害與狀態 ----
function armorFactor(a) {
  return a >= 0 ? 1 - (0.06 * a) / (1 + 0.06 * a) : 2 - Math.pow(0.94, -a);
}

export function dealDamage(g, src, tgt, amount, type = 'physical', opts = {}) {
  if (!tgt || !tgt.alive || isInvulnerable(g, tgt) || amount <= 0) return 0;
  let dmg = amount;
  if (type === 'physical') dmg *= armorFactor(armorOf(g, tgt));
  else if (type === 'magic' && isHero(tgt)) dmg *= 0.75;
  dmg *= 1 - Math.min(0.8, modSum(g, tgt, 'dr'));
  // 近戰武將對線吃小兵、野怪的傷害較少，避免被遠程單方面壓制。
  if (isHero(tgt) && tgt.range < 200 && src && !isHero(src) && !isStructure(src)) dmg *= 0.7;
  tgt.hp -= dmg;
  tgt.lastHurtAt = g.time;
  if (src && isHero(src) && src.team !== tgt.team) tgt.lastHeroHit = { id: src.id, at: g.time };
  if (src && opts.attack) {
    const ls = lifestealOf(g, src);
    if (ls > 0 && !isStructure(tgt)) heal(g, src, dmg * ls, false);
  }
  emit(g, { type: 'damage', id: tgt.id, srcId: src?.id, amount: dmg, crit: !!opts.crit, kind: type });
  if (src && isHero(src) && isHero(tgt) && !opts.noAggro) {
    g.heroAggro[tgt.team] = { id: src.id, until: g.time + 2.5 };
  }
  if (src && tgt.team === D.NEUTRAL) provokeCamp(g, tgt, src);
  if (tgt.hp <= 0) kill(g, tgt, src);
  return dmg;
}

function provokeCamp(g, tgt, src) {
  for (const u of g.units) {
    if (u.alive && u.campId === tgt.campId && (u === tgt || !u.targetId)) u.targetId = src.id;
  }
}

export function heal(g, u, amount, show = true) {
  if (!u.alive || amount <= 0) return;
  u.hp = Math.min(u.maxHp, u.hp + amount);
  if (show) emit(g, { type: 'heal', id: u.id, amount });
}

export function interrupt(g, u) {
  if (u.channel?.onInterrupt) u.channel.onInterrupt();
  u.channel = null;
  u.cast = null;
  if (u.attack && !u.attack.launched) u.attack = null;
}

export function applyStun(g, u, duration) {
  if (!u.alive || isStructure(u)) return;
  u.stunUntil = Math.max(u.stunUntil, g.time + duration);
  interrupt(g, u);
}

export function applySlow(g, u, amount, duration) {
  if (!u.alive || isStructure(u)) return;
  if (u.slowUntil <= g.time || amount >= u.slowAmt) u.slowAmt = amount;
  u.slowUntil = Math.max(u.slowUntil, g.time + duration);
}

export function applyRoot(g, u, duration) {
  if (!u.alive || isStructure(u)) return;
  u.rootUntil = Math.max(u.rootUntil, g.time + duration);
}

export function applyKnockup(g, u, duration) {
  if (!u.alive || isStructure(u)) return;
  u.airUntil = Math.max(u.airUntil, g.time + duration);
  u.airStart = g.time;
  applyStun(g, u, duration);
}

// ---- 擊殺與獎勵 ----
export function gainXp(g, h, amount) {
  if (!h.alive && amount <= 0) return;
  h.xp += amount;
  while (h.level < D.MAX_LEVEL && h.xp >= D.LEVEL_XP[h.level]) {
    h.level += 1;
    h.skillPoints += 1;
    recalcHero(h);
    emit(g, { type: 'levelup', id: h.id, level: h.level });
  }
}

function shareXp(g, victim, team, amount) {
  const near = g.heroes.filter(h => h.team === team && h.alive && M.dist(h, victim) <= D.XP_RANGE);
  for (const h of near) gainXp(g, h, amount / near.length);
}

function creditHero(g, victim, killer) {
  if (killer && isHero(killer) && killer.team !== victim.team) return killer;
  const hit = victim.lastHeroHit;
  if (hit && g.time - hit.at < 8) return g.byId.get(hit.id);
  return null;
}

export function kill(g, u, killer) {
  u.alive = false;
  u.hp = 0;
  u.diedAt = g.time;
  u.attack = null;
  u.cast = null;
  u.channel = null;
  u.motion = null;
  u.order = null;
  u.path = null;
  emit(g, { type: 'death', id: u.id, killerId: killer?.id });
  if (isHero(u)) return killHero(g, u, killer);
  if (isStructure(u)) return killStructure(g, u);
  killCreep(g, u, killer);
}

function killHero(g, u, killer) {
  u.deaths += 1;
  u.respawnAt = g.time + D.respawnTime(u.level);
  const hero = creditHero(g, u, killer);
  const enemyTeam = 1 - u.team;
  shareXp(g, u, enemyTeam, D.heroKillXp(u.level));
  if (hero) {
    const gold = D.heroKillGold(u.level);
    hero.kills += 1;
    hero.gold += gold;
    emit(g, { type: 'gold', id: u.id, amount: gold, team: hero.team });
    message(g, `${hero.name} 擊殺了 ${u.name}！`, D.TEAMS[hero.team].color);
    if (!g.firstBlood) { g.firstBlood = true; message(g, '第一滴血！', '#ffd76a'); }
  } else {
    message(g, `${u.name} 陣亡了`, D.TEAMS[u.team].color);
  }
}

function killStructure(g, u) {
  const enemy = g.heroes[1 - u.team];
  enemy.gold += D.STRUCTURE_GOLD;
  emit(g, { type: 'gold', id: u.id, amount: D.STRUCTURE_GOLD, team: enemy.team });
  if (u.kind === 'base') {
    g.winner = 1 - u.team;
    message(g, `${D.TEAMS[u.team].name}的本陣陷落了！`, '#ffd76a');
  } else {
    message(g, `${D.TEAMS[u.team].name}的${u.tier === 0 ? '前哨' : '內城'}箭櫓被摧毀了`, D.TEAMS[1 - u.team].color);
  }
}

function killCreep(g, u, killer) {
  const denied = killer && killer.team === u.team;
  if (killer && isHero(killer) && !denied) {
    const gold = Math.round(rand(g, u.gold[0], u.gold[1]));
    killer.gold += gold;
    killer.lastHits += 1;
    emit(g, { type: 'gold', id: u.id, amount: gold, team: killer.team });
  }
  if (denied && isHero(killer)) {
    killer.denies += 1;
    emit(g, { type: 'deny', id: u.id, team: killer.team });
  }
  if (u.team === D.NEUTRAL) {
    if (killer && killer.team !== D.NEUTRAL) shareXp(g, u, killer.team, u.xp);
    return;
  }
  shareXp(g, u, 1 - u.team, denied ? u.xp * 0.5 : u.xp);
}

// ---- 投射物 ----
export function launchProjectile(g, owner, target, opts) {
  g.projectiles.push({
    id: ++g.nextId, kind: opts.kind, ownerId: owner.id, team: owner.team, targetId: target.id,
    x: owner.x, y: owner.y, sx: owner.x, sy: owner.y, tx: target.x, ty: target.y,
    speed: opts.speed, onHit: opts.onHit, born: g.time, height: opts.height ?? (isStructure(owner) ? 260 : 90),
  });
}

export function updateProjectiles(g, dt) {
  for (const p of g.projectiles) {
    const t = g.byId.get(p.targetId);
    if (t && t.alive && t.hiddenUntil <= g.time) { p.tx = t.x; p.ty = t.y; } else p.lost = true;
    const d = Math.hypot(p.tx - p.x, p.ty - p.y), step = p.speed * dt;
    if (d <= step + 8) {
      p.done = true;
      if (!p.lost) p.onHit(g, t, p);
      emit(g, { type: 'impact', kind: p.kind, x: p.tx, y: p.ty, targetId: p.lost ? null : t.id });
    } else {
      p.x += ((p.tx - p.x) / d) * step;
      p.y += ((p.ty - p.y) / d) * step;
    }
  }
  g.projectiles = g.projectiles.filter(p => !p.done);
}

// 直線技能飛行物：自訂 step(g, m, dt) 回傳 true 代表結束。
export function updateMissiles(g, dt) {
  for (const m of g.missiles) if (m.step(g, m, dt)) m.done = true;
  g.missiles = g.missiles.filter(m => !m.done);
}

// ---- 普攻 ----
export function startAttack(g, u, t) {
  u.facing = angleTo(u, t);
  if (g.time < u.nextAttackAt) return false;
  const interval = attackInterval(g, u);
  const windup = u.attackPoint * Math.min(1, interval / u.bat);
  u.attack = { targetId: t.id, start: g.time, hitAt: g.time + windup, end: g.time + Math.max(windup + 0.15, interval * 0.7), launched: false };
  u.nextAttackAt = g.time + interval;
  return true;
}

// 回傳 'busy'（前搖中）、'backswing'（可被移動取消）或 null。
export function updateAttack(g, u) {
  const a = u.attack;
  if (!a) return null;
  const t = g.byId.get(a.targetId);
  if (!a.launched) {
    if (!t || !t.alive || isInvulnerable(g, t) || !inRange(u, t, 160)) {
      u.attack = null;
      u.nextAttackAt = Math.min(u.nextAttackAt, g.time + 0.1);
      return null;
    }
    u.facing = angleTo(u, t);
    if (g.time < a.hitAt) return 'busy';
    a.launched = true;
    launchAttack(g, u, t);
  }
  if (g.time >= a.end) { u.attack = null; return null; }
  return 'backswing';
}

function eachPassive(u, fn) {
  if (!isHero(u)) return;
  for (const s of u.skills) if (s.rank > 0 && SKILL_IMPL[s.id]) fn(SKILL_IMPL[s.id], s.rank);
}

function launchAttack(g, u, t) {
  const [lo, hi] = damageRange(g, u);
  const info = { damage: rand(g, lo, hi), mult: 1, crit: false, tag: null };
  if (u.vsStructure && isStructure(t)) info.mult *= u.vsStructure;
  if (u.vsHero && isHero(t)) info.mult *= u.vsHero;
  if (isHero(u) && isStructure(t)) info.mult *= u.range < 200 ? 1 : 0.75;
  eachPassive(u, (impl, rank) => impl.onAttack?.(g, u, t, info, rank));
  emit(g, { type: 'attack', id: u.id, targetId: t.id, crit: info.crit });
  const apply = target => {
    const dealt = dealDamage(g, u, target, info.damage * info.mult, 'physical', { attack: true, crit: info.crit });
    eachPassive(u, (impl, rank) => impl.onHit?.(g, u, target, info, dealt, rank));
  };
  if (u.projectile) {
    launchProjectile(g, u, t, { kind: info.tag ?? u.projectile.kind, speed: u.projectile.speed, onHit: (gg, target) => apply(target) });
  } else {
    apply(t);
    emit(g, { type: 'meleeHit', id: t.id, srcId: u.id, crit: info.crit, x: t.x, y: t.y, angle: u.facing, tag: info.tag });
  }
}

// ---- 移動 ----
export function navigate(g, u, x, y, dt) {
  const step = moveSpeed(g, u) * dt;
  if (step <= 0) return false;
  const goal = { x, y };
  if (M.dist(u, goal) < 20) return true;
  let wp = goal;
  if (!M.clearLine(u, goal)) {
    if (!u.path || g.time >= u.repathAt || M.dist(u.pathGoal, goal) > 120) {
      u.path = M.findPath(u, goal);
      u.pathGoal = goal;
      u.repathAt = g.time + 1.5;
    }
    while (u.path.length && M.dist(u, u.path[0]) < 26) u.path.shift();
    wp = u.path[0] ?? goal;
  } else u.path = null;
  u.facing = Math.atan2(wp.y - u.y, wp.x - u.x);
  M.stepToward(u, wp.x, wp.y, step);
  u.moving = true;
  return M.dist(u, goal) < 20;
}

// ---- 指令 ----
export function skillRange(h, slot) {
  const def = skillDef(h, slot);
  return D.lv(def?.range ?? 0, Math.max(1, skillRank(h, slot)));
}

export function canCast(g, h, slot) {
  const s = h.skills[slot], def = D.SKILLS[s?.id];
  if (!def || def.target === 'passive' || s.rank === 0 || !h.alive) return false;
  if (s.cdUntil > g.time || h.mana < D.lv(def.mana, s.rank)) return false;
  return h.stunUntil <= g.time && h.silenceUntil <= g.time && !h.motion && h.airUntil <= g.time;
}

export function validCastTarget(g, h, slot, t) {
  const def = skillDef(h, slot);
  if (!t || !t.alive || t.team === h.team || isStructure(t) || !visibleTo(g, h.team, t) || t.hiddenUntil > g.time) return false;
  return def.target !== 'enemyHero' || isHero(t);
}

export function issueOrder(g, h, order) {
  if (!h.alive || g.winner !== null) return false;
  if (order.type === 'cast') {
    const def = skillDef(h, order.slot);
    if (!canCast(g, h, order.slot)) return false;
    if ((def.target === 'unit' || def.target === 'enemyHero') && !validCastTarget(g, h, order.slot, g.byId.get(order.targetId))) return false;
    if (def.target === 'self') {
      castNow(g, h, order.slot, { x: h.x, y: h.y });
      return true;
    }
  }
  interrupt(g, h);
  if (h.attack && order.type !== 'attack') h.attack = null;
  h.order = order.type === 'stop' ? null : { ...order };
  h.path = null;
  return true;
}

function castNow(g, h, slot, target) {
  const s = h.skills[slot], def = D.SKILLS[s.id];
  h.mana -= D.lv(def.mana, s.rank);
  s.cdUntil = g.time + D.lv(def.cd, s.rank);
  emit(g, { type: 'cast', id: h.id, slot, skill: s.id });
  SKILL_IMPL[s.id].cast(g, h, s.rank, target);
}

export function runCastOrder(g, h, o, dt) {
  const def = skillDef(h, o.slot);
  if (!canCast(g, h, o.slot)) { h.order = null; return; }
  let point = { x: o.x, y: o.y }, target = null;
  if (def.target === 'unit' || def.target === 'enemyHero') {
    target = g.byId.get(o.targetId);
    if (!validCastTarget(g, h, o.slot, target)) { h.order = null; return; }
    point = { x: target.x, y: target.y };
  }
  const range = skillRange(h, o.slot), d = M.dist(h, point);
  const needsRange = def.target !== 'point' || ['strike', 'storm', 'leap'].includes(skillId(h, o.slot));
  if (needsRange && d > range + (target ? target.radius : 0)) { navigate(g, h, point.x, point.y, dt); return; }
  h.facing = angleTo(h, point);
  h.order = null;
  h.cast = { slot: o.slot, at: g.time + def.castPoint, start: g.time, x: point.x, y: point.y, targetId: target?.id };
  if (def.castPoint <= 0) finishCast(g, h);
}

export function finishCast(g, h) {
  const c = h.cast;
  h.cast = null;
  if (!c || !canCast(g, h, c.slot)) return;
  const target = c.targetId ? g.byId.get(c.targetId) : null;
  if (c.targetId && !validCastTarget(g, h, c.slot, target)) return;
  castNow(g, h, c.slot, { x: target?.x ?? c.x, y: target?.y ?? c.y, target });
}

export function learnSkill(g, h, slot) {
  const s = h.skills[slot], def = D.SKILLS[s?.id];
  if (!def || h.skillPoints <= 0) return false;
  const maxRank = def.ult ? 3 : 4;
  if (s.rank >= maxRank) return false;
  const need = def.ult ? D.ULT_LEVELS[s.rank] : D.basicSkillLevelReq(s.rank);
  if (h.level < need) return false;
  s.rank += 1;
  h.skillPoints -= 1;
  emit(g, { type: 'learn', id: h.id, slot });
  return true;
}

export function nearShop(g, h) {
  return h.alive && M.dist(h, g.shops[h.team]) <= D.SHOP_RANGE;
}

export function buyItem(g, h, key) {
  const item = D.ITEMS[key];
  if (!item) return { ok: false, reason: '沒有這個物品' };
  if (!nearShop(g, h)) return { ok: false, reason: '離商人太遠' };
  if (h.gold < item.cost) return { ok: false, reason: '金幣不足' };
  if (item.unique && h.items.some(it => it?.key === key)) return { ok: false, reason: '已經有這件了' };
  const stack = item.consumable ? h.items.findIndex(it => it?.key === key && it.charges < 9) : -1;
  const slot = stack >= 0 ? stack : h.items.findIndex(it => !it);
  if (slot < 0) return { ok: false, reason: '物品欄已滿' };
  h.gold -= item.cost;
  h.items = h.items.map((it, i) => (i !== slot ? it : stack >= 0 ? { ...it, charges: it.charges + 1 } : { key, charges: 1 }));
  recalcHero(h);
  emit(g, { type: 'buy', id: h.id, key });
  return { ok: true };
}

export function useItem(g, h, slot) {
  const it = h.items[slot], def = it && D.ITEMS[it.key];
  if (!def?.consumable || !h.alive || h.stunUntil > g.time) return false;
  if (def.heal && h.hp >= h.maxHp) return false;
  if (def.restore && h.mana >= h.maxMana) return false;
  const consume = () => {
    h.items = h.items.map((x, i) => (i !== slot ? x : x.charges > 1 ? { ...x, charges: x.charges - 1 } : null));
  };
  if (def.heal) { heal(g, h, def.heal); consume(); return true; }
  if (def.restore) { h.mana = Math.min(h.maxMana, h.mana + def.restore); emit(g, { type: 'mana', id: h.id }); consume(); return true; }
  if (def.channel) {
    interrupt(g, h);
    h.order = null;
    h.attack = null;
    emit(g, { type: 'teleportStart', id: h.id, x: h.x, y: h.y });
    h.channel = {
      kind: 'scroll', until: g.time + def.channel,
      finish: () => {
        consume();
        const f = g.fountains[h.team];
        const p = M.nearestOpen(f.x + 60 * (h.team ? -1 : 1), f.y + 380 * (h.team ? -1 : 1));
        h.x = p.x; h.y = p.y; h.px = p.x; h.py = p.y; h.path = null;
        emit(g, { type: 'teleport', id: h.id, x: p.x, y: p.y });
      },
    };
    return true;
  }
  return false;
}
