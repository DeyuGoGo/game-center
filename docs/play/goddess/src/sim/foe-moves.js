// 怪物的特殊招式。aim 決定往哪裡、tells 畫警告、run 在警告結束時發生。wait 是警告多久，cd 冷卻幾秒。
import { cos, gap, len, random, sin, toward } from './math.js';
import { after, alive, buff, foesIn, fx, heal, hurt, shove, shoveFrom, slow, stun, zone, ticks, shoot } from './combat.js';
import { caught, friends, tell } from './tells.js';
import { settle } from './map.js';
import { dash } from './motion.js';
import { stats } from './stats.js';
import { FOES, LINEUP } from './foe-types.js';
import { makeFoe } from './units.js';

// 撞、踩、抓是物理（護甲擋），叫聲、鈴聲、爆炸聲是魔法（魔抗擋）
const BLOW = { kind: 'skill', school: 'ad' }, NOISE = { kind: 'skill', school: 'ap' };
const smash = (world, f, spec, power, more, how = BLOW) => { for (const u of caught(world, spec)) { hurt(world, f, u, stats(f).ad * power, how); more?.(u); } };
const facing = (f, u) => { const [dx, dz] = u ? toward(f.x, f.z, u.x, u.z, f.fx, f.fz) : [f.fx, f.fz]; return { x: f.x, z: f.z, dx, dz }; };
const spot = (f, u, far) => { const [dx, dz, l] = toward(f.x, f.z, u.x, u.z, f.fx, f.fz), k = Math.min(l, far); return { x: f.x + dx * k, z: f.z + dz * k, dx, dz }; };
const between = (lo, hi) => (world, f, prey) => { const d = prey ? gap(f, prey) : 1e9; return d > lo && d < hi; };
const company = (r, n, test = () => true) => (world, f) => foesIn(world, f.x, f.z, r).filter(o => o !== f && test(o)).length >= n;
const farthest = (world, f, r) => friends(world).filter(u => gap(f, u) < r).sort((a, b) => gap(b, f) - gap(a, f) || a.id - b.id)[0];

// 直線衝撞：沿路撞到的都算。
function rush(world, f, at, length, seconds, power, more, end) {
  const seen = new Set();
  dash(world, f, f.x + at.dx * length, f.z + at.dz * length, seconds, {
    clip: 'attack',
    step(w, me, d) { for (const u of friends(w)) { if (seen.has(u.id) || gap(me, u) > me.r + u.r + .55) continue; seen.add(u.id); hurt(w, me, u, stats(me).ad * power, BLOW); more?.(w, u, d); } },
    end,
  });
}
// 頭目叫小兵出來
function call(world, f, types, count) {
  for (let i = 0; i < count; i++) { const a = i / count * 6.283 + f.id, type = types[i % types.length], [x, z] = settle(f.x + cos(a) * 3, f.z + sin(a) * 3, .5); const o = makeFoe(world, type, f.season, { power: world.power, x, z, at: f.at, wide: i % 3 - 1, loot: .4 }); o.ready = world.tick + 24; }
}

export const MOVES = {
  march: { cd: 8, wait: .5, end: .4, need: company(6, 2), run(world, f) { fx(world, 'foe.march', f.x, f.z, { u: f.id, r: 6 }); for (const o of foesIn(world, f.x, f.z, 6)) buff(world, o, { id: 'march', mods: { ms: .35, as: .2 } }, 4); } },
  drum: { cd: 5.5, wait: .4, end: .35, need: company(5, 2), run(world, f) { fx(world, 'foe.drum', f.x, f.z, { u: f.id, r: 5 }); for (const o of foesIn(world, f.x, f.z, 5)) buff(world, o, { id: 'drum', mods: { dmg: .25, armor: 12 } }, 5); } },
  bells: { cd: 6, wait: .5, end: .4, need: company(5.5, 1, o => o.hp < stats(o).hp * .75), run(world, f) { fx(world, 'foe.bells', f.x, f.z, { u: f.id, r: 5.5 }); for (const o of foesIn(world, f.x, f.z, 5.5)) heal(world, null, o, stats(o).hp * (o.boss ? .015 : .1)); } },
  honk: {
    cd: 7.5, wait: .95, end: .5, need: between(0, 4.9), aim: (w, f, u) => facing(f, u), tells: (w, f, at) => [{ shape: 'cone', ...at, r: 5.4, wide: .6 }],
    run(world, f, at) { fx(world, 'foe.honk', f.x, f.z, { u: f.id, ...at, r: 5.4 }); smash(world, f, { shape: 'cone', ...at, r: 5.4, wide: .6 }, 2.1, u => { slow(world, u, .4, 1.6); shove(world, u, at.dx, at.dz, 1.6, .2); }, NOISE); },
  },
  ram: {
    cd: 9, wait: .85, end: .6, need: between(2.2, 8), aim: (w, f, u) => facing(f, u), tells: (w, f, at) => [{ shape: 'lane', ...at, r: 8, half: 1.2 }],
    run(world, f, at) { fx(world, 'foe.ram', f.x, f.z, { u: f.id, ...at }); rush(world, f, at, 8, .42, 2.3, (w, u) => { stun(w, u, .7, f); shoveFrom(w, u, f.x, f.z, 1.2, .2); }); },
  },
  hop: { cd: 4.5, wait: .1, end: .4, need: between(2.2, 5.6), aim: (w, f, u) => facing(f, u), run(world, f, at) { dash(world, f, f.x + at.dx * 3.2, f.z + at.dz * 3.2, .34, { clip: 'run', high: 1.5 }); } },
  slide: { cd: 6, wait: .22, end: .5, need: between(2.2, 6), aim: (w, f, u) => facing(f, u), run(world, f, at) { fx(world, 'foe.slide', f.x, f.z, { u: f.id, ...at }); rush(world, f, at, 5, .4, 1.4); } },
  crackers: {
    cd: 9, wait: .4, end: .5, need: between(0, 6.5), aim: (w, f, u) => facing(f, u),
    run(world, f, at) {
      for (let i = 0; i < 7; i++) {
        const a = random(world) * 6.283, d = 1.2 + random(world) * 3.6, ahead = i < 4 ? 2.4 : 0, x = f.x + at.dx * ahead + cos(a) * d, z = f.z + at.dz * ahead + sin(a) * d, spec = { shape: 'disc', x, z, r: 1.45 }, wait = .75 + i * .13;
        fx(world, 'foe.toss', f.x, f.z, { x1: x, z1: z, wait });
        tell(world, null, spec, wait);
        after(world, wait, () => { fx(world, 'foe.cracker', x, z, { r: 1.5 }); smash(world, f, spec, 1.35, null, NOISE); });
      }
    },
  },
  slam: {
    cd: 8, wait: 1, end: .6, need: between(0, 4.8), aim: (w, f, u) => spot(f, u, 3), tells: (w, f, at) => [{ shape: 'disc', ...at, r: 3.1 }],
    run(world, f, at) { fx(world, 'foe.slam', at.x, at.z, { u: f.id, r: 3.1 }); smash(world, f, { shape: 'disc', ...at, r: 3.1 }, 2.5, u => { stun(world, u, .6, f); }); },
  },

  // ── 公雞王 ──
  crow: {
    cd: 8.5, wait: 1.15, end: .7, need: between(0, 8), aim: (w, f, u) => facing(f, u), tells: (w, f, at) => [{ shape: 'cone', ...at, r: 9, wide: .52 }],
    run(world, f, at) { fx(world, 'boss.crow', f.x, f.z, { u: f.id, ...at, r: 9 }); smash(world, f, { shape: 'cone', ...at, r: 9, wide: .52 }, 2.6, u => shove(world, u, at.dx, at.dz, 3, .26), NOISE); },
  },
  reveille: { cd: 17, first: 6, wait: .9, end: .8, need: () => true, run(world, f) { fx(world, 'boss.reveille', f.x, f.z, { u: f.id, r: 12 }); call(world, f, [LINEUP[f.season].basic], 5 + Math.floor(world.heroes.length / 2)); for (const o of foesIn(world, f.x, f.z, 12)) buff(world, o, { id: 'march', mods: { ms: .35, as: .25 } }, 5); } },
  // ── 牛蛙王 ──
  leap: {
    cd: 10, wait: .7, end: 1.1, need: (w, f) => !!farthest(w, f, 11), aim: (w, f) => spot(f, farthest(w, f, 11), 10), tells: (w, f, at) => [{ shape: 'disc', ...at, r: 3.9, wait: 1.3 }],
    run(world, f, at) {
      dash(world, f, at.x, at.z, .6, { pass: true, clip: 'run', high: 5.5, end(w, me) {
        const spec = { shape: 'disc', x: me.x, z: me.z, r: 3.9 };
        fx(w, 'boss.land', me.x, me.z, { u: me.id, r: 3.9 }); smash(w, me, spec, 2.7, u => stun(w, u, .6, me));
        zone(w, null, { k: 'mud', x: me.x, z: me.z, r: 3.9, life: 5, every: .3, onTick(ww, z) { for (const u of friends(ww)) if (len(u.x - z.x, u.z - z.z) < z.r) slow(ww, u, .4, .5, 'mud'); } });
      } });
    },
  },
  belly: {
    cd: 12, wait: 1.25, end: .7, need: between(0, 6), tells: (w, f) => [{ shape: 'disc', x: f.x, z: f.z, r: 6.2 }],
    run(world, f) { fx(world, 'boss.belly', f.x, f.z, { u: f.id, r: 6.2 }); smash(world, f, { shape: 'disc', x: f.x, z: f.z, r: 6.2 }, 2.1, u => shoveFrom(world, u, f.x, f.z, 4, .3)); },
  },
  // ── 秋老虎：連撲三次，每次換一個人 ──
  pounce: {
    cd: 11, wait: .72, end: .55, need: (w, f) => !!farthest(w, f, 11), aim: (w, f) => facing(f, farthest(w, f, 11)), tells: (w, f, at) => [{ shape: 'lane', ...at, r: 9, half: 1.5 }],
    run(world, f, at) {
      fx(world, 'boss.pounce', f.x, f.z, { u: f.id, ...at });
      rush(world, f, at, 9, .32, 1.9, (w, u) => shoveFrom(w, u, f.x, f.z, 1.6, .2), (w, me) => { const n = (me.chain ?? 0) + 1; me.chain = n % 3; if (n < 3 && farthest(w, me, 11)) me.again = 'pounce'; });
    },
  },
  crash: {
    cd: 8, wait: 1, end: .6, need: between(0, 5.6), aim: (w, f, u) => facing(f, u), tells: (w, f, at) => [{ shape: 'cone', ...at, r: 6.4, wide: 1.05 }],
    run(world, f, at) { fx(world, 'boss.crash', f.x, f.z, { u: f.id, ...at, r: 6.4 }); smash(world, f, { shape: 'cone', ...at, r: 6.4, wide: 1.05 }, 2.5, u => stun(world, u, .6, f)); },
  },
  // ── 夢遊熊 ──
  flop: {
    cd: 9, wait: 1.4, end: .9, need: (w, f, prey) => !!prey && gap(f, prey) < 7 + prey.r, aim: (w, f, u) => spot(f, u, 3.6), tells: (w, f, at) => [{ shape: 'disc', ...at, r: 4.8 }],
    run(world, f, at) { fx(world, 'boss.flop', at.x, at.z, { u: f.id, r: 4.8 }); const spec = { shape: 'disc', ...at, r: 4.8 }; smash(world, f, spec, 2.8, u => stun(world, u, 1, f)); if (len(at.x, at.z) < 4.8 + world.goddess.r) hurt(world, f, world.goddess, stats(f).ad * 1.5, BLOW); },
  },
  snore: {
    cd: 7, first: 3, wait: .6, end: .5, need: (w, f) => friends(w).some(u => gap(f, u) < 11),
    run(world, f) {
      const list = friends(world).filter(u => gap(f, u) < 12).sort((a, b) => a.id - b.id);
      for (let i = 0; i < 4; i++) { const u = list[i % list.length], [ax, az] = u ? toward(f.x, f.z, u.x, u.z) : [1, 0], a = (i - 1.5) * .42, c = cos(a), s = sin(a), dx = ax * c - az * s, dz = ax * s + az * c; shoot(world, f, { k: 'snore', x: f.x + dx * 1.5, z: f.z + dz * 1.5, vx: dx * 4.2, vz: dz * 4.2, r: .95, life: 3.4, onHit(w, shot, h) { hurt(w, f, h, stats(f).ad * .6, NOISE); stun(w, h, 1.3, f); return true; } }); }
    },
  },
  // ── 早上六點的鬧鐘 ──
  ring: {
    cd: 8.5, wait: 1.35, end: .7, need: between(0, 13),
    aim(world, f) { f.beat = (f.beat ?? 0) + 1; return { x: f.x, z: f.z, dx: f.fx, dz: f.fz, far: f.beat % 2 === 0 }; },
    tells: (w, f, at) => [at.far ? { shape: 'donut', x: f.x, z: f.z, r: 14, inner: 5 } : { shape: 'disc', x: f.x, z: f.z, r: 7 }],
    run(world, f, at) { const spec = at.far ? { shape: 'donut', x: f.x, z: f.z, r: 14, inner: 5 } : { shape: 'disc', x: f.x, z: f.z, r: 7 }; fx(world, 'boss.ring', f.x, f.z, { u: f.id, r: spec.r, inner: spec.inner ?? 0 }); smash(world, f, spec, 2.4, u => stun(world, u, .5, f), NOISE); hurt(world, f, world.goddess, stats(f).ad * 1.15, NOISE); }, // 不管離多遠，每響一次女神都會被吵到
  },
  hands: {
    cd: 12, wait: 1.1, end: 1.6, need: between(0, 12), aim: (w, f, u) => facing(f, u),
    tells: (w, f, at) => sweep(f, at, 0),
    run(world, f, at) {
      for (let i = 0; i < 3; i++) {
        if (i) after(world, i * .55 - .5, () => { if (alive(f)) for (const s of sweep(f, at, i)) tell(world, f, s, .5); });
        after(world, i * .55 + .01, () => { if (!alive(f)) return; for (const s of sweep(f, at, i)) { fx(world, 'boss.hand', f.x, f.z, { u: f.id, dx: s.dx, dz: s.dz, r: s.r }); smash(world, f, s, 1.7); } });
      }
    },
  },
  wind: { cd: 16, first: 9, wait: 1, end: .6, need: () => true, run(world, f) { fx(world, 'boss.wind', f.x, f.z, { u: f.id, r: 4 }); buff(world, f, { id: 'wound', mods: { as: .5, ms: .4 } }, 6); call(world, f, ['sparrow', 'mosquito', 'cricket', 'penguin'], 6 + world.heroes.length); } },
};
// 時針和分針：兩條長條，每次轉 35 度
function sweep(f, at, i) { return [0, 2.1].map((base, k) => { const a = base + i * (k ? -.62 : .62), c = cos(a), s = sin(a); return { shape: 'lane', x: f.x, z: f.z, dx: at.dx * c - at.dz * s, dz: at.dx * s + at.dz * c, r: k ? 9 : 13, half: 1.15 }; }); }

const FIRST = 1.5; // 剛遇到敵人先正常打，不要一見面就放大招
export function pickMove(world, f, prey) {
  if (f.again) { const key = f.again; f.again = null; return key; }
  for (const key of FOES[f.type].moves ?? []) {
    const m = MOVES[key];
    if ((f.cds[key] ?? f.metAt + ticks(m.first ?? FIRST)) > world.tick || !(m.need ?? between(0, 6))(world, f, prey)) continue;
    return key;
  }
  return null;
}
export { facing };
