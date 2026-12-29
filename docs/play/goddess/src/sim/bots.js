// 電腦隊友。想法很簡單：哪一路最危險就去哪一路、看到紅圈就走開、沒血回家、招式好了就找人多的地方放。
import { gap, len, near, random, toward } from './math.js';
import { ALTAR, LANES, LANE_LENGTH, LEFT, SEASONS, START, settle } from './map.js';
import { alive, crowded, foesIn, foesOnLine, heroesIn, worth } from './combat.js';
import { canCast, cast } from './act.js';
import { HEROES } from './heroes.js';
import { STYLES, farOf, skillOf, styleOf } from './styles.js';
import { buy, quote } from './items.js';
import { nextBuy, nextGoal } from './advice.js';
import { read } from './books.js';
import { give } from './goddess.js';
import { has, stats } from './stats.js';
import { inside } from './tells.js';
import { JOB_LEVEL, JOB_WAVE, atHome, canJob, canRank, command } from './commands.js';
import { GUARD, SHY } from './calls.js';

const THINK = 6, REACT = 9; // 每幾拍想一次、看到紅圈後幾拍才反應
const RICH = 1500, PILE = 900, CARE = { tank: .24, fighter: .32, assassin: .36, marksman: .4, mage: .4, support: .4 };
const ORDER = { lubu: 'qew', zhaoyun: 'qew', nobunaga: 'qew', hanzo: 'qew', shangxiang: 'weq', mira: 'qwe', zhuge: 'qwe', zeus: 'qwe', luna: 'wqe', renbaling: 'qew', xigua: 'qew', corgi: 'qwe' };

function spendPoints(world, u) {
  if (!u.points) return;
  const order = [...styleOf(u)?.order ?? ORDER[u.type]], fresh = u.level >= 3 ? order.filter(k => !u.ranks[k]) : []; // 三級以前先把三招都學到，再照順序練
  const key = ['r', ...fresh, ...order].find(k => canRank(u, k)); if (key) command(world, u.seat, { k: 'rank', key });
}
// 在女神身邊時：轉職、補藥水、照建議買東西
function shop(world, u) {
  if (!atHome(u)) return;
  if (canJob(world, u)) command(world, u.seat, { k: 'job' });
  if (u.potions < 2 && u.gold > 400) command(world, u.seat, { k: 'brew' });
  const want = nextBuy(world, u); if (!want?.room || u.gold < want.cost) return;
  if (want.book) read(world, u, want.book); else if (!want.gift) buy(world, u, want.id); else if (u.gold > want.cost + 200) give(world, u, want.gift);
}

// 值不值得回家一趟：可以轉職了、錢夠做出下一件、或身上錢太多
function wantsHome(world, u) {
  if (!u.job && world.wave >= JOB_WAVE && u.level >= JOB_LEVEL) return true;
  const goal = nextGoal(u);
  if (goal) { const { cost, room } = quote(u, goal); return room && u.gold >= Math.min(cost, RICH); }
  return !!nextBuy(world, u) && u.gold > PILE;
}
// 這一路暫時沒事才走，而且不會大家一起走光
function errand(world, u) {
  if (u.errand && (world.tick > u.errand || atHome(u) && !wantsHome(world, u))) { u.errand = 0; u.restUntil = world.tick + 450; }
  if (!u.errand) {
    if (world.tick < (u.restUntil ?? 0) || !wantsHome(world, u) || foesIn(world, u.x, u.z, 9).length) return false;
    const f = front(world, u.lane), left = f ? LEFT[Math.min(f.at, LEFT.length - 1)] : 99;
    if (left < 30 || world.heroes.filter(h => h !== u && h.errand).length * 3 >= world.heroes.length) return false;
    u.errand = world.tick + 600; // 最多忙二十秒，忙不完就先回去守
  }
  if (atHome(u)) { u.order = null; return true; }
  if (len(u.x, u.z) > 22 && !foesIn(world, u.x, u.z, 6).length) { if (!u.recall) command(world, u.seat, { k: 'recall' }); return true; }
  go(u, ...START[u.seat % START.length], 'move');
  return true;
}

// 寶箱：手邊沒事、又離得最近的那一個去開。有真人在場就多等一下，讓真人先選
function treasure(world, u) {
  const c = world.chest, wait = world.heroes.some(h => !h.bot) ? 600 : 90;
  if (!c || c.opened || world.tick - c.born < wait || u.hp < stats(u).hp * .5) return false;
  if (world.heroes.some(h => !h.bot && !h.gone && near(h, c.x, c.z, 12))) return false;
  const free = world.heroes.filter(h => h.bot && !h.gone && !h.fleeing && !h.errand).sort((a, b) => gap(a, c) - gap(b, c) || a.id - b.id)[0], f = front(world, u.lane);
  if (free !== u || f && LEFT[Math.min(f.at, LEFT.length - 1)] < 34) return false;
  if (near(u, c.x, c.z, 1.6)) u.order = null; else go(u, c.x, c.z, 'move');
  return true;
}

// 每一路有多急：怪越多、離女神越近越急
function threat(world, season) {
  let sum = 0;
  for (const f of world.foes) if (alive(f) && f.season === season) { const k = 1 - LEFT[Math.min(f.at, LEFT.length - 1)] / LANE_LENGTH; sum += (f.boss ? 9 : f.elite ? 3 : 1) * (.35 + k * k * 2.6); }
  return sum;
}
function chooseLane(world, u) {
  const mates = world.heroes.filter(h => h !== u && !h.gone);
  let best = u.lane ?? SEASONS[u.seat % 4], top = -1;
  for (const season of SEASONS) {
    const crowd = mates.filter(h => laneOf(h) === season).length, score = (threat(world, season) + .3) / (1 + crowd * .95) * (season === u.lane ? 1.3 : 1) * (season === SEASONS[u.seat % 4] ? 1.1 : 1);
    if (score > top) { top = score; best = season; }
  }
  return best;
}
const laneOf = h => h.bot ? h.lane : h.x >= 0 ? (h.z < 0 ? 'spring' : 'summer') : (h.z < 0 ? 'winter' : 'autumn');
const front = (world, season) => world.foes.filter(f => alive(f) && f.season === season).sort((a, b) => LEFT[Math.min(a.at, LEFT.length - 1)] - LEFT[Math.min(b.at, LEFT.length - 1)] || a.id - b.id)[0];

// 紅圈：往最近的出口走
function dodge(world, u) {
  const t = world.tells.find(t => world.tick - t.born > REACT + u.id % 5 && inside(t, u, .35));
  if (!t) return null;
  let dx, dz;
  if (t.shape === 'lane') { const side = (u.x - t.x) * t.dz - (u.z - t.z) * t.dx >= 0 ? 1 : -1; dx = t.dz * side; dz = -t.dx * side; }
  else if (t.shape === 'donut') [dx, dz] = toward(u.x, u.z, t.x, t.z);
  else if (t.shape === 'cone') { const side = (u.x - t.x) * t.dz - (u.z - t.z) * t.dx >= 0 ? 1 : -1; dx = t.dz * side - t.dx * .25; dz = -t.dx * side - t.dz * .25; }
  else [dx, dz] = toward(t.x, t.z, u.x, u.z, 1, 0);
  return [u.x + dx * 3, u.z + dz * 3];
}

// ── 放招 ──
const seen = (world, u, r) => foesIn(world, u.x, u.z, r);
function straight(world, u, reach, half) {
  let best = null, top = 0;
  for (const f of seen(world, u, reach)) { const [dx, dz] = toward(u.x, u.z, f.x, f.z), n = worth(foesOnLine(world, u.x, u.z, dx, dz, reach, half)); if (n > top) { top = n; best = f; } }
  return best && { x: best.x, z: best.z, score: top };
}
const hurtMate = (world, u, r) => heroesIn(world, u.x, u.z, r).sort((a, b) => a.hp / stats(a).hp - b.hp / stats(b).hp || a.id - b.id)[0];
const HOP = { 'shangxiang.q': 4, 'mira.e': 6 }; // 站遠遠打的人，怪貼上來才用這招跳開，跳多遠
const HEAL = new Set(['luna.w', 'corgi.e', 'renbaling.w', 'zeus.e', 'zhaoyun.w']);

function aimSkill(world, u, key) {
  const skill = skillOf(u, key); if (skill.bot) { const at = skill.bot(world, u); return at === true ? { x: u.x + u.fx, z: u.z + u.fz } : at || null; } // 有些招自己知道什麼時候放、往哪放
  const name = `${u.type}.${key}`, need = key === 'r' ? 5 : 1.8;
  if (HEAL.has(name)) {
    const mate = hurtMate(world, u, skill.range), low = mate ? mate.hp / stats(mate).hp : 1;
    if (mate && low < .68 && world.tick - mate.hitAt < 90) return { x: mate.x, z: mate.z };
    if (name === 'luna.w' && near(world.goddess, u.x, u.z, 12) && world.goddess.hp < stats(world.goddess).hp * .8) return { x: u.x, z: u.z };
    return null;
  }
  if (skill.aim === 'self') { const n = worth(seen(world, u, Math.min(skill.range, 6))); return n >= (u.type === 'corgi' && key === 'w' ? 2.5 : need) ? { x: u.x + u.fx, z: u.z + u.fz } : null; }
  if (HOP[name]) { const f = seen(world, u, 3.2)[0]; if (!f) return null; const [dx, dz] = toward(f.x, f.z, u.x, u.z); return { x: u.x + dx * HOP[name], z: u.z + dz * HOP[name] }; }
  if (name === 'hanzo.w' && u.hp / stats(u).hp < .45) { const f = seen(world, u, 4)[0]; if (f) { const [dx, dz] = toward(f.x, f.z, u.x, u.z); return { x: u.x + dx * 6, z: u.z + dz * 6 }; } }
  const spot = skill.aim === 'point' ? crowded(world, u, skill.range, skill.r ?? 2.4) : straight(world, u, skill.range, 1.2);
  return spot && spot.score >= need ? spot : null;
}
function castSomething(world, u) {
  if (u.act?.kind === 'cast' || u.dash) return false;
  for (const key of ['r', 'q', 'w', 'e']) {
    if (canCast(world, u, key) !== 'ok') continue;
    if (key !== 'r' && u.mp < stats(u).mp * .16) continue;
    const at = aimSkill(world, u, key);
    if (at) return cast(world, u, key, at.x, at.z);
  }
  return false;
}

// ── 走位 ──
function go(u, x, z, kind = 'amove') { const [gx, gz] = settle(x, z, u.r); if (u.order?.kind === kind && len(u.order.x - gx, u.order.z - gz) < 1.2) return; u.order = { kind, x: gx, z: gz }; }
function fight(world, u) {
  const s = stats(u), busy = !styleOf(u)?.strolls && (u.act || world.tick >= (u.ready ?? 0)); if (!farOf(u)) return false; // busy：該站著打了。邊走邊射的人不用停
  const close = world.foes.filter(f => alive(f) && gap(f, u) < 2.4 + f.r).sort((a, b) => gap(a, u) - gap(b, u) || a.id - b.id)[0];
  if (!close || busy || u.hp > s.hp * (styleOf(u)?.steady ?? .92)) return false; // 站著打才划算的流派，血少一點才肯退
  const [dx, dz] = toward(close.x, close.z, u.x, u.z), [hx, hz] = toward(u.x, u.z, 0, 0);
  go(u, u.x + (dx * .8 + hx * .5) * 3, u.z + (dz * .8 + hz * .5) * 3, 'move');
  return true;
}
function relight(world, u) {
  if (u.hp < stats(u).hp * .55) return false;
  const lamp = world.lamps.filter(l => l.gone && gap(l, u) < 15 && !foesIn(world, l.x, l.z, 8).length).sort((a, b) => gap(a, u) - gap(b, u) || a.id - b.id)[0];
  if (!lamp) return false;
  const [dx, dz] = toward(lamp.x, lamp.z, 0, 0);
  go(u, lamp.x + dx * 1.5, lamp.z + dz * 1.5, 'move');
  return true;
}

function retreat(world, u) {
  const s = stats(u), low = u.hp / s.hp, care = CARE[HEROES[u.type].tag] ?? .35, close = foesIn(world, u.x, u.z, 7).length;
  if (low < care + .2 && u.potions && close) command(world, u.seat, { k: 'drink' });
  if (u.fleeing) { if (low > .82 && atHome(u)) u.fleeing = false; } else if (low < care) u.fleeing = true;
  if (!u.fleeing) return false;
  if (len(u.x, u.z) < ALTAR + 5) { if (close) return false; u.order = null; return true; }
  if (!close && len(u.x, u.z) > 22) { if (!u.recall) command(world, u.seat, { k: 'recall' }); return true; }
  go(u, ...START[u.seat % START.length], 'move');
  return true;
}

// ── 被叫走了（calls.js）── 先趕過去，到了就打那附近的怪
const THERE = 6.5, AROUND = 13, FAR = 22; // 多近算到了、到了之後管多遠的怪、多遠就用傳送的
function answer(world, u) {
  const c = u.call; if (!c) return false;
  const who = c.who === null ? null : world.byId[c.who];
  if (world.tick > c.until || who?.gone) { u.call = null; return false; }
  const x = who ? who.x : c.x, z = who ? who.z : c.z, d = len(u.x - x, u.z - z);
  if (c.kind === 'danger') { const [dx, dz] = toward(x, z, u.x, u.z, 0, 1); if (d > SHY) u.order = { kind: 'stop' }; else go(u, x + dx * (SHY + 1.5), z + dz * (SHY + 1.5), 'move'); return true; }
  const guard = c.kind === 'guard';
  if (d > (guard ? GUARD : THERE)) {
    if (guard && d > FAR && !foesIn(world, u.x, u.z, 6).length) { if (!u.recall) command(world, u.seat, { k: 'recall' }); return true; }
    go(u, x, z, 'move'); return true;
  }
  if (castSomething(world, u) || fight(world, u)) return true;
  const f = world.foes.filter(o => alive(o) && len(o.x - x, o.z - z) < AROUND + o.r).sort((a, b) => len(a.x - x, a.z - z) - len(b.x - x, b.z - z) || a.id - b.id)[0];
  if (f) { go(u, f.x, f.z); return true; }
  if (guard) return false; // 她旁邊沒事了，回去忙自己的
  const side = u.seat % 2 ? 1.8 : -1.8; if (d > 3) go(u, x + side, z + 1.2); return true;
}

export function think(world, u) {
  if ((world.tick + u.id * 2) % THINK && !(u.dodging && world.tick < u.dodging)) return;
  if (!u.style) command(world, u.seat, { k: 'style', id: STYLES[u.type][random(world) < .5 ? 0 : 1].id });
  spendPoints(world, u); shop(world, u);
  if (has(u, 'stun') || u.dash) return;
  const out = dodge(world, u);
  if (out) { u.recall = null; u.dodging = world.tick + 4; go(u, ...out, 'move'); return; }
  u.dodging = 0;
  if (retreat(world, u) || answer(world, u) || errand(world, u) || treasure(world, u)) return;
  if (world.clock && world.byId[world.clock]?.snooze) { const f = world.byId[world.clock]; go(u, f.x + (u.seat % 3 - 1), f.z + 2, 'move'); return; }
  if (castSomething(world, u)) return;
  if (fight(world, u)) return;
  if (world.tick >= (u.laneAt ?? 0)) { u.lane = chooseLane(world, u); u.laneAt = world.tick + 75 + Math.floor(random(world) * 45); }
  const boss = world.foes.find(f => alive(f) && f.boss && len(f.x, f.z) < 34);
  if (boss && gap(boss, u) < 40 && world.heroes.filter(h => !h.gone && gap(h, boss) < 12).length < 3) { go(u, boss.x, boss.z); return; }
  const f = front(world, u.lane);
  if (!f) { if (relight(world, u)) return; const lane = LANES[u.lane], spot = lane[Math.floor(lane.length * .62)]; if (!near(u, ...spot, 3)) go(u, ...spot); return; }
  const spot = LEFT[f.at] > 62 ? LANES[u.lane][Math.floor(LANES[u.lane].length * .5)] : [f.x, f.z];
  const [dx, dz] = toward(f.x, f.z, 0, 0), stand = farOf(u) ? 3 : 0;
  go(u, spot[0] + dx * stand, spot[1] + dz * stand);
}
