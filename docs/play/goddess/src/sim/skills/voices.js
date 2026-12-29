// 宙斯、紫宮露娜
import { far2, gap, near, pick, random, sin, cos } from '../math.js';
import { after, alive, alliesIn, buff, foesIn, foesOnLine, fx, heal, hurt, shield, slow, stun, unitOf, zone } from '../combat.js';
import { buffOf, stats } from '../stats.js';
import { power } from './power.js';

const AP = { kind: 'skill', school: 'ap' };

// ── 宙斯 ──
function chain(world, u, from, first, jumps, damage, keep = .9) {
  if (!first) return; // 旁邊沒有別人可以跳
  const seen = new Set(), path = [[from.x, from.z]];
  let f = first, n = damage;
  for (let i = 0; i < jumps && f; i++) {
    seen.add(f.id); path.push([f.x, f.z]);
    const target = f, power = n;
    after(world, i * .05 + .01, () => { if (alive(target)) hurt(world, u, target, power, AP); });
    n *= keep;
    f = foesIn(world, target.x, target.z, 4.4).filter(o => !seen.has(o.id)).sort((a, b) => gap(a, target) - gap(b, target) || a.id - b.id)[0];
  }
  fx(world, 'zeus.q', from.x, from.z, { u: u.id, path });
}
export const zeus = {
  p: {
    name: '靜電', text: '每用一次招式，身上就多一層電（最多三層）。普攻會放掉一層，電到旁邊的敵人。',
    onCast(world, u) { buff(world, u, { id: 'static', max: 3 }, 12); },
    onBasic(world, u, f) {
      const b = buffOf(u, 'static');
      if (!b) return;
      if (b.stacks > 1) b.stacks--; else b.until = world.tick;
      chain(world, u, f, foesIn(world, f.x, f.z, 4.4).filter(o => o !== f)[0], u.job ? 4 : 2, stats(u).ad * .5 + stats(u).ap * .3);
    },
  },
  q: {
    name: '連鎖閃電', aim: 'point', range: 9, r: 2.4, cd: [5, 4.7, 4.4, 4], mp: [34, 39, 44, 49], hit: .18, end: .36,
    nums: { 第一下: [60, 85, 105, 125] }, plus: { 第一下: { ap: 1.1 } }, text: '電指定位置最近的敵人，再一個跳一個，最多電五個（每級多一個）。', jobText: '多跳四個。',
    run(world, u, rank, { x, z }) {
      const first = foesIn(world, x, z, 4).sort((a, b) => far2(a, x, z) - far2(b, x, z) || a.id - b.id)[0] ?? foesIn(world, u.x, u.z, 9.5).sort((a, b) => gap(a, u) - gap(b, u) || a.id - b.id)[0];
      if (!first) { fx(world, 'zeus.q', u.x, u.z, { u: u.id, path: [[u.x, u.z], [x, z]] }); return; }
      chain(world, u, u, first, 4 + rank + (u.job ? 4 : 0), power(this, '第一下', rank, u));
    },
  },
  w: {
    name: '落雷', aim: 'point', range: 9.5, r: 2.4, cd: [9, 8.4, 7.7, 7], mp: [44, 51, 57, 64], hit: .16, end: .32,
    nums: { 傷害: [90, 115, 145, 175] }, plus: { 傷害: { ap: 1.65 } }, text: '指定地點半秒後落雷，打暈底下的敵人。', jobText: '連劈三道，往前排開。',
    run(world, u, rank, { x, z, dx, dz }) {
      const damage = power(this, '傷害', rank, u);
      for (let i = 0; i < (u.job ? 3 : 1); i++) {
        const bx = x + dx * i * 2.6, bz = z + dz * i * 2.6;
        fx(world, 'zeus.w', bx, bz, { r: 2.4, wait: .45 + i * .16 });
        after(world, .45 + i * .16, () => { fx(world, 'zeus.w2', bx, bz, { r: 2.4 }); for (const f of foesIn(world, bx, bz, 2.4)) { hurt(world, u, f, damage * (i ? .6 : 1), AP); stun(world, f, 1, u); } });
      }
    },
  },
  e: {
    name: '雷盾', aim: 'ally', range: 8.5, cd: [14, 13, 12, 11], mp: [48, 55, 62, 70], hit: .12, end: .26,
    nums: { 護盾: [90, 125, 160, 195], 每半秒: [17, 22, 26, 32] }, plus: { 護盾: { ap: 1.05 }, 每半秒: { ap: .3 } }, text: '給自己或一位隊友套上雷盾，靠近的敵人會一直被電。', jobText: '自己和隊友一起套。',
    run(world, u, rank, { ally }) {
      const amount = power(this, '護盾', rank, u), damage = power(this, '每半秒', rank, u), mate = unitOf(world, ally) ?? u;
      for (const h of new Set(u.job ? [mate, u] : [mate])) {
        shield(world, u, h, amount, 4.2, 'storm');
        zone(world, u, { k: 'storm', x: h.x, z: h.z, r: 2.9, life: 4.2, every: .5, first: .3, follow: h.id, onTick(w, me) { const hits = foesIn(w, me.x, me.z, 2.9); for (const f of hits) hurt(w, u, f, damage, AP); if (hits.length) fx(w, 'zeus.e', me.x, me.z, { u: h.id, to: hits.slice(0, 5).map(f => [f.x, f.z]) }); } });
      }
    },
  },
  r: {
    name: '天罰', aim: 'self', range: 9.5, cd: [90, 80, 70], mp: [120, 144, 168], hit: .5, end: .8,
    nums: { 每道: [75, 125, 175] }, plus: { 每道: { ap: .9 } }, text: '周圍一大圈連續落雷四秒，最後對最強的敵人補一道特大的。', jobText: '落雷跟著你走，而且密一倍。',
    run(world, u, rank) {
      const damage = power(this, '每道', rank, u), r = 9.5, life = 4;
      zone(world, u, { k: 'wrath', x: u.x, z: u.z, r, life, every: u.job ? .16 : .28, first: .2, follow: u.job ? u.id : null, onTick(w, me) {
        const pool = foesIn(w, me.x, me.z, r), a = random(w) * 6.283, d = random(w) * r, spot = pool.length ? pick(w, pool) : { x: me.x + cos(a) * d, z: me.z + sin(a) * d }, [bx, bz] = [spot.x, spot.z];
        fx(w, 'zeus.r', bx, bz, { r: 1.8 });
        for (const f of foesIn(w, bx, bz, 1.8)) { hurt(w, u, f, damage, AP); stun(w, f, .25, u); }
      }, onEnd(w, me) {
        const top = foesIn(w, me.x, me.z, r + 2).sort((a, b) => b.hp - a.hp || a.id - b.id)[0];
        if (!top) return;
        fx(w, 'zeus.r2', top.x, top.z, { r: 4 });
        for (const f of foesIn(w, top.x, top.z, 4)) { hurt(w, u, f, damage * (f === top ? 3.2 : 1.4), { ...AP, crit: true }); stun(w, f, 1, u); }
      } });
    },
  },
};

// ── 紫宮露娜 ──
export const tune = (world, u, mate, amount) => { heal(world, u, mate, amount); buff(world, mate, { id: 'afterglow', mods: { dmg: u.job ? .15 : .1 } }, 3); };
export const luna = {
  p: {
    name: '餘韻', text: '被你補到的隊友，三秒內打得更痛。普攻也會順便補附近受傷的隊友。',
    onBasic(world, u, f, dealt) {
      const mate = alliesIn(world, u.x, u.z, 8).filter(h => h.kind === 'hero' && h.hp < stats(h).hp).sort((a, b) => a.hp / stats(a).hp - b.hp / stats(b).hp || a.id - b.id)[0];
      if (mate) { tune(world, u, mate, 6 + dealt * .35); fx(world, 'luna.p', mate.x, mate.z, { u: mate.id }); }
    },
  },
  q: {
    name: '高音', aim: 'dir', half: 1.7, range: 8.5, cd: [5, 4.7, 4.3, 4], mp: [32, 37, 42, 46], hit: .18, end: .36,
    nums: { 傷害: [60, 80, 100, 125], 補血: [46, 65, 90, 110] }, plus: { 傷害: { ap: 1.35 }, 補血: { ap: .75 } }, text: '往前飆一個高音。敵人被震傷，路上的隊友反而補血。', jobText: '敵人會被震得慢下來，補血變多。',
    run(world, u, rank, { dx, dz }) {
      const damage = power(this, '傷害', rank, u), cure = power(this, '補血', rank, u) * (u.job ? 1.3 : 1);
      fx(world, 'luna.q', u.x, u.z, { u: u.id, dx, dz, r: 8.5 });
      for (const f of foesOnLine(world, u.x, u.z, dx, dz, 8.5, 1.7)) { hurt(world, u, f, damage, AP); if (u.job) slow(world, f, .35, 1.2); }
      for (const h of world.heroes) { if (!alive(h) || h === u) continue; const rx = h.x - u.x, rz = h.z - u.z, along = rx * dx + rz * dz; if (along > -.5 && along < 9 && Math.abs(rx * dz - rz * dx) < 1.8) tune(world, u, h, cure); }
    },
  },
  w: {
    name: '安可曲', aim: 'ally', range: 9, cd: [9, 8.5, 8, 7.5], mp: [48, 55, 62, 70], hit: .16, end: .34,
    nums: { 補血: [54, 75, 100, 120] }, plus: { 補血: { ap: .8 } }, text: '一顆音符在隊友之間彈五下，彈到誰就補誰。飄到女神那邊，她會睡得更熟。', jobText: '變成七下。',
    run(world, u, rank, { ally }) {
      const amount = power(this, '補血', rank, u);
      const go = (from, to, left, last) => {
        if (!to) return;
        fx(world, 'luna.w', from.x, from.z, { x1: to.x, z1: to.z, b: to.id });
        after(world, .26, () => {
          if (to.kind === 'goddess') { heal(world, u, to, amount * .45); } else if (alive(to)) tune(world, u, to, amount * (to === last ? .5 : 1));
          fx(world, 'luna.w2', to.x, to.z, { u: to.id });
          if (left <= 1) return;
          const pool = [...world.heroes.filter(h => alive(h) && h !== to && near(h, to.x, to.z, 9)), ...(near(world.goddess, to.x, to.z, 11) && to !== world.goddess ? [world.goddess] : [])];
          const next = pool.sort((a, b) => a.hp / stats(a).hp - b.hp / stats(b).hp || a.id - b.id)[0] ?? null;
          go(to, next, left - 1, to);
        });
      };
      go(u, unitOf(world, ally) ?? u, u.job ? 7 : 5, null);
    },
  },
  e: {
    name: '應援', aim: 'self', range: 7, free: true, cd: [15, 14, 13, 12], mp: [50, 57, 65, 72], hit: 0, end: 0,
    nums: { 攻速: [.25, .3, .35, .4] }, unit: { 攻速: '%' }, text: '幫附近隊友加油，五秒內跑得快、打得也快。', jobText: '隊友的招式冷卻也馬上少一秒半。',
    run(world, u, rank) {
      const as = power(this, '攻速', rank, u);
      fx(world, 'luna.e', u.x, u.z, { u: u.id, r: 7 });
      for (const h of alliesIn(world, u.x, u.z, 7)) { buff(world, h, { id: 'cheer', mods: { as, ms: .22 } }, 5, u); fx(world, 'luna.e2', h.x, h.z, { u: h.id }); if (u.job && h.kind === 'hero' && h !== u) for (const k of ['q', 'w', 'e', 'r']) h.cd[k] -= 45; }
    },
  },
  r: {
    name: '演唱會', aim: 'self', range: 6.4, cd: [95, 85, 75], mp: [130, 156, 182], hit: .35, end: .6,
    nums: { 每半秒: [30, 52, 75] }, plus: { 每半秒: { ap: .4 } }, text: '原地開演唱會五秒。台下的隊友一直補血，前三秒怎麼打都不會倒。敵人會忍不住跟著跳舞。', jobText: '五秒全程不會倒，範圍更大。',
    run(world, u, rank) {
      const r = u.job ? 8 : 6.4, amount = power(this, '每半秒', rank, u), safe = u.job ? 5 : 3;
      zone(world, u, { k: 'concert', x: u.x, z: u.z, r, life: 5.1, every: .5, first: .1, n: 0, onTick(w, me) {
        me.n++;
        for (const h of alliesIn(w, me.x, me.z, r)) { tune(w, u, h, amount); if ((me.n - 1) * .5 < safe) buff(w, h, { id: 'encore', undying: true }, .7); }
        for (const f of foesIn(w, me.x, me.z, r)) { hurt(w, u, f, amount * .8, AP); if (me.n % 3 === 1) stun(w, f, .7, u); else slow(w, f, .5, .7, 'dance'); if (me.n % 3 === 1) buff(w, f, { id: 'dance' }, .7); }
        if (near(w.goddess, me.x, me.z, r + 5)) heal(w, u, w.goddess, amount * .32, { quiet: me.n % 2 === 0 });
      } });
    },
  },
};
