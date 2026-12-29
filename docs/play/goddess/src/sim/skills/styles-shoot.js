// 流派：孫尚香、米菈、諸葛亮
import { cos, gap, near, random, sin, toward, turn } from '../math.js';
import { after, alive, buff, fire, foesIn, fx, heroesIn, hurt, root, shoot, shove, ticks, unbuff, worth, zone } from '../combat.js';
import { basicWith, foeFor, send, strike, strikeNow } from '../basic.js';
import { dash } from '../motion.js';
import { settle } from '../map.js';
import { buffOf, stats } from '../stats.js';
import { gainGold } from '../rewards.js';
import { bodyOf } from '../styles.js';
import { power } from './power.js';
import { lucky } from './tricksters.js';

const AD = { kind: 'skill', school: 'ad' }, AP = { kind: 'skill', school: 'ap' };
const once = run => (w, s, f) => { if (s.seen.includes(f.id)) return false; s.seen.push(f.id); run(w, f, s); return false; }; // 穿透的：每個人只中一次

// ── 孫尚香 ──
const PLANT = 1.6; // 站住射的箭痛幾倍
const rapid = {
  id: 'rapid', name: '連珠箭', line: '邊跑邊射，腳不用停',
  text: '走路的時候也會自動射箭，不用停下來。站住射的箭多痛六成。', jobText: '每五箭多射出一隻火鳳，打穿一直線。', strolls: true, scale: { ad: .72 }, meter: u => u.job ? [u.swings % 5 / 4, 4, u.swings % 5 === 4] : null,
  build: ['dagger', 'boots', 'longbow', 'windbow', 'thousand', 'bloodspear', 'crossbow', 'siege', 'bloodthorn', 'berserk'], reads: ['haste', 'might', 'crit'], order: 'qwe', steady: .75,
  strike(world, u, target, blow) {
    const still = !u.moving && !u.walked; send(world, u, target, blow, { ...bodyOf(u).shot, k: 'swift' }, f => blow.land(f, still ? PLANT : 1), { big: still }); fire(world, u, 'onShoot', target, blow.crit); if (!u.job || u.swings % 5) return;
    const [dx, dz] = toward(u.x, u.z, target.x, target.z, u.fx, u.fz); fx(world, 'rapid.bird', u.x, u.z, { u: u.id, dx, dz });
    shoot(world, u, { k: 'firebird', x: u.x + dx, z: u.z + dz, vx: dx * 17, vz: dz * 17, r: 1.2, life: 11 / 17, onHit: once((w, f) => blow.graze(f, 1.2)) });
  },
  skills: { q: {
    name: '三連箭', aim: 'dir', range: 4, cd: [6, 5.5, 5, 4.5], mp: [22, 25, 29, 33], hit: .02, end: .05,
    nums: { 每箭: [.6, .75, .9, 1.05] }, unit: { 每箭: '%' }, text: '往滑鼠方向翻身，馬上對最近的敵人連射三箭。每一箭都算普攻。', jobText: '變成四箭。',
    run(world, u, rank, { x, z }) {
      const n = u.job ? 4 : 3, k = power(this, '每箭', rank, u); fx(world, 'shang.q', u.x, u.z, { u: u.id, x1: x, z1: z });
      dash(world, u, x, z, .26, { clip: 'roll', high: 1.1, ease: 'out', end(w, me) {
        for (let i = 0; i < n; i++) after(w, i * .08 + .01, ww => { const f = alive(me) && foeFor(ww, me, stats(me).range + 1.5); if (!f) return; if (Math.abs(f.x - me.x) > .3) me.side = f.x > me.x ? 1 : -1; strike(ww, me, f, k); });
      } });
    },
    // 有怪貼上來就往反方向翻，沒有就往旁邊翻
    bot(world, u) { const f = foesIn(world, u.x, u.z, 7)[0]; if (!f) return null; const close = foesIn(world, u.x, u.z, 3)[0], [dx, dz] = toward((close ?? f).x, (close ?? f).z, u.x, u.z); return close ? { x: u.x + dx * 4, z: u.z + dz * 4 } : { x: u.x - dz * 4, z: u.z + dx * 4 }; },
  } },
};
const BLAST = { r: [2.4, 3], hp: .05, rest: 1 }; // 爆炸多大（轉職前、後）；再加倒下那隻最大生命的幾成；同一隻被引爆之後隔幾秒才能再引爆
const ablaze = (world, u, f) => buff(world, f, { id: 'ablaze', dot: 6 + stats(u).ad * .2, onFall: (w, me) => after(w, .1, ww => blast(ww, u, me)) }, 3, u);
// 招式打到著火的：馬上炸，火傳給旁邊的
function setOff(world, u, f) { if (!buffOf(f, 'ablaze') || (f.boomAt ?? 0) > world.tick) return; f.boomAt = world.tick + ticks(BLAST.rest); unbuff(f, 'ablaze'); blast(world, u, f, true); }
function blast(world, u, f, now = false) {
  const r = BLAST.r[u.job ? 1 : 0], n = power(wildfire, '爆炸', u.job ? 2 : 1, u) + Math.min(260, stats(f).hp * BLAST.hp);
  fx(world, 'wildfire.blast', f.x, f.z, { u: u.id, r });
  for (const o of foesIn(world, f.x, f.z, r)) {
    if (now && o.scorched === world.tick) continue; o.scorched = world.tick; // 一群一起被引爆的時候，每一隻只挨一次
    hurt(world, u, o, n, { kind: 'item', school: 'ad' }); if (now && o !== f) ablaze(world, u, o);
  }
}
const wildfire = {
  id: 'wildfire', name: '火計', line: '先用箭點火，再用招式引爆',
  text: '箭會把敵人點著。招式打到著火的敵人，馬上爆炸，把火傳給旁邊的。著火的敵人倒下也會爆炸。', jobText: '炸得更大、更痛。', nums: { 爆炸: [24, 58] }, plus: { 爆炸: { ad: .54 } },
  build: ['sword', 'boots', 'knives', 'longbow', 'thousand', 'windbow', 'siege', 'berserk', 'bloodthorn', 'paladin'], reads: ['might', 'calm', 'haste'], order: 'weq',
  on: { onBasic: (world, u, f) => ablaze(world, u, f), onSkill: (world, u, f) => setOff(world, u, f) },
};
export const shangxiang = [rapid, wildfire];

// ── 米菈 ──
const SUITS = 3, HAND = 3, BET = .4; // 三種花色；湊幾張開獎；出老千時手上每有一張，下一個大獎多痛幾成
const dealer = {
  id: 'dealer', name: '發牌', line: '打一下發一張，三張就開獎',
  text: '每次普攻發一張牌。湊滿三張就在敵人身上開獎：兩張一樣炸一小片，三張一樣炸一大片，還拿錢。', jobText: '三張都不一樣也有獎。', school: 'ap', scale: { ad: .65, ap: .34 }, meter: u => [u.hand.length / HAND, HAND, u.rigged > 0],
  nums: { 中獎: [40, 90], 大獎: [105, 220] }, plus: { 中獎: { ap: .65 }, 大獎: { ap: 1.55 } }, build: ['bomb', 'boots', 'whip', 'coinPurse', 'siege', 'stormlyre', 'staff', 'sagestaff', 'angelwing'], reads: ['haste', 'magic', 'life'], order: 'qwe',
  strike(world, u, target, blow) {
    const sure = u.rigged > 0, suit = sure ? u.suit : Math.floor(random(world) * SUITS); u.rigged = Math.max(0, u.rigged - 1);
    const deck = u.deck; send(world, u, target, blow, { k: 'suit', speed: 19 }, f => { blow.land(f); if (deck === u.deck) deal(world, u, f, suit); }, { suit }); fire(world, u, 'onShoot', target, blow.crit);
  },
  skills: { q: {
    name: '出老千', aim: 'self', range: 6.6, free: true, cd: [12, 11, 10, 9], mp: [34, 39, 44, 49], hit: 0, end: 0,
    nums: { 攻速: [.5, .65, .8, .95] }, unit: { 攻速: '%' }, text: '手上的牌全部變成同一種，接下來發的三張也一樣，保證開大獎。放的時候手上每有一張牌，大獎多痛四成。四秒內普攻變快。', jobText: '接下來的六張都一樣。',
    run(world, u, rank) { u.suit = u.hand[0] ?? Math.floor(random(world) * SUITS); u.bet = u.hand.length; u.hand = u.hand.map(() => u.suit); u.deck++; u.rigged = u.job ? 6 : 3; fx(world, 'dealer.q', u.x, u.z, { u: u.id, suit: u.suit, n: u.bet }); buff(world, u, { id: 'cheat', mods: { as: power(this, '攻速', rank, u) } }, u.job ? 6 : 4, u); strikeNow(world, u, 1); },
    bot: (world, u) => u.hand.length === HAND - 1 && worth(foesIn(world, u.x, u.z, 7)) >= 2,
  } },
};
function deal(world, u, f, suit) {
  if (u.style !== 'dealer') return; // 牌還在飛的時候換了流派，就不算了
  u.hand = [...u.hand, suit]; if (u.hand.length < HAND) return;
  const kinds = new Set(u.hand).size, g = u.job ? 2 : 1, hand = u.hand; u.hand = []; if (kinds === 3 && !u.job) { fx(world, 'dealer.fold', u.x, u.z, { u: u.id }); return; }
  const big = kinds === 1, r = big ? 3.4 : 2.2, bet = big ? u.bet : 0, n = power(dealer, big ? '大獎' : '中獎', g, u) * (kinds === 3 ? .6 : 1) * (1 + bet * BET); if (big) u.bet = 0; fx(world, 'dealer.win', f.x, f.z, { u: u.id, r, big, bet, suit: hand[0] });
  for (const o of foesIn(world, f.x, f.z, r)) hurt(world, u, o, n, { ...AP, crit: big }); if (big) gainGold(world, u, u.job ? 18 : 12);
}
const CHAIN = { r: 4, wait: .13, more: 1.15 }; // 一張炸開，多近的牌跟著炸、隔幾秒、每傳一次痛幾倍
function flip(world, u, card, damage, k) {
  if (card.used) return; card.used = true; card.until = world.tick; fx(world, 'mira.w2', card.x, card.z, { u: u.id, r: 2.2, i: card.i });
  for (const f of foesIn(world, card.x, card.z, 2.2)) { const before = f.hp; lucky(world, u, f, damage * k); root(world, f, .6, u); if (before > 0 && !alive(f) && u.job) gainGold(world, u, 4); }
  for (const o of world.zones) if (o.k === 'trapcard' && o.src === u.id && !o.used && gap(o, card) < CHAIN.r) after(world, CHAIN.wait, w => flip(w, u, o, damage, Math.min(2.2, k * CHAIN.more)));
}
const snare = {
  id: 'snare', name: '設局', line: '滿地都是牌，踩一張炸一串',
  text: '蓋牌多蓋兩張。一張炸開，附近的牌也跟著炸，越後面越痛。', jobText: '被牌炸倒的敵人多給錢。',
  skills: { w: {
    name: '連環牌', aim: 'point', range: 9, r: 3, cd: [10, 9.4, 8.7, 8], mp: [42, 48, 55, 61], hit: .16, end: .32,
    nums: { 每張: [34, 49, 63, 78] }, plus: { 每張: { ap: .8 } }, text: '在地上蓋五張牌，敵人踩到就爆炸，並且被定住一下。一張炸開，附近的牌也跟著炸，每傳一張多痛一成五。', jobText: '蓋七張。',
    run(world, u, rank, { x, z }) {
      const n = u.job ? 7 : 5, damage = power(this, '每張', rank, u); fx(world, 'mira.w', x, z, { u: u.id });
      for (let i = 0; i < n; i++) {
        const a = i * 6.2832 / (n - 1) - 1.57, far = i === n - 1 ? 0 : 2.5, [cx, cz] = settle(x + cos(a) * far, z + sin(a) * far, .3);
        zone(world, u, { k: 'trapcard', x: cx, z: cz, r: 1.25, life: 26, every: .1, first: .5, i, onTick(w, me) { if (!me.used && foesIn(w, cx, cz, 1.1).length) flip(w, u, me, damage, 1); } });
      }
    },
  } },
};
export const mira = [dealer, snare];

// ── 諸葛亮 ──
const LOAD = { cast: 4, most: 12, gap: .06, more: .08 }; // 放一招裝幾輪、最多幾輪、一口氣射光的時候隔幾秒一輪、每多存一輪每一箭多痛幾成
const repeater = {
  id: 'repeater', name: '諸葛弩', line: '放招裝箭，一次射三支',
  text: '每用一次招式，弩就裝進四輪箭。裝了箭，普攻一次射三支，分別射向三個敵人。只剩一個敵人就全射牠。', jobText: '箭會穿過去。', school: 'ap', scale: { ad: .6, ap: .46 }, meter: u => [u.bolts / LOAD.most, 3, u.bolts > 0],
  build: ['whip', 'boots', 'bomb', 'stormlyre', 'siege', 'staff', 'sagestaff', 'angelwing'], reads: ['haste', 'magic', 'calm'], order: 'qwe',
  on: { onCast(world, u, key) { if (key !== 'q') u.bolts = Math.min(LOAD.most, u.bolts + LOAD.cast); } },
  strike(world, u, target, blow) {
    fire(world, u, 'onShoot', target, blow.crit); if (!u.bolts) { send(world, u, target, blow, bodyOf(u).shot); return; }
    u.bolts--; fx(world, 'repeater.shoot', u.x, u.z, { u: u.id });
    const others = foesIn(world, u.x, u.z, stats(u).range + 1.2).filter(f => f !== target).sort((a, b) => gap(a, target) - gap(b, target) || a.id - b.id), shots = [target, others[0] ?? target, others[1] ?? target];
    shots.forEach((f, i) => after(world, i * .05 + .01, w => { if (!alive(f)) return; if (u.job) { pierce(w, u, f, blow, i); return; } send(w, u, f, blow, { k: 'jade', speed: 25 }, o => i ? blow.graze(o, .7) : blow.land(o)); }));
  },
  skills: { q: {
    name: '連弩齊發', aim: 'self', range: 6.4, free: true, cd: [11, 10, 9, 8], mp: [34, 39, 44, 49], hit: 0, end: 0,
    nums: { 每輪: [.6, .76, .92, 1.08] }, unit: { 每輪: '%' }, text: '把弩裡的箭一口氣全射出去。存越多輪，射得越多，每一箭也越痛。先放別招把箭裝滿再放。', jobText: '最後補一支特大的箭，存越多輪越痛。',
    run(world, u, rank) {
      const n = u.bolts, k = power(this, '每輪', rank, u) * (1 + n * LOAD.more); fx(world, 'repeater.q', u.x, u.z, { u: u.id, n });
      const side = f => ((f.x - u.x) * u.fz - (f.z - u.z) * u.fx) / Math.max(.1, gap(f, u)), mark = (w, p) => { const all = alive(u) ? foesIn(w, u.x, u.z, stats(u).range + 1.2).sort((a, b) => side(a) - side(b) || a.id - b.id) : []; return all[Math.floor(p * all.length)]; }; // 從一側掃到另一側，一群都射到
      for (let i = 0; i < n; i++) after(world, i * LOAD.gap + .01, w => { const f = mark(w, i / n); if (f) strike(w, u, f, k); });
      after(world, n * LOAD.gap + .05, w => { const f = u.job && n && mark(w, .5); if (f) lance(w, u, f, basicWith(repeater, stats(u)) * k * n * .3); });
    },
    bot: (world, u) => u.bolts > LOAD.cast * 1.6 && worth(foesIn(world, u.x, u.z, 7)) >= 2,
  } },
};
// 射光之後補的那一支：很大一支，直直穿過去
const BIG = 17; // 最後那支大箭飛多快：慢一點才看得到
function lance(world, u, f, n) { const [dx, dz] = toward(u.x, u.z, f.x, f.z, u.fx, u.fz); fx(world, 'repeater.lance', u.x, u.z, { u: u.id, dx, dz }); shoot(world, u, { k: 'jade', big: true, x: u.x + dx * .9, z: u.z + dz * .9, vx: dx * BIG, vz: dz * BIG, r: 1.2, life: 12 / BIG, onHit: once((w, o) => { hurt(w, u, o, n, { ...AP, crit: true }); shove(w, o, dx, dz, 1.2, .16); }) }); }
// 轉職後的箭：直直穿過去，第一個中的當主要目標
function pierce(world, u, f, blow, i) { const [dx, dz] = toward(u.x, u.z, f.x, f.z, u.fx, u.fz); shoot(world, u, { k: 'jade', x: u.x + dx * .7, z: u.z + dz * .7, vx: dx * 25, vz: dz * 25, r: .5, life: 9 / 25, basic: true, onHit: once((w, o, s) => { if (s.seen.length === 1 && !i) blow.land(o); else blow.graze(o, .7); }) }); }
const eightgates = {
  id: 'eightgates', name: '八陣圖', line: '站在陣裡，風刃往八方飛',
  text: '站在自己的八卦陣裡，風刃會一直往八個方向飛出去，其他招式的冷卻也快一半。', jobText: '站進來的隊友，冷卻也快一半。', nums: { 每道風刃: [34, 70] }, plus: { 每道風刃: { ap: .49 } }, order: 'wqe',
  on: { onTick(world, u) {
    const camp = world.zones.find(o => o.k === 'bagua' && o.src === u.id && !o.dead && near(u, o.x, o.z, o.r + .3)); if (!camp) return;
    if (world.tick % 2) for (const h of u.job ? heroesIn(world, camp.x, camp.z, camp.r) : [u]) for (const k of ['q', 'w', 'e', 'r']) if (h !== u || k !== 'w') h.cd[k] -= 1;
    if ((world.tick - camp.born) % 27 !== 12) return; const n = power(eightgates, '每道風刃', u.job ? 2 : 1, u), spin = (world.tick - camp.born) * .013; fx(world, 'eightgates.burst', u.x, u.z, { u: u.id, spin });
    for (let i = 0; i < 8; i++) { const [dx, dz] = turn(1, 0, i * .7854 + spin); shoot(world, u, { k: 'blade', x: u.x + dx * .6, z: u.z + dz * .6, vx: dx * 14, vz: dz * 14, r: .75, life: 8 / 14, onHit: once((w, f) => hurt(w, u, f, n, AP)) }); }
  } },
};
export const zhuge = [repeater, eightgates];
