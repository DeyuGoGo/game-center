// 趙雲、織田信長
import { gap, toward } from '../math.js';
import { after, alive, alliesIn, buff, foesIn, foesInCone, foesOnLine, fx, gauge, hurt, shield, shove, shoveFrom, slow, stun, unitOf, zone } from '../combat.js';
import { dash } from '../motion.js';
import { stats } from '../stats.js';
import { styleOf } from '../styles.js';
import { power } from './power.js';

const AD = { kind: 'skill', school: 'ad' };

export const zhaoyun = {
  p: {
    name: '龍膽', text: '血越少越能打：每少一成血，攻速和護甲都會變高。',
    onTick(world, u) {
      if (world.tick % 10) return;
      gauge(world, u, 'gall', Math.floor((1 - u.hp / stats(u).hp) * 10), { as: .045, armor: 3 });
    },
  },
  q: {
    name: '連刺', aim: 'dir', half: .9, range: 4.4, cd: [6, 5.5, 5, 4.5], mp: [26, 30, 34, 38], hit: .1, end: .52, job2: 6,
    nums: { 每下: [22, 36, 50, 65] }, plus: { 每下: { ad: .9 } }, text: '往前連刺四下，一直線上的敵人都會被刺到。', jobText: '變成六下，最後一下刺出龍頭把人挑開。',
    run(world, u, rank, { dx, dz }) {
      const n = u.job ? 6 : 4, damage = power(this, '每下', rank, u), step = .4 / n;
      for (let i = 0; i < n; i++) after(world, i * step + .01, () => {
        if (!alive(u)) return;
        const last = u.job && i === n - 1, long = last ? 6 : 4.4;
        fx(world, last ? 'zhao.q2' : 'zhao.q', u.x, u.z, { u: u.id, dx, dz, r: long, i });
        for (const f of foesOnLine(world, u.x, u.z, dx, dz, long, last ? 1.3 : .95)) { hurt(world, u, f, damage * (last ? 2 : 1), AD); if (last) shove(world, f, dx, dz, 1.8, .2); }
      });
    },
  },
  w: {
    name: '單騎救主', aim: 'ally', range: 11, self: false, cd: [14, 13, 12, 11], mp: [45, 52, 58, 65], hit: .05, end: .08,
    nums: { 護盾: [70, 125, 175, 225] }, plus: { 護盾: { ad: 1.35 } }, text: '衝到隊友身邊，兩個人都得到護盾，並且推開附近的敵人。附近沒有隊友時就往前衝。', jobText: '被救的隊友一秒內打不死。',
    run(world, u, rank, { x, z, ally }) {
      const mate = unitOf(world, ally), amount = power(this, '護盾', rank, u), [dx, dz] = toward(u.x, u.z, x, z, u.fx, u.fz);
      const alone = !mate || mate === u, tx = alone ? u.x + u.fx * 6 : mate.x - dx * .9, tz = alone ? u.z + u.fz * 6 : mate.z - dz * .9;
      fx(world, 'zhao.w', u.x, u.z, { u: u.id, x1: tx, z1: tz });
      dash(world, u, tx, tz, .3, { safe: true, pass: true, clip: 'charge', end(w, me) {
        fx(w, 'zhao.w2', me.x, me.z, { u: me.id, r: 3 });
        for (const f of foesIn(w, me.x, me.z, 3)) { hurt(w, me, f, 40 + amount * .4, AD); shoveFrom(w, f, me.x, me.z, 2.2, .24); }
        shield(w, me, me, amount, 4);
        if (!alone && alive(mate)) { shield(w, me, mate, amount * 1.2, 4); if (me.job) buff(w, mate, { id: 'saved', invuln: true }, 1); fx(w, 'zhao.w3', mate.x, mate.z, { u: mate.id }); }
      } });
    },
  },
  e: {
    name: '盤槍', aim: 'self', range: 3, cd: [10, 9.5, 9, 8.5], mp: [36, 41, 47, 52], hit: .06, end: 1.15, mobile: true,
    nums: { 每圈: [22, 36, 48, 65] }, plus: { 每圈: { ad: 1 } }, text: '轉著槍走，打周圍的敵人，這段時間受到的傷害減少四成。', jobText: '每轉一圈就補一點血。',
    run(world, u, rank) {
      const damage = power(this, '每圈', rank, u);
      buff(world, u, { id: 'whirl', steady: true, mods: { dr: .4 } }, 1.15);
      fx(world, 'zhao.e', u.x, u.z, { u: u.id, r: 3, life: 1.1 });
      for (let i = 0; i < 5; i++) after(world, i * .22 + .01, () => {
        if (!alive(u)) return;
        const hits = foesIn(world, u.x, u.z, 3);
        for (const f of hits) { hurt(world, u, f, damage, AD); shoveFrom(world, f, u.x, u.z, .35, .1); }
        if (u.job && hits.length) u.hp = Math.min(stats(u).hp, u.hp + stats(u).hp * .024);
      });
    },
  },
  r: {
    name: '七進七出', aim: 'point', range: 7, r: 6, cd: [75, 65, 55], mp: [100, 120, 140], hit: .1, end: .14,
    nums: { 每次: [54, 95, 140] }, plus: { 每次: { ad: 1.3 } }, text: '在敵人堆裡來回衝七次，衝的時候打不到你。最後一槍刺出一條龍。', jobText: '變成九次。',
    run(world, u, rank, { x, z }) {
      const n = u.job ? 9 : 7, damage = power(this, '每次', rank, u), center = [x, z];
      buff(world, u, { id: 'seven', invuln: true }, n * .16 + .3);
      fx(world, 'zhao.r', x, z, { u: u.id, r: 6 });
      const go = i => {
        if (!alive(u)) return;
        if (i >= n) { finish(); return; }
        const pool = foesIn(world, ...center, 6).sort((a, b) => (a.pricked ?? 0) - (b.pricked ?? 0) || gap(b, u) - gap(a, u) || a.id - b.id), f = pool[0];
        const ang = i * 2.4, tx = f ? f.x : center[0] + [4, -3, 2, -4, 3, -2, 4, -4, 0][i % 9], tz = f ? f.z : center[1] + [2, 3, -4, -1, 4, -3, 0, 2, -2][i % 9], [dx, dz] = toward(u.x, u.z, tx, tz, u.fx, u.fz);
        if (f) f.pricked = world.tick;
        fx(world, 'zhao.r1', u.x, u.z, { u: u.id, x1: tx + dx * 1.4, z1: tz + dz * 1.4, i, ang });
        const seen = new Set();
        dash(world, u, tx + dx * 1.4, tz + dz * 1.4, .13, { safe: true, pass: true, clip: 'charge', step(w, me) { for (const o of foesIn(w, me.x, me.z, 1.5)) if (!seen.has(o.id)) { seen.add(o.id); hurt(w, me, o, damage, AD); } }, end: () => go(i + 1) });
      };
      const finish = () => {
        const [dx, dz] = [u.fx, u.fz];
        fx(world, 'zhao.r2', u.x, u.z, { u: u.id, dx, dz, r: 9 });
        for (const f of foesOnLine(world, u.x, u.z, dx, dz, 9, 1.8)) { hurt(world, u, f, damage * 2.2, AD); shove(world, f, dx, dz, 2.6, .25); }
        for (const f of foesIn(world, u.x, u.z, 3.4)) stun(world, f, .8, u);
      };
      go(0);
    },
  },
};

// ── 織田信長 ──
// 插一支軍旗。more：旗子旁邊的隊友還多什麼
export function flag(world, u, x, z, as, more = {}) {
  return zone(world, u, { k: 'banner', x, z, r: 4.6, life: 8, every: .5, first: .1, onTick(w, me) {
    for (const h of alliesIn(w, me.x, me.z, me.r)) buff(w, h, { id: 'banner', mods: { as, dmg: .1, ...more } }, .8, u);
    const foes = foesIn(w, me.x, me.z, me.r);
    for (const f of foes) slow(w, f, .28, .8, 'banner');
    if (u.job && foes[0] && (w.tick - me.born) % 30 < 15) { const f = foes[0], [dx, dz] = toward(me.x, me.z, f.x, f.z); fx(w, 'nobu.w2', me.x, me.z, { dx, dz, x1: f.x, z1: f.z }); hurt(w, u, f, stats(u).ad * .9, AD); }
  } });
}
const volley = (world, u, x, z, dx, dz, length, half, damage, more) => { for (const f of foesOnLine(world, x, z, dx, dz, length, half)) { hurt(world, u, f, damage, AD); more?.(f); } };
export const nobunaga = {
  p: {
    name: '點兵', text: '每普攻四下（轉職後三下），身後的鐵砲隊跟著齊射一次。',
    onBasic(world, u, f) {
      if (styleOf(u)?.salvo || u.swings % (u.job ? 3 : 4)) return; // 鐵砲隊的齊射另外算（styles-blade.js）
      const [dx, dz] = toward(u.x, u.z, f.x, f.z, u.fx, u.fz);
      fx(world, 'nobu.p', u.x, u.z, { u: u.id, dx, dz, r: 7 });
      after(world, .12, () => volley(world, u, u.x, u.z, dx, dz, 7.4, .9, stats(u).ad * .85));
    },
  },
  q: {
    name: '三段擊', aim: 'dir', half: 1.15, range: 9, cd: [8, 7.5, 7, 6.5], mp: [34, 39, 44, 49], hit: .24, end: .74,
    nums: { 每輪: [24, 42, 58, 75] }, plus: { 每輪: { ad: .92 } }, text: '叫三排鐵砲輪流開火，打穿一直線。最後一輪把人轟退。', jobText: '每輪多痛一成五，而且射得更寬。',
    run(world, u, rank, { dx, dz }) {
      const damage = power(this, '每輪', rank, u), half = u.job ? 1.7 : 1.15, x = u.x, z = u.z;
      for (let i = 0; i < 3; i++) after(world, i * .18 + .01, () => {
        fx(world, 'nobu.q', x, z, { u: u.id, dx, dz, r: 9, i, half });
        volley(world, u, x, z, dx, dz, 9, half, damage * (u.job ? 1.15 : 1), i === 2 ? f => shove(world, f, dx, dz, 1.6, .2) : null);
      });
    },
  },
  w: {
    name: '立旗', aim: 'point', range: 6, r: 4.6, cd: [16, 15, 14, 13], mp: [45, 52, 58, 65], hit: .18, end: .34,
    nums: { 攻速: [.25, .3, .35, .4] }, unit: { 攻速: '%' }, text: '插一支軍旗。旗子旁邊的隊友攻速和傷害提高，敵人走得很慢。', jobText: '旗子會自己放鐵砲。',
    run(world, u, rank, { x, z }) {
      flag(world, u, x, z, power(this, '攻速', rank, u));
    },
  },
  e: {
    name: '突擊令', aim: 'dir', half: 1.1, range: 5.2, cd: [11, 10.3, 9.6, 9], mp: [36, 41, 47, 52], hit: .06, end: .1,
    nums: { 傷害: [50, 82, 112, 145] }, plus: { 傷害: { ad: 1.65 } }, text: '往前衝一段再劈下去，附近隊友也跟著跑得比較快。', jobText: '劈完馬上再點一次兵。',
    run(world, u, rank, { x, z, dx, dz }) {
      const damage = power(this, '傷害', rank, u);
      fx(world, 'nobu.e', u.x, u.z, { u: u.id, x1: x, z1: z });
      dash(world, u, x, z, .26, { clip: 'charge', ease: 'out', end(w, me) {
        fx(w, 'nobu.e2', me.x, me.z, { u: me.id, dx, dz, r: 3.4 });
        for (const f of foesInCone(w, me.x, me.z, dx, dz, 3.4, .1)) { hurt(w, me, f, damage, AD); slow(w, f, .3, 1.2); }
        for (const h of alliesIn(w, me.x, me.z, 6.5)) buff(w, h, { id: 'charge', mods: { ms: .22 } }, 3, me);
        if (me.job) { fx(w, 'nobu.p', me.x, me.z, { u: me.id, dx, dz, r: 7 }); after(w, .14, () => volley(w, me, me.x, me.z, dx, dz, 7.4, .9, stats(me).ad * .85)); }
      } });
    },
  },
  r: {
    name: '天下布武', aim: 'dir', half: 5, range: 16, cd: [85, 75, 65], mp: [100, 120, 140], hit: .5, end: 1.25,
    nums: { 每輪: [66, 120, 172] }, plus: { 每輪: { ad: 1.25 } }, text: '鐵砲隊排成一長排，朝同一個方向齊射三輪，整條路都打得到。', jobText: '變成四輪，最後一輪把人打暈。',
    run(world, u, rank, { dx, dz }) {
      const damage = power(this, '每輪', rank, u), x = u.x - dx * 1.2, z = u.z - dz * 1.2, n = u.job ? 4 : 3;
      fx(world, 'nobu.r', x, z, { u: u.id, dx, dz, r: 16, half: 5, n });
      for (let i = 0; i < n; i++) after(world, i * .3 + .06, () => {
        fx(world, 'nobu.r1', x, z, { u: u.id, dx, dz, r: 16, half: 5, i });
        volley(world, u, x, z, dx, dz, 16.5, 5, damage, f => { slow(world, f, .35, 1); if (i === n - 1) { stun(world, f, u.job ? .9 : .4, u); shove(world, f, dx, dz, 1.5, .2); } });
      });
    },
  },
};
