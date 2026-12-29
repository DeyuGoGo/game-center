// 流派：趙雲、織田信長、服部半藏
import { cos, gap, len, sin, toSegment, toward } from '../math.js';
import { after, alive, alliesIn, buff, crowded, emit, foesIn, foesOnLine, fx, heal, hurt, shield, shove, slow, ticks, unbuff, worth, zone } from '../combat.js';
import { strikeNow } from '../basic.js';
import { dash } from '../motion.js';
import { settle } from '../map.js';
import { buffOf, stats } from '../stats.js';
import { summon } from '../pets.js';
import { power } from './power.js';
import { flag } from './lancers.js';
import { hanzo as ninja, shuriken } from './hunters.js';

const AD = { kind: 'skill', school: 'ad' };
const swung = (world, u, target, crit) => emit(world, { t: 'swing', u: u.id, b: target.id, crit });

// ── 趙雲 ──
const FLOCK = 10, SIP = [0, .1], birds = (world, u) => buff(world, u, { id: 'birds', max: FLOCK, mods: { as: .05 } }, 3, u);
const phoenix = {
  id: 'phoenix', name: '百鳥朝鳳', line: '越刺越快，刺滿了穿成一串',
  text: '每刺中一下，攻速就變快。三秒沒刺到人就歸零。疊滿之後，每一槍都刺穿一直線。', jobText: '刺中會補血。', nums: { 吸血: SIP }, unit: { 吸血: '%' },
  scale: { ad: 1.35 }, meter: u => { const n = buffOf(u, 'birds')?.stacks ?? 0; return [n / FLOCK, FLOCK, n === FLOCK]; }, mods: g => ({ steal: SIP[g] }), build: ['bloodspear', 'boots', 'knives', 'windbow', 'thousand', 'bloodthorn', 'crossbow', 'berserk', 'paladin', 'siege'], reads: ['haste', 'might', 'crit'], order: 'qew',
  strike(world, u, target, blow) {
    const n = buffOf(u, 'birds')?.stacks ?? 0, [dx, dz] = toward(u.x, u.z, target.x, target.z, u.fx, u.fz); swung(world, u, target, blow.crit); birds(world, u); u.cd.q -= 10;
    if (n < FLOCK) { fx(world, 'phoenix.peck', u.x, u.z, { u: u.id, dx, dz, n }); blow.land(target); return; }
    fx(world, 'phoenix.fly', u.x, u.z, { u: u.id, dx, dz, r: 5 }); blow.spread(foesOnLine(world, u.x, u.z, dx, dz, 5, .85), target, .8);
  },
  skills: { q: {
    name: '鳳點頭', aim: 'dir', half: 1, range: 4.6, cd: [6, 5.5, 5, 4.5], mp: [18, 20, 23, 26], hit: .02, end: .05,
    nums: { 傷害: [24, 44, 64, 84] }, plus: { 傷害: { ad: .6 } }, text: '往前跨一步刺穿一直線，攻速直接多疊三層。每普攻一下，這招就早一點好。', jobText: '跨步的時候打不到你。',
    run(world, u, rank, { dx, dz }) {
      const damage = power(this, '傷害', rank, u); fx(world, 'phoenix.q', u.x, u.z, { u: u.id, dx, dz, r: 4.6 });
      for (const f of foesOnLine(world, u.x, u.z, dx, dz, 4.6, 1)) hurt(world, u, f, damage, AD);
      dash(world, u, u.x + dx * 2.3, u.z + dz * 2.3, .13, { clip: 'pounce', safe: u.job, end(w, me) { for (let i = 0; i < 3; i++) birds(w, me); strikeNow(w, me); } });
    },
    bot: (world, u) => crowded(world, u, 4.6, 1.4),
  } },
};
const longslope = {
  id: 'longslope', name: '長坂坡', line: '單人衝進衝出，撞誰傷誰',
  text: '單騎救主變成往任何方向衝。撞到的敵人受傷，碰到的隊友和自己得到護盾。四秒內還能再衝一次。', jobText: '可以連衝三次。',
  skills: { w: {
    name: '單騎闖陣', aim: 'point', range: 7.2, r: 1.5, again: u => u.job ? 2 : 1, cd: [13, 12, 11, 10], mp: [42, 48, 54, 60], hit: .02, end: .04,
    nums: { 傷害: [42, 74, 106, 138], 護盾: [45, 75, 105, 135] }, plus: { 傷害: { ad: 1.05 }, 護盾: { ad: .7 } }, text: '往指定的地方衝過去，衝的時候打不到你。撞到的敵人受傷，碰到的隊友和自己得到護盾。四秒內還能再衝一次。', jobText: '可以連衝三次。',
    run(world, u, rank, { x, z, dx, dz }) {
      const damage = power(this, '傷害', rank, u), amount = power(this, '護盾', rank, u), seen = new Set(), l = len(x - u.x, z - u.z);
      fx(world, 'longslope.w', u.x, u.z, { u: u.id, x1: x, z1: z }); shield(world, u, u, amount, 4);
      dash(world, u, x, z, .1 + l * .022, { safe: true, pass: true, clip: 'ride', step(w, me) {
        for (const f of foesIn(w, me.x, me.z, 1.5)) { if (seen.has(f.id)) continue; seen.add(f.id); fx(w, 'longslope.hit', f.x, f.z, { u: me.id, dx, dz }); hurt(w, me, f, damage, AD); const side = (f.x - me.x) * dz - (f.z - me.z) * dx > 0 ? 1 : -1; shove(w, f, dz * side, -dx * side, 1, .16); }
        for (const h of alliesIn(w, me.x, me.z, 1.6)) if (h !== me && h.kind === 'hero' && !seen.has(h.id)) { seen.add(h.id); shield(w, me, h, amount, 4); fx(w, 'zhao.w3', h.x, h.z, { u: h.id }); }
      } });
    },
    bot(world, u) { const at = crowded(world, u, 6, 2.6); if (!at || at.score < 2.5) return null; const [dx, dz] = toward(u.x, u.z, at.x, at.z, u.fx, u.fz); return { x: at.x + dx * 1.6, z: at.z + dz * 1.6 }; }, // 衝過人堆，停在另一邊
  } },
};
export const zhaoyun = [phoenix, longslope];

// ── 織田信長 ──
const SALVO = 1.9; // 整隊齊射痛幾倍
export const SPOT = .7, planted = u => !!u.nest && gap(u, u.nest) < SPOT; // 離上一槍的位置多近還算站在原地
const muskets = {
  id: 'muskets', name: '鐵砲隊', line: '站定連開三槍，整隊一起轟',
  text: '普攻改用鐵砲，打得很遠，子彈打穿一直線。站在原地連開三槍，第三槍身後的鐵砲隊一起開火，把人轟退。走開就重數。', jobText: '齊射打得更寬。',
  range: 6.2, wind: .17, scale: { ad: .92 }, meter: u => { const n = planted(u) ? u.swings % 3 : 0; return [n / 2, 2, n === 2 || planted(u) && !!buffOf(u, 'rapidfire')]; }, salvo: true, passive: '改成站在原地連開三槍才齊射，威力大很多。', // 點兵的齊射改由這裡算
  build: ['sword', 'boots', 'longbow', 'windbow', 'thousand', 'crossbow', 'bloodspear', 'siege', 'berserk', 'paladin'], reads: ['haste', 'might', 'crit'], order: 'qew', steady: .6,
  strike(world, u, target, blow) {
    const still = planted(u); if (!still) u.swings = 1; u.nest = { x: u.x, z: u.z };
    const rapid = still && !!buffOf(u, 'rapidfire'), third = u.swings % 3 === 0, all = rapid || third, [dx, dz] = toward(u.x, u.z, target.x, target.z, u.fx, u.fz), half = all ? u.job ? 1.35 : 1 : .5;
    swung(world, u, target, blow.crit); fx(world, 'muskets.fire', u.x, u.z, { u: u.id, dx, dz, r: 7.8, half, all });
    const hits = foesOnLine(world, u.x, u.z, dx, dz, 7.8, half); blow.spread(hits, target, .7, all ? SALVO : 1); if (third) for (const f of hits) shove(world, f, dx, dz, 1.1, .16);
  },
  skills: { q: {
    name: '輪番射', aim: 'self', range: 6.2, free: true, cd: [13, 12, 11, 10], mp: [36, 41, 47, 52], hit: 0, end: 0,
    nums: { 攻速: [.3, .42, .54, .66] }, unit: { 攻速: '%' }, text: '五秒內開槍變快。站在原地的話，每一槍都是整隊一起開火。', jobText: '變成七秒。',
    run(world, u, rank) { fx(world, 'muskets.q', u.x, u.z, { u: u.id }); buff(world, u, { id: 'rapidfire', mods: { as: power(this, '攻速', rank, u) } }, u.job ? 7 : 5, u); strikeNow(world, u, 1.4); },
    bot: (world, u) => worth(foesIn(world, u.x, u.z, 6.5)) > 2,
  } },
};
const WALL = .95; // 火牆半寬
function firewall(world, u, a, b, damage) {
  const life = (Math.min(a.until, b.until) - world.tick) / 30; if (life < .5) return;
  zone(world, u, { k: 'firewall', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, r: gap(a, b) / 2, life, every: .4, first: .1, x0: a.x, z0: a.z, x1: b.x, z1: b.z, onTick(w) {
    for (const f of w.foes) if (alive(f) && toSegment(f.x, f.z, a.x, a.z, b.x, b.z) < WALL + f.r) { hurt(w, u, f, damage, AD); slow(w, f, .3, .6, 'firewall'); }
  } });
}
const warcamp = {
  id: 'warcamp', name: '火燒連營', line: '插兩支旗，中間燒成火牆',
  text: '立旗可以連插兩支。兩支旗之間燒起火牆，敵人穿過去會一直燒。', jobText: '旗子旁邊的隊友更耐打。',
  skills: { w: {
    name: '連營', aim: 'point', range: 7, r: 4.6, again: () => 1, cd: [16, 15, 14, 13], mp: [48, 55, 62, 70], hit: .1, end: .2,
    nums: { 攻速: [.2, .24, .28, .32], 火牆: [24, 42, 60, 78] }, plus: { 火牆: { ad: .6 } }, unit: { 攻速: '%' }, text: '插一支軍旗，四秒內可以再插一支。兩支旗之間燒起火牆。旗子旁邊的隊友打得又快又痛，敵人走得很慢。', jobText: '旗子會自己放鐵砲，旁邊的隊友受的傷也少一成五。',
    run(world, u, rank, { x, z }) {
      const old = world.zones.filter(o => o.k === 'banner' && o.src === u.id && !o.dead && o.until > world.tick + 15).at(-1), one = flag(world, u, x, z, power(this, '攻速', rank, u), u.job ? { dr: .15 } : {});
      if (old && gap(old, one) > 1.5) firewall(world, u, old, one, power(this, '火牆', rank, u));
    },
    // 第一支插在人最多的地方，第二支插在旁邊，讓火牆橫在路中間
    bot(world, u) {
      const old = u.again && world.zones.filter(o => o.k === 'banner' && o.src === u.id).at(-1); if (!old) { const at = crowded(world, u, 6.5, 3); return at?.score > 2.5 ? at : null; }
      const [dx, dz] = toward(old.x, old.z, 0, 0), side = u.seat % 2 ? 4.4 : -4.4; return { x: old.x - dz * side, z: old.z + dx * side };
    },
  } },
};
export const nobunaga = [muskets, warcamp];

// ── 服部半藏 ──
const unseen = (world, u, f) => f.kind === 'foe' && f.prey !== u.id; // 牠沒在追我
const backstab = {
  id: 'backstab', name: '背刺', line: '敵人沒在看你，就砍更痛',
  text: '敵人沒在追你的時候，你的普攻一定爆擊，還會補血。', jobText: '打倒人之後隱身一下。', nums: { 補血: [.016, .024] }, unit: { 補血: '%' }, sure: unseen,
  build: ['dagger', 'boots', 'bloodspear', 'thousand', 'windbow', 'bloodthorn', 'berserk', 'paladin', 'siege'], reads: ['might', 'haste', 'life'], order: 'qew',
  strike(world, u, target, blow) {
    const behind = unseen(world, u, target), mark = buffOf(u, 'behind'), [dx, dz] = toward(u.x, u.z, target.x, target.z, u.fx, u.fz); if (mark) unbuff(u, 'behind'); swung(world, u, target, blow.crit);
    if (behind) fx(world, 'backstab.cut', target.x, target.z, { u: u.id, dx, dz, big: !!mark });
    blow.land(target, 1 + (mark?.n ?? 0) / blow.base); if (behind) heal(world, u, u, stats(u).hp * power(backstab, '補血', u.job ? 2 : 1, u), { quiet: true });
  },
  on: { onKill(world, u) { if (world.tick < u.huntUntil) { u.cd.q = Math.min(u.cd.q, world.tick + 6); u.huntUntil = 0; } if (u.job) buff(world, u, { id: 'vanish', stealth: true, mods: { ms: .2 } }, 1, u); } },
  skills: { q: {
    name: '繞背', aim: 'point', range: 7, r: 1.2, cd: [9, 8.2, 7.4, 6.6], mp: [26, 30, 34, 38], hit: .02, end: .04,
    nums: { 多痛: [36, 66, 96, 126] }, plus: { 多痛: { ad: .6 } }, text: '閃到敵人背後砍一刀，敵人一時找不到你。三秒內打倒人，馬上可以再用一次。', jobText: '躲得更久。',
    run(world, u, rank, { x, z }) {
      const f = foesIn(world, x, z, 2.8).sort((a, b) => gap(a, { x, z }) - gap(b, { x, z }) || a.id - b.id)[0], ox = u.x, oz = u.z;
      [u.x, u.z] = f ? settle(f.x - f.fx * (f.r + .75), f.z - f.fz * (f.r + .75), u.r) : settle(x, z, u.r); u.px = u.x; u.pz = u.z; u.warp = world.tick; u.held = f?.id; u.huntUntil = world.tick + ticks(3);
      fx(world, 'backstab.q', ox, oz, { u: u.id, x1: u.x, z1: u.z }); buff(world, u, { id: 'vanish', stealth: true }, u.job ? 1.6 : 1.1, u); buff(world, u, { id: 'behind', n: power(this, '多痛', rank, u) }, 4, u);
      for (const o of world.foes) if (o.prey === u.id) o.prey = null;
      strikeNow(world, u, 1);
    },
    bot: (world, u) => foesIn(world, u.x, u.z, 6.5).sort((a, b) => (b.elite || b.boss ? 1 : 0) - (a.elite || a.boss ? 1 : 0) || a.hp - b.hp || a.id - b.id)[0],
  } },
};
const SHADES = { most: 4, life: [6, 8], share: [.3, .42] }; // 圖示下面分幾格（E 一次叫好幾個，可以超過）；轉職前、後：待幾秒、攻擊有本人的幾成
const own = (world, u) => world.pets.filter(p => !p.gone && p.owner === u.id);
const doubles = {
  id: 'doubles', name: '影分身', line: '放一招多一個，大家一起丟',
  text: '每用一次招式就多一個分身。你丟大手裏劍，分身也往同一個地方丟。', jobText: '分身待得更久，打得更痛。', nums: { 分身攻擊: SHADES.share }, unit: { 分身攻擊: '%' }, order: 'qew', meter: (u, world) => { const n = own(world, u).length; return [n / SHADES.most, SHADES.most, n >= SHADES.most]; },
  on: { onCast(world, u, key, at) {
    const g = u.job ? 1 : 0, mine = own(world, u);
    if (key === 'q') for (const [i, p] of mine.entries()) after(world, .02 + i * .06, () => { if (p.gone || !alive(u)) return; const [dx, dz] = toward(p.x, p.z, at.x, at.z, at.dx, at.dz); fx(world, 'doubles.throw', p.x, p.z, { u: u.id, dx, dz }); shuriken(world, u, p, dx, dz, power(ninja.q, '每趟', u.ranks.q, u) * .5, 'shadestar'); });
    if (mine.length >= SHADES.most) mine[0].until = world.tick; const a = u.swings * 1.7 + mine.length * 2.4, s = stats(u);
    summon(world, u, { type: 'clone', slot: mine.length, look: u.type, x: u.x + cos(a) * 1.5, z: u.z + sin(a) * 1.5, life: SHADES.life[g], base: { hp: s.hp * .3, ad: s.ad * SHADES.share[g], as: s.as, ms: 6, range: 2.1, armor: 10 } });
  } },
};
export const hanzo = [backstab, doubles];
