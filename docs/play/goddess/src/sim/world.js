// 一局遊戲。同樣的亂數種子加上同樣的指令，在每台電腦上每一拍都會算出一樣的結果。
import { RATE, cos, sin } from './math.js';
import { START } from './map.js';
import { emit, fire, ticks, tickBuffs } from './combat.js';
import { stepHero, stepRecall } from './act.js';
import { makeRoom, spread, stepForced } from './motion.js';
import { stats } from './stats.js';
import { makeGoddess, makeHero, makeLamps } from './units.js';
import { stepFoe } from './foes.js';
import { stepPet } from './pets.js';
import { stepLamps, stepShots, stepZones } from './fields.js';
import { stepGoddess } from './goddess.js';
import { PREP, scaleFor, stepWaves } from './waves.js';
import { stepClock } from './clock.js';
import { command } from './commands.js';
import { think } from './bots.js';
import { gainGold } from './rewards.js';
import { untell } from './tells.js';
import { stepChest } from './chest.js';
import { stepCalls } from './calls.js';
import { fresh } from './styles.js';

export const HARD = {
  easy: { name: '簡單', hp: .74, ad: .78, taken: .75 },
  normal: { name: '一般', hp: 1, ad: 1, taken: 1 },
  hard: { name: '困難', hp: 1.12, ad: 1.18, taken: 1.12 },
};
const LINGER = 40, WAGE = 2, DEEP = .62; // 屍體多留幾拍給畫面用；每秒自動拿到的錢；女神睡得沉，同樣的吵鬧對她只有六成

export function createWorld({ seed = 1, players, hard = 'normal' }) {
  const h = HARD[hard] ?? HARD.normal, scale = scaleFor(players.length), noise = h.taken * DEEP;
  const world = {
    tick: 0, seed: seed | 0, nextId: 1, events: [], later: [], heroes: [], foes: [], pets: [], lamps: [], shots: [], zones: [], tells: [], queue: [], byId: {},
    hard: h, hardName: hard, scale, hardTaken: noise, goddessTaken: noise, racket: 1, xpRate: scale.reward, goldRate: scale.reward, lampPower: 1,
    wave: 0, power: { hp: scale.hp * h.hp, ad: h.ad }, kills: 0, noise: {}, over: null, clock: null, goddess: null, chest: null, raidAt: 0, nextAt: ticks(PREP),
  };
  makeGoddess(world); makeLamps(world);
  players.forEach((p, i) => makeHero(world, i, p));
  return world;
}

function revive(world, u) {
  if (world.tick < u.revive) return;
  const [x, z] = START[u.seat % START.length];
  Object.assign(u, { gone: false, x, z, px: x, pz: z, order: null, act: null, dash: null, push: null, next: null, again: null, recall: null, stale: true, buffs: [], ready: world.tick, ...fresh() });
  const s = stats(u); u.hp = s.hp; u.mp = s.mp;
  emit(world, { t: 'revive', u: u.id, x, z });
}
const reviveTime = (world, u) => 5 + u.level * .9 + Math.min(10, world.wave * .6);

function stepHeroes(world) {
  for (const u of world.heroes) {
    if (u.gone) { if (!u.revive || u.revive < u.fellAt) { u.revive = u.fellAt + ticks(reviveTime(world, u)); u.tally.falls++; u.recall = null; u.next = null; u.order = null; } revive(world, u); continue; }
    tickBuffs(world, u);
    const s = stats(u), calm = world.tick - u.hitAt > 150 ? 2.2 : 1, home = Math.abs(u.x) < 11 && Math.abs(u.z) < 11 ? .05 : 0;
    u.hp = Math.min(s.hp, u.hp + (s.hpr * calm + s.hp * home) / RATE); u.mp = Math.min(s.mp, u.mp + (s.mpr + s.mp * home) / RATE);
    fire(world, u, 'onTick');
    if (stepForced(world, u)) continue;
    stepRecall(world, u);
    if (u.bot) think(world, u);
    stepHero(world, u);
  }
}
function stepFoes(world) {
  for (const f of world.foes) {
    if (f.gone) continue;
    tickBuffs(world, f);
    if (f.gone) continue;
    if (f.id === world.clock && stepClock(world, f)) continue;
    if (stepForced(world, f)) continue;
    stepFoe(world, f);
  }
}

export function step(world, commands = []) {
  world.tick++; world.events = [];
  for (const list of [world.heroes, world.foes, world.pets]) for (const u of list) { u.px = u.x; u.pz = u.z; u.walked = u.moving; u.moving = false; }
  for (const [seat, c] of commands) command(world, seat, c);
  if (world.later.length) { const due = world.later.filter(l => l.at <= world.tick); if (due.length) { world.later = world.later.filter(l => l.at > world.tick); for (const l of due) l.run(world); } }
  stepWaves(world); stepCalls(world);
  stepHeroes(world);
  for (const p of world.pets) if (!p.gone) { tickBuffs(world, p); if (!p.gone && !stepForced(world, p)) stepPet(world, p); }
  stepFoes(world); stepLamps(world); stepChest(world); stepShots(world); stepZones(world); stepGoddess(world);
  spread(world); makeRoom(world);
  if (world.tells.length) world.tells = world.tells.filter(t => t.until > world.tick);
  for (const e of world.events) if (e.t === 'die') untell(world, { id: e.u });
  if (world.tick % RATE === 0) for (const u of world.heroes) gainGold(world, u, WAGE, false);
  sweep(world);
  return world.events;
}
function sweep(world) {
  const old = u => u.gone && world.tick - (u.fellAt || world.tick) > LINGER;
  if (world.tick % 15) return;
  for (const key of ['foes', 'pets']) if (world[key].some(old)) { for (const u of world[key]) if (old(u)) delete world.byId[u.id]; world[key] = world[key].filter(u => !old(u)); }
}

// 核對用的指紋：每台電腦算出來要一樣。
export function digest(world) {
  let h = 2166136261;
  const mix = v => { h = Math.imul(h ^ Math.round(v * 256), 16777619) >>> 0; };
  mix(world.tick); mix(world.seed); mix(world.goddess.hp); mix(world.chest?.hold ?? -1);
  for (const list of [world.heroes, world.foes, world.pets, world.lamps]) for (const u of list) { mix(u.id); mix(u.x); mix(u.z); mix(u.hp); mix(u.gold ?? 0); }
  return h;
}
export { cos, sin };
