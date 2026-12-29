// 召喚出來幫忙打的：半藏的分身。時間到就消失。
import { gap, near, toward } from './math.js';
import { alive, emit, hurt, ticks } from './combat.js';
import { settle } from './map.js';
import { look, walk } from './motion.js';
import { has, stats } from './stats.js';

const LOOK_FAR = 6.5, SHARE = 1.8;
// 每個分身各站一邊：從不同方向圍上去，也不會跟本人疊在一起
const SIDES = [[.96, .28], [-.72, .7], [-.24, -.97], [.3, .95]], ROOM = 1.7, APART = 1.05;

export function summon(world, u, { type, look: skin, x, z, life, base, slot = 0 }) {
  [x, z] = settle(x, z, .4);
  const p = { id: world.nextId++, kind: 'pet', type, look: skin, job: u.job, team: 0, owner: u.id, slot: slot % SIDES.length, x, z, px: x, pz: z, fx: u.fx, fz: u.fz, side: u.side, r: .42, base: { hpr: 0, ...base }, items: null, buffs: [], stale: true, act: null, dash: null, push: null, ready: 0, hitAt: -999, gone: false, moving: false, tally: u.tally, until: world.tick + ticks(life) };
  p.hp = stats(p).hp;
  world.pets.push(p); world.byId[p.id] = p;
  emit(world, { t: 'summon', u: p.id, owner: u.id });
  return p;
}

// 找最近的怪；別的分身正在打的那隻往後排，才不會全部擠去打同一隻
const pick = (world, p) => {
  const busy = world.pets.filter(o => o !== p && !o.gone && o.owner === p.owner && o.aim !== undefined).map(o => o.aim);
  let best = null, low = LOOK_FAR;
  for (const f of world.foes) {
    if (!alive(f)) continue;
    const far = gap(p, f) - f.r, d = far + (f.boss ? 0 : busy.filter(id => id === f.id).length * SHARE);
    if (far < LOOK_FAR && d < low + (best ? 0 : SHARE * 3)) { low = d; best = f; }
  }
  return best;
};

export function stepPet(world, p) {
  if (world.tick >= p.until) { p.gone = true; p.fellAt = world.tick; emit(world, { t: 'die', u: p.id, kind: 'pet', by: -1, x: p.x, z: p.z }); return; }
  if (has(p, 'stun')) { p.act = null; return; }
  if (p.act) {
    const act = p.act, f = world.byId[act.target];
    if (!act.done && world.tick >= act.hitAt) { act.done = true; if (alive(f) && gap(p, f) < stats(p).range + f.r + 1.4) { hurt(world, p, f, stats(p).ad, { kind: 'basic', school: 'ad' }); emit(world, { t: 'swing', u: p.id, b: f.id }); } }
    if (world.tick >= act.endAt) p.act = null;
    return;
  }
  const f = pick(world, p), owner = world.byId[p.owner], [sx, sz] = SIDES[p.slot]; p.aim = f?.id;
  if (!f) { const x = owner.x + sx * ROOM, z = owner.z + sz * ROOM; if (!near(p, x, z, .5)) walk(p, x, z, .2); return; }
  const reach = stats(p).range + f.r;
  if (gap(p, f) > reach) { walk(p, f.x + sx * reach * .7, f.z + sz * reach * .7); return; }
  const close = [owner, ...world.pets].find(o => o !== p && !o.gone && (o === owner || o.owner === p.owner && o.id < p.id) && gap(p, o) < APART);
  if (close && world.tick >= p.ready) { const [dx, dz] = toward(close.x, close.z, p.x, p.z, sx, sz), x = p.x + dx * .5, z = p.z + dz * .5; if (near(f, x, z, reach)) { walk(p, x, z, .02); return; } }
  look(p, ...toward(p.x, p.z, f.x, f.z, p.fx, p.fz));
  if (world.tick < p.ready) return;
  p.ready = world.tick + ticks(1 / stats(p).as);
  p.act = { kind: 'attack', target: f.id, since: world.tick, hitAt: world.tick + 5, endAt: world.tick + 10, done: false };
  emit(world, { t: 'attack', u: p.id, b: f.id, wind: .17, period: 1 / stats(p).as });
}
