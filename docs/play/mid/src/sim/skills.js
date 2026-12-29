// 十六個武將技能。主動技能實作 cast；被動技能實作 bonus／onAttack／onHit。
import { SKILLS as S, lv as L } from '../data.js';
import * as M from './map.js';
import {
  SKILL_IMPL, emit, schedule, rand, dealDamage, applyStun, applySlow, applyRoot, applyKnockup,
  addMod, enemiesNear, isStructure, launchProjectile, visibleTo, interrupt,
} from './combat.js';

const directionTo = (h, x, y) => {
  const d = Math.hypot(x - h.x, y - h.y);
  return d < 1 ? { dx: Math.cos(h.facing), dy: Math.sin(h.facing) } : { dx: (x - h.x) / d, dy: (y - h.y) / d };
};

const blocksMissile = (g, u, owner) =>
  u !== owner && u.alive && !isStructure(u) && u.hiddenUntil <= g.time && u.airUntil <= g.time;

function placeNear(u, x, y) {
  const p = M.nearestOpen(x, y);
  u.x = p.x;
  u.y = p.y;
  u.path = null;
}

// ---- 服部半藏 ----
function hookStep(g, m, dt) {
  const h = g.byId.get(m.ownerId);
  if (!h || !h.alive) return true;
  const step = S.hook.speed * dt;
  if (m.phase === 'out') {
    m.x += m.dx * step;
    m.y += m.dy * step;
    m.traveled += step;
    const hit = g.units.find(u => blocksMissile(g, u, h) && Math.hypot(u.x - m.x, u.y - m.y) < S.hook.width / 2 + u.radius);
    if (hit) {
      m.victimId = hit.id;
      m.phase = 'back';
      const pullTime = m.traveled / S.hook.speed;
      if (hit.team !== h.team) {
        dealDamage(g, h, hit, L(S.hook.damage, m.rank), 'pure');
        applyStun(g, hit, pullTime + S.hook.stun);
      } else {
        interrupt(g, hit);
        applyRoot(g, hit, pullTime);
      }
      emit(g, { type: 'hookHit', id: hit.id, x: m.x, y: m.y, enemy: hit.team !== h.team });
    } else if (m.traveled >= m.max) m.phase = 'back';
    return false;
  }
  const d = Math.hypot(h.x - m.x, h.y - m.y);
  const victim = m.victimId ? g.byId.get(m.victimId) : null;
  if (d <= step + h.radius + 30) {
    if (victim?.alive) placeNear(victim, h.x + m.dx * (h.radius + victim.radius + 10), h.y + m.dy * (h.radius + victim.radius + 10));
    return true;
  }
  m.x += ((h.x - m.x) / d) * step;
  m.y += ((h.y - m.y) / d) * step;
  if (victim?.alive) {
    victim.x = m.x;
    victim.y = m.y;
    victim.path = null;
  }
  return false;
}

SKILL_IMPL.hook = {
  cast(g, h, rank, { x, y }) {
    const { dx, dy } = directionTo(h, x, y);
    h.facing = Math.atan2(dy, dx);
    g.missiles.push({ id: ++g.nextId, kind: 'hook', ownerId: h.id, team: h.team, x: h.x, y: h.y, dx, dy, traveled: 0, max: L(S.hook.range, rank), phase: 'out', rank, step: hookStep });
  },
};

function kunaiStep(g, m, dt) {
  const h = g.byId.get(m.ownerId);
  const step = S.kunai.speed * dt;
  m.x += m.dx * step;
  m.y += m.dy * step;
  m.traveled += step;
  const hit = g.units.find(u => u.team !== m.team && blocksMissile(g, u, h) && Math.hypot(u.x - m.x, u.y - m.y) < S.kunai.width / 2 + u.radius);
  if (hit) {
    dealDamage(g, h, hit, L(S.kunai.damage, m.rank), 'magic');
    applySlow(g, hit, L(S.kunai.slow, m.rank), S.kunai.slowTime);
    emit(g, { type: 'impact', kind: 'kunai', x: hit.x, y: hit.y, targetId: hit.id });
    return true;
  }
  return m.traveled >= m.max || !M.isOpen(m.x, m.y) && m.traveled > 300;
}

SKILL_IMPL.kunai = {
  cast(g, h, rank, { x, y }) {
    const { dx, dy } = directionTo(h, x, y), base = Math.atan2(dy, dx);
    h.facing = base;
    for (let i = 0; i < S.kunai.count; i++) {
      const a = base + ((i - (S.kunai.count - 1) / 2) / (S.kunai.count - 1)) * S.kunai.spread;
      g.missiles.push({ id: ++g.nextId, kind: 'kunai', ownerId: h.id, team: h.team, x: h.x, y: h.y, dx: Math.cos(a), dy: Math.sin(a), traveled: 0, max: L(S.kunai.range, rank), rank, step: kunaiStep });
    }
  },
};

SKILL_IMPL.execute = {
  onAttack(g, h, t, info, rank) {
    if (isStructure(t) || t.hp / t.maxHp > L(S.execute.threshold, rank)) return;
    info.mult *= 1 + L(S.execute.bonus, rank);
    info.tag = 'execute';
  },
};

SKILL_IMPL.stitch = {
  cast(g, h, rank, { target }) {
    const hits = L(S.stitch.hits, rank), damage = L(S.stitch.damage, rank), iv = S.stitch.interval;
    const end = g.time + hits * iv + 0.12;
    h.hiddenUntil = end;
    h.motion = { kind: 'stitch', update: gg => gg.time >= end };
    emit(g, { type: 'stitchStart', id: h.id, targetId: target.id, x: h.x, y: h.y });
    for (let k = 0; k < hits; k++) {
      schedule(g, k * iv + 0.05, () => {
        if (!target.alive || !h.alive) return;
        const a = rand(g, 0, Math.PI * 2);
        placeNear(h, target.x + Math.cos(a) * 95, target.y + Math.sin(a) * 95);
        h.facing = a + Math.PI;
        dealDamage(g, h, target, damage, 'physical');
        emit(g, { type: 'slash', x: target.x, y: target.y, angle: a, color: 'shadow', id: target.id, hero: h.id });
      });
    }
    schedule(g, hits * iv + 0.1, () => {
      h.hiddenUntil = 0;
      h.motion = null;
      if (!h.alive) return;
      if (target.alive) placeNear(h, target.x - Math.cos(target.facing) * 110, target.y - Math.sin(target.facing) * 110);
      emit(g, { type: 'stitchEnd', id: h.id, x: h.x, y: h.y });
    });
  },
};

// ---- 黃忠 ----
SKILL_IMPL.fireArrow = {
  cast(g, h, rank, { target }) {
    const def = S.fireArrow;
    launchProjectile(g, h, target, {
      kind: 'fireArrow', speed: def.speed,
      onHit: (gg, t) => {
        dealDamage(g, h, t, L(def.damage, rank), 'magic', { noAggro: true });
        t.burnUntil = g.time + def.burnTime;
        for (let i = 1; i <= def.burnTime; i++) {
          schedule(g, i, () => t.alive && dealDamage(g, h, t, L(def.burn, rank), 'magic', { noAggro: true }));
        }
      },
    });
  },
};

SKILL_IMPL.volley = {
  cast(g, h, rank) {
    addMod(g, h, 'volley', S.volley.duration, { ias: L(S.volley.ias, rank) });
    emit(g, { type: 'buff', id: h.id, kind: 'volley', duration: S.volley.duration });
  },
};

SKILL_IMPL.veteran = {
  bonus(g, h, rank) {
    if (h.hp >= h.maxHp * 0.5) return null;
    return { ias: L(S.veteran.ias, rank), damage: L(S.veteran.damage, rank), lifesteal: L(S.veteran.lifesteal, rank) };
  },
};

SKILL_IMPL.dingjun = {
  cast(g, h, rank, { target }) {
    const def = S.dingjun;
    h.channel = {
      kind: 'dingjun', targetId: target.id, start: g.time, until: g.time + def.channel, maxRange: L(def.range, rank) * 1.3,
      finish: () => {
        if (!target.alive || !visibleTo(g, h.team, target)) return;
        launchProjectile(g, h, target, {
          kind: 'snipe', speed: def.speed,
          onHit: (gg, t) => {
            dealDamage(g, h, t, L(def.damage, rank), 'physical');
            emit(g, { type: 'snipeHit', id: t.id, x: t.x, y: t.y });
          },
        });
      },
    };
    emit(g, { type: 'aim', id: h.id, targetId: target.id, duration: def.channel });
  },
};

// ---- 關羽 ----
SKILL_IMPL.dragSlash = {
  cast(g, h, rank, { target }) {
    dealDamage(g, h, target, L(S.dragSlash.damage, rank), 'magic');
    applyStun(g, target, L(S.dragSlash.stun, rank));
    emit(g, { type: 'slash', x: target.x, y: target.y, angle: h.facing, color: 'jade', big: true, id: target.id, hero: h.id });
  },
};

SKILL_IMPL.leap = {
  cast(g, h, rank, { x, y }) {
    const def = S.leap, d = Math.hypot(x - h.x, y - h.y), max = L(def.range, rank);
    const k = d > max ? max / d : 1;
    const to = M.nearestOpen(h.x + (x - h.x) * k, h.y + (y - h.y) * k);
    const from = { x: h.x, y: h.y }, start = g.time;
    h.facing = Math.atan2(to.y - from.y, to.x - from.x);
    emit(g, { type: 'leapStart', id: h.id, x: from.x, y: from.y, tx: to.x, ty: to.y, duration: def.flight });
    h.motion = {
      kind: 'leap',
      update: gg => {
        const t = Math.min(1, (gg.time - start) / def.flight);
        h.x = from.x + (to.x - from.x) * t;
        h.y = from.y + (to.y - from.y) * t;
        h.z = Math.sin(t * Math.PI) * 220;
        if (t < 1) return false;
        h.z = 0;
        for (const e of enemiesNear(g, h.team, h.x, h.y, def.radius)) {
          dealDamage(g, h, e, L(def.damage, rank), 'magic');
          applySlow(g, e, def.slow, def.slowTime);
        }
        emit(g, { type: 'quake', x: h.x, y: h.y, radius: def.radius, color: 'jade' });
        return true;
      },
    };
  },
};

SKILL_IMPL.wusheng = {
  onAttack(g, h, t, info, rank) {
    if (g.rng() < L(S.wusheng.crit, rank)) {
      info.mult *= S.wusheng.critMult;
      info.crit = true;
    }
  },
  onHit(g, h, t, info, dealt, rank) {
    if (isStructure(t)) return;
    const share = L(S.wusheng.cleave, rank);
    const others = enemiesNear(g, h.team, t.x, t.y, S.wusheng.cleaveRadius, e => e !== t);
    for (const e of others) dealDamage(g, h, e, info.damage * info.mult * share, 'physical');
    if (others.length || info.crit) emit(g, { type: 'cleave', x: t.x, y: t.y, angle: h.facing, crit: info.crit });
  },
};

SKILL_IMPL.charge = {
  cast(g, h, rank, { x, y }) {
    const def = S.charge, { dx, dy } = directionTo(h, x, y), max = L(def.range, rank);
    const hit = new Set();
    let traveled = 0;
    h.facing = Math.atan2(dy, dx);
    emit(g, { type: 'chargeStart', id: h.id, x: h.x, y: h.y, dx, dy });
    h.motion = {
      kind: 'charge',
      update: (gg, u, dt) => {
        const step = def.speed * dt, nx = h.x + dx * step, ny = h.y + dy * step;
        const blocked = !M.isOpen(nx, ny);
        if (!blocked) { h.x = nx; h.y = ny; traveled += step; }
        for (const e of enemiesNear(g, h.team, h.x, h.y, def.width / 2)) {
          if (hit.has(e.id)) continue;
          hit.add(e.id);
          dealDamage(g, h, e, L(def.damage, rank), 'magic');
          applyKnockup(g, e, def.knockup);
          emit(g, { type: 'chargeHit', id: e.id, x: e.x, y: e.y });
        }
        if (traveled < max && !blocked) return false;
        addMod(g, h, 'charge', def.drTime, { dr: def.dr });
        emit(g, { type: 'quake', x: h.x, y: h.y, radius: 200, color: 'jade' });
        return true;
      },
    };
  },
};

// ---- 立花道雪 ----
SKILL_IMPL.strike = {
  cast(g, h, rank, { x, y }) {
    const def = S.strike;
    emit(g, { type: 'telegraph', x, y, radius: def.radius, duration: def.delay, color: 'thunder', team: h.team });
    g.dangers.push({ x, y, radius: def.radius, until: g.time + def.delay, team: h.team });
    schedule(g, def.delay, () => {
      emit(g, { type: 'skyBolt', x, y, radius: def.radius });
      for (const e of enemiesNear(g, h.team, x, y, def.radius)) dealDamage(g, h, e, L(def.damage, rank), 'magic');
    });
  },
};

SKILL_IMPL.bind = {
  cast(g, h, rank, { target }) {
    const def = S.bind, damage = L(def.damage, rank), root = L(def.root, rank);
    const zap = (src, t, scale) => {
      dealDamage(g, h, t, damage * scale, 'magic');
      applyRoot(g, t, root * scale);
      t.boundUntil = g.time + root * scale;
      emit(g, { type: 'lightning', from: src.id, to: t.id, x1: src.x, y1: src.y, x2: t.x, y2: t.y, color: 'violet' });
    };
    zap(h, target, 1);
    const next = enemiesNear(g, h.team, target.x, target.y, def.chain, e => e !== target)
      .sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y))[0];
    if (next) schedule(g, 0.15, () => next.alive && target && zap(target, next, 0.6));
  },
};

SKILL_IMPL.raikiri = {
  onAttack(g, h, t, info) {
    h.raikiriCount = (h.raikiriCount ?? 0) + 1;
    if (h.raikiriCount % S.raikiri.every === 0) {
      info.raikiri = true;
      info.tag = 'thunderOrb';
    }
  },
  onHit(g, h, t, info, dealt, rank) {
    if (!info.raikiri) return;
    const hit = new Set([t.id]);
    let from = t;
    for (let i = 0; i < L(S.raikiri.targets, rank); i++) {
      const next = enemiesNear(g, h.team, from.x, from.y, S.raikiri.bounce, e => !hit.has(e.id))
        .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
      if (!next) break;
      hit.add(next.id);
      emit(g, { type: 'lightning', from: from.id, to: next.id, x1: from.x, y1: from.y, x2: next.x, y2: next.y, color: 'violet' });
      dealDamage(g, h, next, L(S.raikiri.damage, rank), 'magic');
      from = next;
    }
  },
};

SKILL_IMPL.storm = {
  cast(g, h, rank, { x, y }) {
    const def = S.storm;
    emit(g, { type: 'storm', x, y, radius: def.radius, duration: def.duration });
    const strikes = Math.floor(def.duration / def.every);
    for (let k = 1; k <= strikes; k++) {
      schedule(g, k * def.every, () => {
        const victims = enemiesNear(g, h.team, x, y, def.radius);
        const v = victims[Math.floor(g.rng() * victims.length)];
        if (v) {
          dealDamage(g, h, v, L(def.damage, rank), 'magic');
          applySlow(g, v, def.slow, 1);
          emit(g, { type: 'skyBolt', x: v.x, y: v.y, radius: 90, small: true });
        } else {
          const a = g.rng() * Math.PI * 2, r = Math.sqrt(g.rng()) * def.radius;
          emit(g, { type: 'skyBolt', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, radius: 90, small: true });
        }
      });
    }
  },
};
