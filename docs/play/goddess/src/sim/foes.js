// 怪物的行動：看到人就追過去打，看不到人才沿著路走向女神，走到床邊就開始吵。
import { gap, len, near, random, toward } from './math.js';
import { ALTAR, LANES } from './map.js';
import { alive, emit, foesIn, hurt, shoot, slow, ticks } from './combat.js';
import { look, walk } from './motion.js';
import { visible } from './paths.js';
import { has, stats } from './stats.js';
import { FOES } from './foe-types.js';
import { MOVES, facing, pickMove } from './foe-moves.js';
import { friends, tell, untell } from './tells.js';

const SIGHT = [0, 9, 10.5, 10.5, 14], FEEL = 4; // 小兵、特殊兵、菁英、頭目多遠看得到人；多近就算隔著石頭也知道
const LOOK = 10, HOLD = 90, GRUDGE = 4, BETTER = 2.5; // 幾拍看一次四周；盯上一個人多久之後才會換；剛打過我的人當成近多少；要近多少才值得換
const CALL = 5.5, HEARD = 20; // 同伴挨打時，多近的會一起去；多遠的人就算了
const LEASH = 17, TIRED = 150, REST = 80, NARROW = 2.2; // 離自己那條路多遠就不追；追多久都打不到就放棄；放棄之後幾拍只理走到旁邊的人（多近）
const CLOSE = 1.4; // 離打得到還有多遠，就算是圍在旁邊了
const SPRINT = [0, 1.25, 1.2, 1.25, 1.15], SIEGE = 9, BOSS_LAMP = 6; // 追人的時候跑多快；啄木鳥、頭目多近會去打夜燈
// 遠程：吹奏和尖叫是聲音（魔法），雪球和南瓜是硬砸（物理）
const THROW = { toot: { speed: 11, school: 'ap' }, scream: { speed: 13, school: 'ap' }, snowball: { speed: 12, school: 'ad', land: (world, f, u) => slow(world, u, .25, 1.2, 'cold') }, pumpkin: { speed: 9.5, school: 'ad', splash: 1.7 } };
export const hitsWith = type => THROW[FOES[type].shot]?.school ?? 'ad'; // 這種怪的普攻算物理還是魔法
const SWEEP = .6; // 頭目一爪掃到旁邊的人，有幾成力道
const reach = (f, u) => stats(f).range + u.r + f.r;

// ── 找誰打 ──
const taunter = (world, f) => { const mark = f.buffs.find(b => b.taunt !== undefined), id = mark?.taunt ?? (world.tick < (f.focusUntil ?? 0) ? f.focus : undefined), u = world.byId[id]; return alive(u) ? u : null; };
const sore = (world, f) => world.tick - f.hitAt < HOLD ? f.hitBy : -1; // 剛剛是誰打我
const cost = (world, f, u) => gap(u, f) - u.r - (u.id === sore(world, f) ? GRUDGE : 0);
// 看得到的人裡面最近的一個，剛打過我的優先
function seen(world, f) {
  const far = world.tick < f.bored ? NARROW : FOES[f.type].sight ?? SIGHT[f.tier]; let best = null, low = 1e9;
  for (const u of friends(world)) {
    const d = gap(u, f) - u.r; if (d > far || has(u, 'stealth')) continue;
    const c = cost(world, f, u); if (c < low && (d < FEEL || visible(f, u))) { low = c; best = u; }
  }
  return best;
}
function lampFor(world, f) {
  const far = FOES[f.type].loves === 'lamp' ? SIEGE : f.boss ? BOSS_LAMP : 0; if (!far) return null;
  return world.lamps.filter(l => alive(l) && gap(l, f) < far).sort((a, b) => gap(a, f) - gap(b, f) || a.id - b.id)[0] ?? null;
}
// 有人打我：馬上找他算帳，也叫旁邊還沒事做的一起去
function provoked(world, f) {
  if (world.tick - f.hitAt > 8 || world.tick < f.bored) return null;
  const u = world.byId[f.hitBy]; if (u?.kind !== 'hero' || !alive(u) || has(u, 'stealth') || gap(f, u) > HEARD) return null;
  for (const o of foesIn(world, f.x, f.z, CALL)) if (o !== f && o.prey === null) o.alarm = u.id;
  return u;
}
function answer(world, f) { const u = world.byId[f.alarm]; f.alarm = undefined; return alive(u) && !has(u, 'stealth') && world.tick >= f.bored && gap(f, u) < HEARD ? u : null; }

// 離自己那條路多遠。追人的時候也記著走到路的哪一段了
function strayed(f) {
  const lane = LANES[f.season], far = i => len(lane[i][0] - f.x, lane[i][1] - f.z);
  while (f.at < lane.length - 1 && far(f.at + 1) <= far(f.at)) f.at++;
  return far(f.at);
}
// 不追了：從離現在最近的那一段接回去走
function giveUp(world, f) {
  const lane = LANES[f.season]; let low = 1e9;
  for (let i = f.at, best = i; i < lane.length; i++) { const d = len(lane[i][0] - f.x, lane[i][1] - f.z); if (d < low) { low = d; best = i; } if (i === lane.length - 1) f.at = best; }
  f.bored = world.tick + REST; return null;
}
// 還要不要繼續追現在這個人
function keep(world, f) {
  const u = world.byId[f.prey]; if (!alive(u) || has(u, 'stealth')) return null;
  if (gap(f, u) <= reach(f, u) + .6) f.metUntil = world.tick + TIRED;
  if (strayed(f) > LEASH || world.tick > f.metUntil) return giveUp(world, f);
  if ((world.tick + f.id) % LOOK) return u;
  if (u.kind === 'lamp') return seen(world, f) ?? u;
  if (world.tick < f.since + HOLD) return u;
  const other = seen(world, f); return other && other !== u && cost(world, f, other) < cost(world, f, u) - BETTER ? other : u;
}
function hunt(world, f) {
  const forced = taunter(world, f), old = f.prey, u = forced ?? keep(world, f) ?? provoked(world, f) ?? answer(world, f) ?? ((world.tick + f.id) % LOOK ? null : seen(world, f) ?? lampFor(world, f));
  if (u && u.id !== old) { f.since = world.tick; f.metUntil = world.tick + TIRED; if (old === null && u.kind !== 'lamp') emit(world, { t: 'notice', u: f.id, b: u.id }); }
  f.prey = u?.id ?? null; return u;
}

// ── 走路 ──
function march(world, f) {
  const lane = LANES[f.season], last = lane.length - 1;
  if (len(f.x, f.z) < ALTAR + 6) { siege(world, f); return; }
  const at = Math.min(f.at, last), [x, z] = lane[at], [nx, nz] = lane[Math.min(at + 1, last)], [dx, dz] = toward(x, z, nx, nz);
  walk(f, x - dz * f.wide, z + dx * f.wide, .1);
  if (near(f, x - dz * f.wide, z + dx * f.wide, 1.5)) f.at = Math.min(last, f.at + 1);
}
// 走到床邊：每隻站自己的角度，才不會全部擠在同一點
function siege(world, f) {
  const g = world.goddess, seat = f.seat ??= (() => { const [ux, uz] = toward(0, 0, f.x, f.z), a = (random(world) - .5) * 1.7, c = 1 - a * a / 2, s = a; const l = len(ux * c - uz * s, ux * s + uz * c); return [(ux * c - uz * s) / l, (ux * s + uz * c) / l]; })();
  const far = ALTAR + f.r + Math.min(stats(f).range, 5.5) * .8;
  if (gap(f, g) <= reach(f, g)) { attack(world, f, g); return; }
  walk(f, seat[0] * far, seat[1] * far, .1);
}

// ── 普攻 ──
function attack(world, f, u) {
  look(f, ...toward(f.x, f.z, u.x, u.z, f.fx, f.fz));
  if (world.tick < f.ready || has(f, 'disarm')) return;
  const period = 1 / stats(f).as, wind = Math.min(.42, period * .4);
  f.act = { kind: 'attack', target: u.id, since: world.tick, hitAt: world.tick + ticks(wind), endAt: world.tick + ticks(wind + .22), done: false };
  f.ready = world.tick + ticks(period);
  emit(world, { t: 'attack', u: f.id, b: u.id, wind, period });
}
function land(world, f, u) {
  const d = FOES[f.type]; if (!alive(u)) return;
  if (THROW[d.shot]) { fling(world, f, u, d.shot, THROW[d.shot]); return; }
  if (gap(f, u) > reach(f, u) + 1) return;
  const blow = { kind: 'basic', school: 'ad' }, power = stats(f).ad;
  emit(world, { t: 'swing', u: f.id, b: u.id });
  if (d.sweep && u.kind === 'hero') for (const o of friends(world)) if (o !== u && near(o, u.x, u.z, d.sweep)) hurt(world, f, o, power * SWEEP, blow);
  hurt(world, f, u, power, blow);
  if (d.steals && u.kind === 'hero' && u.gold >= d.steals) { u.gold -= d.steals; f.stole = { ...f.stole, [u.id]: (f.stole?.[u.id] ?? 0) + d.steals }; emit(world, { t: 'steal', u: f.id, b: u.id, n: d.steals }); }
}
function fling(world, f, u, k, { speed, school, splash, land: after }) {
  const [dx, dz] = toward(f.x, f.z, u.x, u.z), power = stats(f).ad;
  shoot(world, f, {
    k, x: f.x + dx * .6, z: f.z + dz * .6, vx: dx * speed, vz: dz * speed, homing: u.id, speed, life: 2.5, arc: splash ? 1 : 0,
    onHit(w, s, o) {
      if (splash) { emit(w, { t: 'fx', k: 'foe.splat', x: s.x, z: s.z, r: splash }); for (const h of friends(w)) if (h !== o && near(h, s.x, s.z, splash)) hurt(w, f, h, power * .7, { kind: 'item', school }); }
      hurt(w, f, o, power, { kind: 'basic', school }); after?.(w, f, o); return true;
    },
  });
}

// ── 特殊招式 ──
function begin(world, f, key, prey) {
  const m = MOVES[key], at = m.aim?.(world, f, prey) ?? facing(f, prey), wait = m.wait ?? .4;
  f.cds[key] = world.tick + ticks(m.cd * (f.hurry ?? 1));
  look(f, at.dx, at.dz);
  for (const { wait: own, ...spec } of m.tells?.(world, f, at) ?? []) tell(world, f, spec, own ?? wait);
  f.act = { kind: 'move', key, at, since: world.tick, hitAt: world.tick + ticks(wait), endAt: world.tick + ticks(wait + (m.end ?? .4)), done: false };
  emit(world, { t: 'move', u: f.id, key, wait, end: m.end ?? .4, x: at.x, z: at.z });
}
function proceed(world, f) {
  const act = f.act;
  if (!act.done && world.tick >= act.hitAt) { act.done = true; if (act.kind === 'move') MOVES[act.key].run(world, f, act.at); else land(world, f, world.byId[act.target]); }
  if (f.act === act && world.tick >= act.endAt) f.act = null;
}
function interrupt(world, f) { if (!f.act) return; if (f.act.kind === 'move' && !f.act.done) { untell(world, f); f.cds[f.act.key] = world.tick + 60; } f.act = null; }

export function stepFoe(world, f) {
  if (has(f, 'stun') && !f.boss) { interrupt(world, f); return; }
  if (f.act) { proceed(world, f); return; }
  if (has(f, 'stun')) return;
  if (has(f, 'panic')) { const [dx, dz] = toward(0, 0, f.x, f.z); walk(f, f.x + dx * 3, f.z + dz * 3); return; }
  const prey = hunt(world, f); f.close = prey && prey.kind !== 'lamp' && gap(f, prey) < reach(f, prey) + CLOSE ? prey.id : 0;
  const target = prey ?? (gap(f, world.goddess) < reach(f, world.goddess) + 4 ? world.goddess : null);
  if (f.boss || f.tier === 2 || prey) f.metAt ??= world.tick;
  const key = f.metAt !== undefined ? pickMove(world, f, target) : null;
  if (key) { begin(world, f, key, target); return; }
  if (!prey) { if (!has(f, 'root')) march(world, f); return; }
  if (gap(f, prey) <= reach(f, prey)) { attack(world, f, prey); return; }
  if (!has(f, 'root')) walk(f, prey.x, prey.z, reach(f, prey) * .9, stats(f).ms * SPRINT[f.tier]);
}
