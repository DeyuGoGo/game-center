// 打、補、護盾、狀態、推開、倒下。所有會改到血量的事都從這裡走。
import { RATE, len, near, toward } from './math.js';
import { ITEMS } from './items.js';
import { PASSIVES } from './skills/index.js';
import { styleOf } from './styles.js';
import { buffOf, has, stats } from './stats.js';
import { reward } from './rewards.js';

export const emit = (world, event) => { world.events.push(event); };
export const ticks = seconds => Math.max(1, Math.round(seconds * RATE));
export const after = (world, seconds, run) => { world.later.push({ at: world.tick + ticks(seconds), run }); };
export const alive = u => !!u && u.hp > 0 && !u.gone;
export const foesIn = (world, x, z, r) => world.foes.filter(f => alive(f) && near(f, x, z, r + f.r));
export const alliesIn = (world, x, z, r) => [...world.heroes, ...world.pets].filter(u => alive(u) && near(u, x, z, r + u.r));
export const heroesIn = (world, x, z, r) => world.heroes.filter(u => alive(u) && near(u, x, z, r + u.r));
export const unitOf = (world, id) => world.byId[id];

// 前方扇形裡的敵人。wide 是半角的餘弦。
export function foesInCone(world, x, z, dx, dz, r, wide) {
  return foesIn(world, x, z, r).filter(f => { const [ux, uz, l] = toward(x, z, f.x, f.z, dx, dz); return l < f.r + .7 || ux * dx + uz * dz >= wide - f.r / Math.max(1, l) * .5; });
}
export function foesOnLine(world, x, z, dx, dz, length, half) {
  return world.foes.filter(f => { if (!alive(f)) return false; const rx = f.x - x, rz = f.z - z, along = rx * dx + rz * dz, side = Math.abs(rx * dz - rz * dx); return along > -f.r - .2 && along < length + f.r && side < half + f.r; });
}

// 電腦隊友瞄準用：這群敵人值多少、哪裡最多人
export const worth = foes => foes.reduce((sum, f) => sum + (f.boss ? 5 : f.elite ? 2.4 : 1), 0);
export function crowded(world, u, reach, r) {
  let best = null, top = 0;
  for (const f of foesIn(world, u.x, u.z, reach)) { const n = worth(foesIn(world, f.x, f.z, r)); if (n > top) { top = n; best = f; } }
  return best && { x: best.x, z: best.z, score: top };
}

// ── 狀態 ──
// 同一種狀態再中一次：時間取長的。嘲諷改聽最後一個人的；緩速留比較重的那次
function renew(old, spec, until) {
  const was = old.slow ? old.mods.ms : 0, now = spec.slow ? spec.mods.ms : 0;
  if (spec.taunt !== undefined) { old.taunt = spec.taunt; old.until = until; return; }
  if (now < was) { old.slow = true; old.mods = spec.mods; old.until = until; return; }
  if (!spec.slow || now === was) old.until = Math.max(old.until, until);
}
export function buff(world, u, spec, seconds, source = null) {
  if (!alive(u)) return null;
  if (u.boss && (spec.stun || spec.root || spec.silence || spec.confuse)) seconds *= .35;
  if (u.elite && (spec.stun || spec.root)) seconds *= .7;
  if (has(u, 'steady') && (spec.stun || spec.root || spec.slow)) return null;
  const until = world.tick + ticks(seconds), old = buffOf(u, spec.id);
  if (old) {
    renew(old, spec, until);
    if (spec.max) old.stacks = Math.min(spec.max, (old.stacks ?? 1) + 1);
    if (spec.shield) old.shield = Math.max(old.shield, spec.shield);
    if (spec.dot) old.dot = spec.dot;
    u.stale = true;
    return old;
  }
  const b = { ...spec, until, since: world.tick, source: source?.id ?? null };
  if (spec.max) b.stacks = 1;
  u.buffs.push(b); u.stale = true;
  emit(world, { t: 'buff', u: u.id, id: spec.id, s: seconds });
  return b;
}
export function unbuff(u, id) { const i = u.buffs.findIndex(b => b.id === id); if (i >= 0) { u.buffs.splice(i, 1); u.stale = true; } }
// 一直掛著、層數跟著情況變的狀態（血越少越強、存了多少怒氣）。0 層就拿掉
export function gauge(world, u, id, stacks, mods = {}, more = {}) {
  const old = buffOf(u, id); if ((old?.stacks ?? 0) === stacks && !!old?.steady === !!more.steady) return;
  const rest = u.buffs.filter(b => b !== old); u.stale = true;
  u.buffs = stacks > 0 ? [...rest, { id, stacks, mods, ...more, until: 1e9, since: world.tick, source: u.id }] : rest;
}
export const cleanse = u => { for (const b of u.buffs.filter(b => b.stun || b.root || b.slow)) unbuff(u, b.id); }; // 暈眩、定身、緩速全部解掉，不管是哪一招造成的
export const slow = (world, u, amount, seconds, id = 'slow') => buff(world, u, { id, slow: true, mods: { ms: -amount } }, seconds);
export const stun = (world, u, seconds, src) => buff(world, u, { id: 'stun', stun: true }, seconds, src);
export const root = (world, u, seconds, src) => buff(world, u, { id: 'root', root: true }, seconds, src);

export function shield(world, src, u, amount, seconds, id = 'shield') {
  const value = amount * (src ? stats(src).heal : 1);
  buff(world, u, { id, shield: value }, seconds, src);
  if (src?.tally) src.tally[src === u ? 'selfCare' : 'guard'] += value;
  emit(world, { t: 'shield', u: u.id, n: Math.round(value) });
}
// 一點一點存起來的護盾（補滿之後多的部分），最多存到 most
export function pool(world, src, u, amount, most, seconds = 5) {
  if (!alive(u)) return; const old = buffOf(u, 'spill'), was = old?.shield ?? 0, now = Math.max(was, Math.min(most, was + amount));
  if (old) { old.shield = now; old.until = world.tick + ticks(seconds); } else buff(world, u, { id: 'spill', shield: now }, seconds, src);
  if (src?.tally) src.tally[src === u ? 'selfCare' : 'guard'] += now - was;
}
export const shieldOf = u => u.buffs.reduce((sum, b) => sum + (b.shield ?? 0), 0);

export function tickBuffs(world, u) {
  let gone = false;
  for (const b of u.buffs) {
    if (b.dot && (world.tick - b.since) % 15 === 14) hurt(world, world.byId[b.source], u, b.dot * .5, { kind: 'dot', school: 'ap', tint: b.id });
    if (b.hot && (world.tick - b.since) % 15 === 14) heal(world, world.byId[b.source], u, b.hot * .5, { quiet: true });
    if (world.tick >= b.until || b.shield !== undefined && b.shield <= 0) gone = true;
  }
  if (!gone) return;
  const over = u.buffs.filter(b => world.tick >= b.until || b.shield !== undefined && b.shield <= 0);
  u.buffs = u.buffs.filter(b => !over.includes(b)); u.stale = true;
  for (const b of over) { b.onEnd?.(world, u, b); emit(world, { t: 'unbuff', u: u.id, id: b.id }); }
}

// ── 傷害 ── school：ad 物理（護甲擋）、ap 魔法（魔抗擋）、true 什麼都擋不住
const GUARD = { ad: 'armor', ap: 'mr' };
function hooks(u) {
  const list = [];
  if (u.kind !== 'hero') return list;
  if (PASSIVES[u.type]) list.push(PASSIVES[u.type]);
  const style = styleOf(u); if (style?.on) list.push(style.on);
  for (const slot of u.items) if (slot && ITEMS[slot.id].on) list.push({ ...ITEMS[slot.id].on, slot });
  return list;
}
export const fire = (world, u, name, ...args) => { for (const hook of hooks(u)) hook[name]?.(world, u, ...args, hook.slot); };

function soak(u, amount) {
  for (const b of u.buffs) if (b.shield > 0 && amount > 0) { const used = Math.min(b.shield, amount); b.shield -= used; amount -= used; }
  return amount;
}

// thirst：這一下吸的血是平常的幾倍
export function hurt(world, src, u, amount, { kind = 'skill', school = 'ap', crit = false, tint = null, quiet = false, thirst = 1 } = {}) {
  if (!alive(u) || amount <= 0) return 0;
  if (has(u, 'invuln') || u.dash?.safe) { if (!quiet) emit(world, { t: 'miss', u: u.id }); return 0; }
  const s = stats(u), from = src ? stats(src) : null;
  let n = amount * (from ? from.dmg : 1) * (1 - s.dr);
  for (const b of u.buffs) if (b.weak) n *= 1 + b.weak; // 易傷
  if (GUARD[school]) n *= 100 / (100 + Math.max(0, s[GUARD[school]] * (1 - (from?.pen ?? 0)))); // 防禦越高扣越少，永遠扣不到零
  if (u.kind === 'goddess') { if (kind === 'basic' && u.plug > 0) { u.plug--; emit(world, { t: 'plug' }); return 0; } n *= world.goddessTaken * (src?.loud ?? 1) * (src?.boss ? 1 : world.racket); }
  const dealt = n;
  n = soak(u, n);
  const undying = has(u, 'undying');
  u.hp -= n;
  if (undying && u.hp < 1) u.hp = 1;
  u.hitAt = world.tick;
  if (src && src.id !== undefined) { u.hitBy = src.id; if (src.tally) src.tally.dealt += dealt; }
  if (u.tally) u.tally.taken += dealt; else if (u.kind === 'goddess' && src?.type) { const k = src.boss ? src.type : `${src.season} ${src.type}`; world.noise[k] = (world.noise[k] ?? 0) + n; }
  if (!quiet) emit(world, { t: 'hit', a: src?.id ?? -1, b: u.id, n: Math.max(1, Math.round(dealt)), crit, kind, school, tint });
  if (from) leech(world, src, dealt * thirst, kind, from);
  if (kind === 'skill' && src?.kind === 'hero' && u.hp > 0) fire(world, src, 'onSkill', u, dealt);
  if (s.thorns > 0 && src && kind === 'basic' && alive(src)) hurt(world, u, src, dealt * s.thorns + 6, { kind: 'item', school: 'true', quiet: true });
  if (u.kind === 'hero') fire(world, u, 'onHurt', src, dealt);
  if (u.hp <= 0 && !u.lastStand?.(world, u)) fall(world, src, u);
  return dealt;
}

function leech(world, src, dealt, kind, s) {
  if (!alive(src)) return;
  const gain = dealt * (kind === 'basic' ? s.steal : kind === 'skill' ? s.skillSteal : 0), room = s.hp - src.hp; if (gain <= 0) return;
  src.hp += Math.min(room, gain); if (src.tally) src.tally.drank += Math.min(room, gain); if (gain > room) fire(world, src, 'onSpill', src, gain - room);
}

export function heal(world, src, u, amount, { quiet = false } = {}) {
  if (!alive(u)) return 0;
  const s = stats(u), n = amount * (src ? stats(src).heal : 1), before = u.hp;
  u.hp = Math.min(s.hp, u.hp + n);
  const real = u.hp - before;
  if (src?.tally) src.tally[src === u ? 'selfCare' : 'healed'] += real; // 補自己的分開記，選「最出力」時才公平
  if (src && n > real) fire(world, src, 'onSpill', u, n - real); // 補滿了還多的
  if (!quiet && n >= 1) emit(world, { t: 'heal', u: u.id, n: Math.round(n) });
  return real;
}

// ── 推開、拉近 ──
export function shove(world, u, dx, dz, distance, seconds = .22) {
  if (!alive(u) || u.boss || u.fixed || has(u, 'steady')) return;
  const k = u.elite ? .45 : 1, n = ticks(seconds);
  u.push = { vx: dx * distance * k / n, vz: dz * distance * k / n, left: n };
  u.act = null;
}
export function shoveFrom(world, u, x, z, distance, seconds) { const [dx, dz] = toward(x, z, u.x, u.z); shove(world, u, dx, dz, distance, seconds); }
export function pullTo(world, u, x, z, distance, seconds = .3) { const [dx, dz, l] = toward(u.x, u.z, x, z); shove(world, u, dx, dz, Math.min(distance, Math.max(0, l - .6)), seconds); }

// 招式還在起手就被暈住或倒下：沒放出來就不算，冷卻和魔力還他
export function giveBack(world, u) { const a = u.act; if (a?.kind !== 'cast' || a.done) return; u.cd[a.key] = world.tick + ticks(.5); u.mp = Math.min(stats(u).mp, u.mp + a.cost); }

// ── 倒下 ──
const ANGEL = { wait: 120, down: 2, hp: .5 }; // 天使之翼：幾秒一次、趴下幾秒、站起來有幾成血
const standUp = (world, u) => { const s = stats(u); u.hp = Math.max(u.hp, s.hp * ANGEL.hp); u.mp = Math.max(u.mp, s.mp * ANGEL.hp); emit(world, { t: 'angelup', u: u.id }); };
function fall(world, src, u) {
  if (u.kind === 'goddess') { u.hp = 0; world.over ??= { win: false, at: world.tick }; emit(world, { t: 'wake' }); return; }
  if (u.kind === 'hero' && !u.gone) {
    const angel = u.items.find(s => s?.id === 'angelwing' && !(s.ready > world.tick));
    if (angel) { angel.ready = world.tick + ticks(ANGEL.wait); Object.assign(u, { hp: 1, buffs: [], act: null, dash: null, push: null, next: null, order: null, recall: null, stale: true }); buff(world, u, { id: 'angel', invuln: true, stun: true, onEnd: standUp }, ANGEL.down); emit(world, { t: 'angel', u: u.id, s: ANGEL.down }); return; }
  }
  if (u.kind === 'hero') giveBack(world, u);
  const marks = u.buffs.filter(b => b.onFall); // 身上帶著「倒下時會發生什麼」的
  u.hp = 0; u.gone = true; u.fellAt = world.tick; u.buffs = []; u.dash = null; u.push = null; u.act = null; u.stale = true;
  emit(world, { t: 'die', u: u.id, kind: u.kind, by: src?.id ?? -1, x: u.x, z: u.z });
  for (const b of marks) b.onFall(world, u);
  if (u.kind === 'foe') { reward(world, src, u); if (src?.kind === 'hero') fire(world, src, 'onKill', u); }
}

// 直線投射物。onHit 回傳 true 就停下來。
export function shoot(world, src, spec) {
  const shot = { id: world.nextId++, src: src?.id ?? -1, team: src?.team ?? 0, r: .5, life: 1, pierce: true, seen: [], rise: 0, ...spec, born: world.tick };
  const l = len(shot.vx ?? 0, shot.vz ?? 0);
  if (l > 0) { shot.dx = shot.vx / l; shot.dz = shot.vz / l; }
  shot.until = world.tick + ticks(shot.life);
  world.shots.push(shot);
  emit(world, { t: 'shot', id: shot.id, k: shot.k, src: shot.src, x: shot.x, z: shot.z, dx: shot.dx, dz: shot.dz, big: !!shot.big });
  return shot;
}

// 留在地上一陣子的範圍。
export function zone(world, src, spec) {
  const z = { id: world.nextId++, src: src?.id ?? -1, r: 3, every: .5, ...spec, born: world.tick, until: world.tick + ticks(spec.life), next: world.tick + ticks(spec.first ?? spec.every ?? .5) };
  world.zones.push(z);
  emit(world, { t: 'zone', id: z.id, k: z.k, src: z.src, x: z.x, z: z.z, r: z.r, life: spec.life, job: src?.job ? 1 : 0 });
  return z;
}
export const fx = (world, k, x, z, more = {}) => emit(world, { t: 'fx', k, x, z, ...more });
