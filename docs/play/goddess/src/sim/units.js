// 造出場上的東西：英雄、怪物、夜燈、女神。欄位在這裡一次寫齊，別的檔案才不用到處檢查有沒有。
import { ALTAR, GATES, LAMPS, LANES, START } from './map.js';
import { FOES } from './foe-types.js';
import { stats } from './stats.js';
import { unread } from './books.js';
import { fresh } from './styles.js';

const SLOTS = 6;
const tally = () => ({ dealt: 0, taken: 0, healed: 0, guard: 0, kills: 0, gold: 0, spent: 0, gifts: 0, books: 0, falls: 0, relit: 0, selfCare: 0, drank: 0 }); // drank：吸血吸回來多少

function body(world, more) {
  const u = { id: world.nextId++, team: 0, x: 0, z: 0, fx: 1, fz: 0, side: 1, r: .5, hp: 1, mp: 0, buffs: [], stale: true, act: null, dash: null, push: null, order: null, ready: 0, hitAt: -999, hitBy: -1, gone: false, moving: false, items: null, ...more };
  u.px = u.x; u.pz = u.z;
  world.byId[u.id] = u;
  return u;
}

export function makeHero(world, seat, { hero, name, bot = false, style = null }) {
  const [x, z] = START[seat % START.length];
  const u = body(world, {
    kind: 'hero', type: hero, seat, name, bot, x, z, side: x > 0 ? 1 : -1, r: .48, level: 1, points: 1, xp: 0, gold: 600, change: 0, potions: 1, job: false,
    ranks: { q: 0, w: 0, e: 0, r: 0 }, cd: { q: 0, w: 0, e: 0, r: 0 }, cdFull: { q: 1, w: 1, e: 1, r: 1 }, items: Array(SLOTS).fill(null), books: unread(), tally: tally(), next: null, again: null, recall: null, call: null, revive: 0, swings: 0, stillAt: 0, warp: -99, style, ...fresh(),
  });
  const s = stats(u); u.hp = s.hp; u.mp = s.mp;
  world.heroes.push(u);
  return u;
}

// 出兵。power：這一波的血量、攻擊倍率。at 是路線上的第幾點，gate 就是 0。
const HUSHED = .5; // 頭目打人很痛，但吵女神只算一半：到了床邊還有時間救，不會一口氣掉光
export function makeFoe(world, type, season, { power = { hp: 1, ad: 1 }, x, z, at = 0, wide = 0, loot = 1 } = {}) {
  const d = FOES[type], [gx, gz] = GATES[season], lane = LANES[season];
  const f = body(world, {
    kind: 'foe', type, team: 1, season, x: x ?? gx, z: z ?? gz, r: d.r, elite: d.tier === 3, boss: d.tier === 4, tier: d.tier, at, wide, prey: null, close: 0, since: 0, metUntil: 0, alarm: undefined, cds: {}, xp: d.xp * loot, gold: d.gold * loot, bored: 0, born: world.tick, loud: (power.loud ?? 1) * (d.tier === 4 ? HUSHED : 1),
    base: { hp: d.hp * power.hp, ad: d.ad * power.ad, armor: d.armor, mr: d.mr, as: d.as, range: d.range, ms: d.ms, hpr: 0 },
  });
  const [nx, nz] = lane[Math.min(at + 1, lane.length - 1)];
  f.side = nx > f.x ? 1 : -1;
  f.hp = stats(f).hp; f.ready = world.tick + 12;
  world.foes.push(f);
  return f;
}

export function makeLamps(world) {
  world.lamps = LAMPS.map(({ at: [x, z], season, ring }) => {
    const hp = ring === 'outer' ? 900 : 760, lamp = body(world, { kind: 'lamp', type: 'lamp', x, z, r: .7, season, ring, fixed: true, relight: 0, base: { hp, ad: 26, armor: 20, mr: 20, as: .9, range: 7.6, ms: 0 } });
    lamp.hp = hp;
    return lamp;
  });
}

const GODDESS_HP = 3600;
export function makeGoddess(world) {
  const g = body(world, { kind: 'goddess', type: 'goddess', r: ALTAR, fixed: true, tossed: 0, gifts: { mask: 0, quilt: 0, pillow: 0, plug: 0 }, base: { hp: GODDESS_HP, ad: 0, armor: 20, mr: 20, as: 1, range: 0, ms: 0, hpr: 0 } });
  g.hp = GODDESS_HP;
  world.goddess = g;
}
