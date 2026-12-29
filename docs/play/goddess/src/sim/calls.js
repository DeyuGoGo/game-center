// 電腦隊友什麼時候要丟下手邊的事：女神旁邊有怪卻沒人擋，或有人按 G、C、V。
// 這裡只決定叫誰、去哪裡、待多久；怎麼走、怎麼打看 bots.js。
import { len } from './math.js';
import { alive, emit, ticks } from './combat.js';

const EVERY = 10, NEAR = 12.5, LOAD = 3, PATIENT = 40, EACH = 4; // 幾拍看一次；怪多近算來吵她；有多少隻、多久沒人擋才叫人；一個人擋得住幾隻
const STAY = 5, COME = 14, SHUN = 4; // 女神旁邊清乾淨後再待幾秒；被叫去最多待幾秒；說這裡危險時躲幾秒
export const GUARD = 14, SHY = 9; // 離女神多近算在守她；躲多遠
const weigh = f => f.boss ? 7 : f.elite ? 2.5 : 1, free = h => h.bot && !h.gone && !h.fleeing, home = h => len(h.x, h.z);

const summon = (world, h, kind, x, z, seconds, who = null) => { h.call = { kind, x, z, who, until: world.tick + ticks(seconds) }; };

// 女神旁邊沒人擋：最近的先回來，怪越多叫越多人。正在聽玩家的話的人排後面
export function stepCalls(world) {
  if (world.tick % EVERY) return;
  let load = 0; for (const f of world.foes) if (alive(f) && home(f) < NEAR + f.r) load += weigh(f);
  if (load < LOAD) { world.raidAt = 0; return; }
  world.raidAt ||= world.tick;
  if (world.tick - world.raidAt < PATIENT) return;
  const mine = h => h.call?.kind === 'guard', on = h => mine(h) || home(h) < GUARD, ready = world.heroes.filter(h => !h.gone && !h.fleeing && on(h));
  for (const h of ready) if (h.bot) summon(world, h, 'guard', 0, 0, STAY);
  const lack = Math.ceil(load / EACH) - ready.length; if (lack <= 0) return;
  const far = h => home(h) + (h.call ? 30 : 0), more = world.heroes.filter(h => free(h) && !on(h)).sort((a, b) => far(a) - far(b) || a.id - b.id).slice(0, lack);
  for (const h of more) summon(world, h, 'guard', 0, 0, STAY);
  if (more.length) emit(world, { t: 'coming', who: more.map(h => h.id), type: 'guard' });
}

// 有人按了 G（到這裡來）、C（來幫我）、V（這裡危險）。正在守女神的不會走開
export function rally(world, u, type, x, z) {
  const bots = world.heroes.filter(h => h !== u && free(h) && h.call?.kind !== 'guard').sort((a, b) => len(a.x - x, a.z - z) - len(b.x - x, b.z - z) || a.id - b.id);
  const list = type === 'danger' ? bots.filter(h => len(h.x - x, h.z - z) < SHY) : bots.slice(0, type === 'go' ? Math.max(2, Math.ceil(bots.length / 2)) : 2);
  for (const h of list) summon(world, h, type, x, z, type === 'danger' ? SHUN : COME, type === 'help' && !u.gone ? u.id : null);
  if (world.heroes.some(h => h.bot)) emit(world, { t: 'coming', who: list.map(h => h.id), type, u: u.id });
}
