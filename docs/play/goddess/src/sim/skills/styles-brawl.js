// 流派：呂布、刀霸翎、西瓜、柯基犬
import { DT, gap, toward } from '../math.js';
import { after, alive, alliesIn, buff, emit, foesIn, foesInCone, fx, gauge, heal, hurt, pool, pullTo, shove, shoveFrom, stun, ticks, unbuff, worth } from '../combat.js';
import { strikeNow } from '../basic.js';
import { dash } from '../motion.js';
import { buffOf, stats } from '../stats.js';
import { power } from './power.js';
import { roar, sweep, taunt } from './bruisers.js';
import { scoop } from './paws.js';

const AD = { kind: 'skill', school: 'ad' };
const swung = (world, u, target, crit) => emit(world, { t: 'swing', u: u.id, b: target.id, crit });

// ── 呂布 ──
const THIRST = [.11, .15], SPILL = .16; // 吸血；補滿之後最多存成多厚的護盾（最大生命的幾成）
const blood = {
  id: 'blood', name: '嗜血', line: '一刀砍一片，砍人補血',
  text: '普攻橫掃前方一整片，打到人就吸血。血越少，砍得越快。', jobText: '吸更多血。補滿了還多的，變成護盾。', nums: { 吸血: THIRST }, unit: { 吸血: '%' },
  mods: g => ({ steal: THIRST[g] }), build: ['bloodspear', 'boots', 'axe', 'berserk', 'bloodthorn', 'thousand', 'windbow', 'paladin', 'siege'], reads: ['haste', 'might', 'life'], order: 'qew',
  strike(world, u, target, blow) {
    const ring = buffOf(u, 'bloodring'), hits = ring ? foesIn(world, u.x, u.z, 3.5) : foesInCone(world, u.x, u.z, u.fx, u.fz, 2.9, .1);
    swung(world, u, target, blow.crit);
    if (!ring) { blow.spread(hits, target, .6); return; }
    unbuff(u, 'bloodring'); fx(world, 'blood.ring', u.x, u.z, { u: u.id, r: 3.5, from: hits.slice(0, 8).map(f => [f.x, f.z]) });
    blow.spread(hits, target, .8, 1 + ring.n / blow.base, { thirst: 2 });
    if (u.job && hits.some(f => !alive(f))) u.cd.q = Math.min(u.cd.q, world.tick + 6);
  },
  on: {
    onTick(world, u) { if (world.tick % 10 === 0) gauge(world, u, 'bloodlust', Math.floor((1 - u.hp / stats(u).hp) * 10), { as: .04 }); },
    onSpill(world, u, h, n) { if (u.job) pool(world, u, h, n, stats(u).hp * SPILL); },
  },
  skills: { q: {
    name: '血戟', aim: 'self', range: 3.5, free: true, blood: .08, cd: [2.4, 2.1, 1.8, 1.5], mp: [0, 0, 0, 0], hit: 0, end: 0,
    nums: { 多痛: [14, 26, 38, 50] }, plus: { 多痛: { ad: .3 } }, text: '不花魔力，花一點血，馬上往四周砍一整圈。旁邊的敵人越多，吸回來的血越多。', jobText: '砍倒了人，馬上可以再砍一圈。',
    run(world, u, rank) { buff(world, u, { id: 'bloodring', n: power(this, '多痛', rank, u) }, 4, u); fx(world, 'blood.q', u.x, u.z, { u: u.id }); strikeNow(world, u, 1.4); },
    bot: (world, u) => worth(foesIn(world, u.x, u.z, 3.5)) >= 3 && u.hp > stats(u).hp * .35,
  } },
};
const onslaught = {
  id: 'onslaught', name: '一騎當千', line: '邊跑邊掃，殺越多掃越快',
  text: '橫掃可以邊跑邊放，還會跑快一點。每打倒一個敵人，橫掃的冷卻少一秒。無雙疊到十層，橫掃變成掃一整圈。', jobText: '赤兔衝陣的冷卻也跟著少。',
  on: { onKill(world, u) { u.cd.q -= 30; if (u.job) u.cd.w -= 30; } },
  skills: { q: {
    name: '橫掃千軍', aim: 'dir', cone: 1.82, range: 3.5, mobile: true, cd: [6, 5.5, 5, 4.5], mp: [22, 25, 28, 32], hit: .14, end: .3,
    nums: { 傷害: [50, 90, 125, 165] }, plus: { 傷害: { ad: 1.7 } }, text: '邊跑邊往前掃一大圈，跑快一下。戟尖掃到的多痛四成。無雙疊到十層時掃一整圈。', jobText: '收招時反手再掃一次。',
    run(world, u, rank) {
      const all = (buffOf(u, 'musou')?.stacks ?? 0) >= 10, reach = (u.job ? 4.1 : 3.5) + (all ? .5 : 0), damage = power(this, '傷害', rank, u);
      buff(world, u, { id: 'rush', mods: { ms: .25 } }, 1.6, u);
      for (const [i, k] of (u.job ? [1, .6] : [1]).entries()) after(world, i * .24 + .01, () => { if (!alive(u)) return; fx(world, all ? 'onslaught.ring' : i ? 'lubu.q2' : 'lubu.q', u.x, u.z, { u: u.id, dx: u.fx, dz: u.fz, r: reach }); sweep(world, u, reach, damage * k, all ? -1 : -.25); });
    },
  } },
};
export const lubu = [blood, onslaught];

// ── 刀霸翎 ──
const POUNCE = { far: 3, more: .6 }; // 第三下撲過去：每多撲一步多痛幾成，最多算到幾步
const lionclaw = {
  id: 'lionclaw', name: '獅爪', line: '每三下撲一次，越遠越痛',
  text: '普攻三下一輪。第三下整隻撲過去，抓暈一片，還會補血，撲得越遠越痛。生命越高，每一下越痛。', jobText: '撲到越多人，補越多血。', nums: { 補血: [.03, .045] }, unit: { 補血: '%' },
  range: 2.3, scale: { ad: 1.08, hp: .04 }, stretch: u => u.claw === 2 ? 2.8 : 0, meter: u => [u.claw / 2, 2, u.claw === 2],
  build: ['boots', 'axe', 'mail', 'berserk', 'bloodthorn', 'thornmail', 'paladin', 'windbow', 'thousand', 'tower'], reads: ['life', 'haste', 'might'], order: 'qew',
  strike(world, u, target, blow) {
    const i = u.claw, [dx, dz, l] = toward(u.x, u.z, target.x, target.z, u.fx, u.fz); u.claw = (i + 1) % 3; swung(world, u, target, blow.crit);
    if (i < 2) { fx(world, 'lionclaw.hit', u.x, u.z, { u: u.id, dx, dz, i }); blow.spread(foesInCone(world, u.x, u.z, dx, dz, 2.7, .3), target, .5); return; }
    const go = Math.max(0, l - target.r - .6); fx(world, 'lionclaw.leap', u.x, u.z, { u: u.id, dx, dz });
    dash(world, u, u.x + dx * go, u.z + dz * go, .1 + go * .035, { clip: 'pounce', high: .35 + go * .16, end(w, me) {
      const x = me.x + dx * .9, z = me.z + dz * .9, hits = foesIn(w, x, z, 2.4), s = stats(me); if (!hits.length) return;
      fx(w, 'lionclaw.land', x, z, { u: me.id, dx, dz, r: 2.4, far: Math.min(1, go / POUNCE.far) }); blow.spread(hits, target, .8, 1.3 + Math.min(POUNCE.far, go) * POUNCE.more); for (const f of hits) stun(w, f, .5, me);
      heal(w, me, me, s.hp * power(lionclaw, '補血', me.job ? 2 : 1, me) * (me.job ? 1 + Math.min(1, (hits.length - 1) * .15) : 1), { quiet: true });
    } });
  },
  skills: { q: {
    name: '撲擊', aim: 'point', range: 6.4, r: 2.5, cd: [8, 7.4, 6.8, 6.2], mp: [28, 32, 36, 41], hit: .05, end: .08,
    nums: { 傷害: [30, 60, 90, 120] }, plus: { 傷害: { ad: .6, hp: .045 } }, text: '跳到指定的地方抓一圈。下一下普攻直接就是第三下。', jobText: '落地時附近的敵人都改打你。',
    run(world, u, rank, { x, z }) {
      const damage = power(this, '傷害', rank, u); fx(world, 'lionclaw.q', u.x, u.z, { u: u.id, x1: x, z1: z });
      dash(world, u, x, z, .3, { clip: 'pounce', high: 1.7, end(w, me) {
        fx(w, 'lionclaw.land', me.x, me.z, { u: me.id, dx: me.fx, dz: me.fz, r: 2.5, big: 1 });
        for (const f of foesIn(w, me.x, me.z, 2.5)) { hurt(w, me, f, damage, AD); if (me.job) taunt(w, me, f, 1.8); }
        me.claw = 2; strikeNow(w, me, 2.4);
      } });
    },
  } },
};
const GRUDGE = { keep: .5, most: .4 }; // 挨的打存起來幾成；最多存到最大生命的幾成
const unmoved = {
  id: 'unmoved', name: '不動王', line: '挨的打存起來，一口氣吼回去',
  text: '挨打的時候，一半的傷害會存起來。下一次獅吼加在一起還給敵人，存越多吼得越遠。', jobText: '存滿的時候不會暈，也推不動。', meter: u => { const k = u.grudge / (stats(u).hp * GRUDGE.most); return [k, 2, k >= .5]; },
  on: { onHurt(world, u, src, dealt) { const most = stats(u).hp * GRUDGE.most; u.grudge = Math.min(most, u.grudge + dealt * GRUDGE.keep); gauge(world, u, 'grudge', Math.floor(u.grudge / most * 10), {}, u.job && u.grudge >= most ? { steady: true } : {}); } },
  skills: { q: {
    name: '怒獅吼', aim: 'dir', cone: 1.22, range: 4.8, cd: [7, 6.5, 6, 5.5], mp: [30, 34, 39, 44], hit: .22, end: .42,
    nums: { 傷害: [56, 100, 145, 185] }, plus: { 傷害: { ad: 1.3, hp: .12 } }, text: '往前大吼，把存起來的傷害加進去。前面的敵人只想打你。存到一半以上，變成往四周吼。', jobText: '敵人的護甲被吼掉一截。',
    run(world, u, rank) {
      const full = u.grudge / (stats(u).hp * GRUDGE.most), reach = (u.job ? 5.6 : 4.8) + full * 1.8, damage = power(this, '傷害', rank, u) + u.grudge * .8, all = full >= .5;
      u.grudge = 0; gauge(world, u, 'grudge', 0); fx(world, full > .3 ? 'unmoved.q' : 'ren.q', u.x, u.z, { u: u.id, dx: u.fx, dz: u.fz, r: reach, full, all });
      for (const f of all ? foesIn(world, u.x, u.z, reach) : foesInCone(world, u.x, u.z, u.fx, u.fz, reach, .34)) { hurt(world, u, f, damage, { ...AD, crit: all }); roar(world, u, f); if (all) shoveFrom(world, f, u.x, u.z, 1.1, .2); }
    },
  } },
};
export const renbaling = [lionclaw, unmoved];

// ── 西瓜 ──
const catfist = {
  id: 'catfist', name: '貓拳', line: '打很慢，一掌打傷一片',
  text: '普攻很慢，但每一下都從天上掉一隻巨掌，打傷一片。生命越高越痛，第四下把人打暈。', jobText: '巨掌變大。',
  range: 3.2, pace: .74, wind: .22, scale: { ad: 1.66, hp: .056 }, meter: u => [u.swings % 4 / 3, 3, u.swings % 4 === 3],
  build: ['boots', 'mail', 'axe', 'berserk', 'windbow', 'bloodthorn', 'paladin', 'thornmail', 'thousand', 'tower'], reads: ['haste', 'life', 'might'], order: 'qew',
  strike(world, u, target, blow) {
    const stop = u.swings % 4 === 0, r = (u.job ? 2.3 : 1.9) + (stop ? .5 : 0), { x, z } = target; swung(world, u, target, blow.crit);
    fx(world, 'catfist.drop', x, z, { u: u.id, r, stop }); after(world, .1, () => { const hits = foesIn(world, x, z, r); blow.spread(hits, target, .75, stop ? 1.3 : 1); if (stop) for (const f of hits) stun(world, f, .7, u); });
  },
  skills: { q: {
    name: '大巴掌', aim: 'point', range: 6.8, r: 3.2, cd: [8, 7.4, 6.8, 6.2], mp: [32, 37, 42, 46], hit: .16, end: .3,
    nums: { 傷害: [40, 74, 108, 142] }, plus: { 傷害: { ad: .75, hp: .06 } }, text: '往指定的地方拍一隻特大的，旁邊的敵人全被捲到中間。', jobText: '被捲過來的敵人會暈一下。',
    run(world, u, rank, { x, z }) {
      const damage = power(this, '傷害', rank, u); fx(world, 'catfist.tell', x, z, { u: u.id, r: 3.2, wait: .26 });
      after(world, .26, () => { fx(world, 'catfist.slam', x, z, { u: u.id, r: 3.2 }); for (const f of foesIn(world, x, z, 3.2)) { hurt(world, u, f, damage, AD); pullTo(world, f, x, z, 2.6, .26); if (u.job) after(world, .28, () => stun(world, f, .8, u)); } });
      after(world, .3, () => { if (alive(u)) strikeNow(world, u, .8); });
    },
  } },
};
const BONK = { r: 1.8, wait: .12, stun: .3, every: .75 }; // 西瓜砸多大一圈、多久掉到頭上、暈多久、隔多久才掉下一顆
function bonk(world, u, f) {
  const { x, z } = f, damage = power(lieflat, '還手', u.job ? 2 : 1, u); fx(world, 'lieflat.tell', x, z, { u: u.id, on: f.id, wait: BONK.wait });
  after(world, BONK.wait, () => { fx(world, 'lieflat.bonk', x, z, { u: u.id, on: f.id, r: BONK.r }); for (const o of foesIn(world, x, z, BONK.r)) { hurt(world, u, o, damage, AD); stun(world, o, BONK.stun, u); } });
}
const lieflat = {
  id: 'lieflat', name: '躺平', line: '躺著就好，誰打你就砸誰',
  text: '停下來半秒就會躺下，躺著補的血加倍。誰打你，西瓜就砸在誰頭上，旁邊的敵人也越打越沒力。', jobText: '躺著的時候不會暈，也推不動。', flat: true, passive: '停在原地半秒就會躺下來。躺著一樣能打人、護甲變厚，回的血是平常的兩倍。', // 躺多快、補多少寫在被動裡（paws.js）
  nums: { 還手: [40, 90] }, plus: { 還手: { ad: .7, hp: .05 } },
  on: {
    onTick(world, u) {
      if (!buffOf(u, 'lounge') || world.tick % 15) return;
      if (u.job) buff(world, u, { id: 'flat', steady: true }, .7, u);
      for (const f of foesIn(world, u.x, u.z, 3.8)) buff(world, f, { id: 'drowsy', mods: { as: -.3, dmg: -.12 } }, .8, u);
    },
    onHurt(world, u, src) { if (src?.kind !== 'foe' || !buffOf(u, 'lounge') || u.slapAt > world.tick) return; u.slapAt = world.tick + ticks(BONK.every); bonk(world, u, src); },
  },
};
export const xigua = [catfist, lieflat];

// ── 柯基犬 ──
const RUN = 8, CHARGE = 2.4, run = u => Math.min(1, u.miles / RUN), BITE = [.1, .15]; // 跑幾步算滿；跑滿的那一口多痛幾倍；咬人補血幾成
const chaser = {
  id: 'chaser', name: '追咬', line: '衝上去咬，跑越遠咬越痛',
  text: '改成近身咬人，比較耐打，咬了會補血。跑越遠，下一口越痛，撲得也越遠。', jobText: '咬了補更多血。跑滿的那一口連旁邊的一起咬。', nums: { 吸血: BITE }, unit: { 吸血: '%' },
  range: 1.9, shot: null, wind: .13, scale: { ad: 1.2 }, mods: g => ({ hpMul: .24, armor: 20, mr: 14, steal: BITE[g] }), stretch: u => .4 + run(u) * 2.6, meter: u => [run(u), 1, run(u) >= 1],
  build: ['bloodspear', 'boots', 'dagger', 'windbow', 'thousand', 'bloodthorn', 'berserk', 'paladin', 'siege'], reads: ['might', 'haste', 'life'], order: 'qwe',
  strike(world, u, target, blow) {
    const far = run(u), [dx, dz, l] = toward(u.x, u.z, target.x, target.z, u.fx, u.fz), go = l - target.r - .7; u.miles = 0;
    const bite = w => { if (!alive(target)) return; fx(w, 'chaser.bite', target.x, target.z, { u: u.id, dx, dz, full: far }); const wide = u.job && far >= 1; blow.spread(wide ? foesIn(w, target.x, target.z, 2) : [target], target, .6, 1 + far * CHARGE); };
    swung(world, u, target, blow.crit); if (go < .5) { bite(world); return; }
    fx(world, 'chaser.leap', u.x, u.z, { u: u.id, dx, dz }); dash(world, u, u.x + dx * go, u.z + dz * go, .06 + go * .04, { clip: 'pounce', high: go * .16, end: bite });
  },
  on: { onTick(world, u) { if (u.walked) u.miles = Math.min(RUN, u.miles + stats(u).ms * DT); } },
  skills: { q: {
    name: '撲咬', aim: 'point', range: 6.6, r: 1.6, cd: [7, 6.5, 6, 5.5], mp: [24, 27, 31, 35], hit: .03, end: .05,
    nums: { 傷害: [32, 60, 88, 116] }, plus: { 傷害: { ad: .8 } }, text: '撲到敵人身上咬一口，接著馬上再咬一口跑滿的。咬到頭條的敵人，冷卻少一半。', jobText: '撲的時候打不到你。',
    run(world, u, rank, { x, z, dx, dz }) {
      const damage = power(this, '傷害', rank, u), f = foesIn(world, x, z, 2.6).sort((a, b) => gap(a, { x, z }) - gap(b, { x, z }) || a.id - b.id)[0], [ux, uz, l] = f ? toward(u.x, u.z, f.x, f.z, dx, dz) : [dx, dz, 4.6], go = f ? Math.max(0, l - f.r - .6) : l;
      fx(world, 'chaser.leap', u.x, u.z, { u: u.id, dx: ux, dz: uz, big: 1 });
      dash(world, u, u.x + ux * go, u.z + uz * go, .08 + go * .026, { clip: 'pounce', high: .3 + go * .12, safe: u.job, end(w, me) {
        me.miles = RUN; me.held = f?.id; if (alive(f)) { if (buffOf(f, 'scoop')) me.cd.q -= (me.cd.q - w.tick) * .5; fx(w, 'chaser.bite', f.x, f.z, { u: me.id, dx: ux, dz: uz, full: 1 }); hurt(w, me, f, damage, AD); shove(w, f, ux, uz, .5, .12); }
        strikeNow(w, me, 1);
      } });
    },
    bot: (world, u) => foesIn(world, u.x, u.z, 6).sort((a, b) => b.hp - a.hp || a.id - b.id)[0],
  } },
};
const special = {
  id: 'special', name: '號外', line: '頭條倒了，馬上換下一條',
  text: '頭條的敵人倒下時，附近的隊友補一口血、跑快一點，旁邊再冒出一條新的頭條。大家打頭條更痛。普攻不會點頭條，招式才會。', jobText: '隊友也打得更快。', passive: '招式打到的敵人會變成「頭條」：四秒內，大家打牠都更痛。同一個敵人八秒只能上一次頭條。', headline: [.24, .34], // 頭條的敵人多痛幾成
  nums: { 補血: [14, 30] }, plus: { 補血: { ad: .35 } },
  story(world, u, f) {
    const next = foesIn(world, f.x, f.z, 6).filter(o => !buffOf(o, 'scoop')).sort((a, b) => b.tier - a.tier || gap(a, f) - gap(b, f) || a.id - b.id)[0], amount = power(special, '補血', u.job ? 2 : 1, u);
    fx(world, 'special.pop', f.x, f.z, { u: u.id, x1: next?.x, z1: next?.z });
    for (const h of alliesIn(world, f.x, f.z, 7.5)) { heal(world, u, h, amount, { quiet: true }); buff(world, h, { id: 'hotnews', mods: { ms: .16, ...(u.job ? { as: .18 } : {}) } }, 2.5, u); }
    if (next) after(world, .25, () => scoop(world, u, next, true));
  },
};
export const corgi = [chaser, special];
