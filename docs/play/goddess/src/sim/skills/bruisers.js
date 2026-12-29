// 呂布、刀霸翎
import { gap, toward } from '../math.js';
import { after, alive, alliesIn, buff, foesIn, foesInCone, fx, heal, hurt, shield, shove, shoveFrom, slow, stun, ticks, zone } from '../combat.js';
import { dash } from '../motion.js';
import { buffOf, stats } from '../stats.js';
import { power } from './power.js';

const AD = { kind: 'skill', school: 'ad' };

// 頭目也會被叫過來，只是時間減半
export const taunt = (world, u, foe, seconds) => { if (!foe.boss) buff(world, foe, { id: 'taunt', taunt: u.id }, seconds, u); else { foe.focus = u.id; foe.focusUntil = world.tick + ticks(seconds * .5); } };

export const roar = (world, u, f) => { taunt(world, u, f, 1.8); if (u.job) buff(world, f, { id: 'shred', mods: { armor: -18 } }, 4); }; // 獅吼：叫敵人來打我，轉職後吼掉一截護甲

// ── 呂布 ──
export function sweep(world, u, reach, damage, wide = -.25) {
  for (const f of foesInCone(world, u.x, u.z, u.fx, u.fz, reach, wide)) {
    const edge = gap(u, f) > reach * .55;
    hurt(world, u, f, damage * (edge ? 1.4 : 1), { ...AD, crit: edge });
    shoveFrom(world, f, u.x, u.z, .5, .12);
  }
}
export const lubu = {
  p: {
    name: '無雙', text: '每打倒一個敵人，攻擊和攻速變高，最多疊 10 層（轉職後 15 層）。8 秒沒打倒人就歸零。',
    onKill(world, u) { buff(world, u, { id: 'musou', max: u.job ? 15 : 10, mods: { adMul: .03, as: .025 } }, 8); },
  },
  q: {
    name: '橫掃', aim: 'dir', cone: 1.82, range: 3.4, cd: [6, 5.5, 5, 4.5], mp: [28, 32, 36, 41], hit: .2, end: .4,
    nums: { 傷害: [50, 90, 125, 165] }, plus: { 傷害: { ad: 1.8 } }, text: '往前掃一大圈。戟尖掃到的多痛四成。', jobText: '收招時反手再掃一次。',
    run(world, u, rank) {
      const reach = u.job ? 4.1 : 3.5, damage = power(this, '傷害', rank, u);
      fx(world, 'lubu.q', u.x, u.z, { u: u.id, dx: u.fx, dz: u.fz, r: reach });
      sweep(world, u, reach, damage);
      if (u.job) after(world, .24, () => { if (!alive(u)) return; fx(world, 'lubu.q2', u.x, u.z, { u: u.id, dx: u.fx, dz: u.fz, r: reach }); sweep(world, u, reach, damage * .6); });
    },
  },
  w: {
    name: '赤兔衝陣', aim: 'dir', half: 1.3, range: 7.5, cd: [11, 10, 9, 8], mp: [42, 48, 55, 61], hit: .08, end: .1,
    nums: { 傷害: [34, 60, 90, 120] }, plus: { 傷害: { ad: 1.35 } }, text: '騎著赤兔往前衝，撞開路上所有敵人。', jobText: '跑過的地方會燒三秒。',
    run(world, u, rank, { x, z }) {
      const damage = power(this, '傷害', rank, u), seen = new Set(), from = [u.x, u.z];
      fx(world, 'lubu.w', u.x, u.z, { u: u.id, x1: x, z1: z });
      dash(world, u, x, z, .4, {
        safe: true, clip: 'ride',
        step(w, me, d) {
          for (const f of foesIn(w, me.x, me.z, 1.5)) {
            if (seen.has(f.id)) continue;
            seen.add(f.id);
            const side = (f.x - from[0]) * d.dz - (f.z - from[1]) * d.dx > 0 ? 1 : -1;
            hurt(w, me, f, damage, AD); shove(w, f, d.dz * side * .8 + d.dx * .6, -d.dx * side * .8 + d.dz * .6, 2.2, .26);
          }
          if (me.job && d.i % 3 === 1) zone(w, me, { k: 'embers', x: me.x, z: me.z, r: 1.15, life: 3, every: .5, onTick: (ww, zz) => { for (const f of foesIn(ww, zz.x, zz.z, zz.r)) hurt(ww, me, f, damage * .12, { kind: 'dot', school: 'ad' }); } });
        },
        end(w, me) { fx(w, 'lubu.w2', me.x, me.z, { u: me.id }); for (const f of foesIn(w, me.x, me.z, 2.2)) if (!seen.has(f.id)) hurt(w, me, f, damage, AD); },
      });
    },
  },
  e: {
    name: '戰吼', aim: 'self', range: 4.8, free: true, cd: [14, 13, 12, 11], mp: [35, 40, 46, 51], hit: 0, end: 0,
    nums: { 護盾: [75, 115, 155, 195] }, plus: { 護盾: { hp: .12 } }, text: '吼一聲，附近的敵人全都改打你。同時得到護盾，攻速變快四秒。', jobText: '吼聲把敵人往自己拉。',
    run(world, u, rank) {
      fx(world, 'lubu.e', u.x, u.z, { u: u.id, r: 4.8 });
      shield(world, u, u, power(this, '護盾', rank, u), 4);
      buff(world, u, { id: 'warcry', mods: { as: .35 } }, 4);
      for (const f of foesIn(world, u.x, u.z, 4.8)) { taunt(world, u, f, 2.2); if (u.job) { const [dx, dz, l] = toward(f.x, f.z, u.x, u.z); shove(world, f, dx, dz, Math.max(0, l - 1.3) * .8, .24); } }
    },
  },
  r: {
    name: '鬼神降臨', aim: 'point', range: 8, r: 4.3, cd: [80, 70, 60], mp: [100, 120, 140], hit: .16, end: .2,
    nums: { 傷害: [215, 365, 520] }, plus: { 傷害: { ad: 2.9 } }, text: '跳起來砸進敵人堆，把人砸暈。接下來八秒，普攻會掃到旁邊的敵人，而且打人補血。', jobText: '落地多震一圈。普攻變強從八秒延長到十二秒。',
    run(world, u, rank, { x, z }) {
      const damage = power(this, '傷害', rank, u);
      fx(world, 'lubu.r', x, z, { u: u.id, r: 4.3, x0: u.x, z0: u.z });
      dash(world, u, x, z, .5, { safe: true, pass: true, clip: 'leap', high: 4.2, end(w, me) {
        fx(w, 'lubu.r2', me.x, me.z, { u: me.id, r: 4.3 });
        for (const f of foesIn(w, me.x, me.z, 4.3)) { hurt(w, me, f, damage, AD); stun(w, f, 1.1, me); shoveFrom(w, f, me.x, me.z, 1.2, .2); }
        buff(w, me, { id: 'oni', cleave: .6, mods: { steal: .18, ms: .15 } }, me.job ? 12 : 8);
        if (me.job) after(w, .35, () => { fx(w, 'lubu.r3', me.x, me.z, { r: 6.2 }); for (const f of foesIn(w, me.x, me.z, 6.2)) { hurt(w, me, f, damage * .5, AD); slow(w, f, .4, 1.5); } });
      } });
    },
  },
};
lubu.p.onBasic = (world, u, f, dealt) => { const oni = buffOf(u, 'oni'); if (!oni) return; fx(world, 'lubu.cleave', f.x, f.z, { u: u.id, dx: u.fx, dz: u.fz }); for (const o of foesIn(world, f.x, f.z, 2.3)) if (o !== f) hurt(world, u, o, stats(u).ad * oni.cleave, { kind: 'item', school: 'ad' }); };

// ── 刀霸翎 ──
export const renbaling = {
  p: {
    name: '獅皮', text: '被打的時候護甲越來越厚。疊滿時大吼一聲，震開周圍並補血（8 秒一次）。',
    onHurt(world, u, src) {
      if (!src || src.kind !== 'foe') return;
      const b = buff(world, u, { id: 'pelt', max: 20, mods: { armor: 2 } }, 4);
      if ((b?.stacks ?? 0) < 20 || (u.peltAt ?? 0) > world.tick) return;
      u.peltAt = world.tick + ticks(8);
      b.stacks = 8; u.stale = true;
      fx(world, 'ren.p', u.x, u.z, { u: u.id, r: 3 });
      for (const f of foesIn(world, u.x, u.z, 3)) { hurt(world, u, f, 40 + stats(u).hp * .05, AD); shoveFrom(world, f, u.x, u.z, 1.4); }
      heal(world, u, u, stats(u).hp * .06);
    },
  },
  q: {
    name: '獅吼', aim: 'dir', cone: 1.22, range: 4.8, cd: [7, 6.5, 6, 5.5], mp: [30, 34, 39, 44], hit: .22, end: .42,
    nums: { 傷害: [56, 100, 145, 185] }, plus: { 傷害: { ad: 1.3, hp: .12 } }, text: '往前大吼，前面的敵人受傷，而且只想打你。血越多吼得越痛。', jobText: '吼聲範圍變大，敵人的護甲被吼掉一截。',
    run(world, u, rank) {
      const reach = u.job ? 6 : 4.8, damage = power(this, '傷害', rank, u);
      fx(world, 'ren.q', u.x, u.z, { u: u.id, dx: u.fx, dz: u.fz, r: reach });
      for (const f of foesInCone(world, u.x, u.z, u.fx, u.fz, reach, .34)) { hurt(world, u, f, damage, AD); roar(world, u, f); }
    },
  },
  w: {
    name: '全員就位', aim: 'self', range: 6.5, free: true, cd: [14, 13, 12, 11], mp: [50, 57, 65, 72], hit: 0, end: 0,
    nums: { 護盾: [58, 90, 125, 160] }, plus: { 護盾: { hp: .1 } }, text: '附近的隊友全部套上護盾，你的血量越高盾越厚。', jobText: '四秒多後，再幫每個人補一口血。',
    run(world, u, rank) {
      const amount = power(this, '護盾', rank, u);
      fx(world, 'ren.w', u.x, u.z, { u: u.id, r: 6.5 });
      for (const h of alliesIn(world, u.x, u.z, 6.5)) {
        shield(world, u, h, amount, 4.5, 'guard');
        if (u.job) after(world, 4.4, () => heal(world, u, h, amount * .35));
        fx(world, 'ren.w2', h.x, h.z, { u: h.id });
      }
    },
  },
  e: {
    name: '盾衝', aim: 'dir', half: 1.3, range: 6.8, cd: [10, 9.4, 8.7, 8], mp: [38, 44, 49, 55], hit: .1, end: .12,
    nums: { 傷害: [50, 94, 136, 178] }, plus: { 傷害: { ad: 1.25, hp: .05 } }, text: '舉盾往前撞，把路上的敵人一路推到底，最後撞暈。', jobText: '撞到底時多震一圈，被推的越多越痛。',
    run(world, u, rank, { x, z }) {
      const damage = power(this, '傷害', rank, u), caught = [];
      fx(world, 'ren.e', u.x, u.z, { u: u.id, x1: x, z1: z });
      dash(world, u, x, z, .46, {
        clip: 'charge',
        step(w, me, d) {
          for (const f of foesIn(w, me.x + d.dx * .7, me.z + d.dz * .7, 1.35)) if (!caught.includes(f)) { caught.push(f); hurt(w, me, f, damage * .4, AD); }
          for (const f of caught) if (alive(f) && !f.boss && !f.fixed) { const k = f.elite ? .5 : .9; f.x += (me.x + d.dx * 1.25 - f.x) * k * .5; f.z += (me.z + d.dz * 1.25 - f.z) * k * .5; f.act = null; }
        },
        end(w, me) {
          const more = me.job ? 1 + Math.min(.6, caught.length * .08) : 1;
          fx(w, 'ren.e2', me.x + me.fx, me.z + me.fz, { u: me.id, r: me.job ? 3 : 2.2 });
          for (const f of foesIn(w, me.x + me.fx, me.z + me.fz, me.job ? 3 : 2.2)) { hurt(w, me, f, damage * more, AD); stun(w, f, 1, me); }
        },
      });
    },
  },
  r: {
    name: '王座', aim: 'self', range: 6.5, cd: [90, 80, 70], mp: [100, 120, 140], hit: .3, end: .5,
    nums: { 傷害: [140, 235, 330] }, plus: { 傷害: { hp: .24 } }, text: '搬出王座坐鎮六秒：附近敵人全衝著你來，你和身邊隊友都很耐打。時間到，把這六秒挨的打還三成回去。', jobText: '王座範圍內的隊友每秒補血。',
    run(world, u, rank) {
      const r = 6.5, taken = u.tally.taken;
      fx(world, 'ren.r', u.x, u.z, { u: u.id, r });
      buff(world, u, { id: 'throne', steady: true, mods: { dr: .42 } }, 6);
      for (const f of foesIn(world, u.x, u.z, r)) taunt(world, u, f, 4);
      zone(world, u, {
        k: 'throne', x: u.x, z: u.z, r, life: 6, every: .5, follow: u.id,
        onTick(w, z) {
          for (const h of alliesIn(w, z.x, z.z, r)) { if (h !== u) buff(w, h, { id: 'court', mods: { dr: .32 } }, .8); if (u.job) heal(w, u, h, stats(u).hp * .009, { quiet: true }); }
          for (const f of foesIn(w, z.x, z.z, r)) if (!f.buffs.some(b => b.taunt)) taunt(w, u, f, 1.2);
        },
        onEnd(w, z) {
          if (!alive(u)) return;
          const back = power(renbaling.r, '傷害', rank, u) + Math.min(900, (u.tally.taken - taken) * .3);
          fx(w, 'ren.r2', z.x, z.z, { u: u.id, r });
          for (const f of foesIn(w, z.x, z.z, r)) { hurt(w, u, f, back, AD); shoveFrom(w, f, z.x, z.z, 2.4, .3); }
        },
      });
    },
  },
};
