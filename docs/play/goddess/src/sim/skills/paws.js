// 柯基犬、西瓜
import { gap, sin, cos, turn } from '../math.js';
import { after, alive, alliesIn, buff, cleanse, foesIn, fx, heal, heroesIn, hurt, pullTo, shield, shoot, shoveFrom, slow, stun, ticks, unbuff, zone } from '../combat.js';
import { stats } from '../stats.js';
import { styleOf } from '../styles.js';
import { power } from './power.js';

const AD = { kind: 'skill', school: 'ad' };

// ── 柯基犬 ──
// 上頭條。again：剛上過的也可以再上一次。號外流派的頭條更痛，倒下時還有下一條
export function scoop(world, u, f, again = false) {
  if (!alive(f) || again !== true && (f.scoopAt ?? 0) > world.tick) return;
  const style = styleOf(u), story = style?.story;
  f.scoopAt = world.tick + ticks(8);
  buff(world, f, { id: 'scoop', weak: (style?.headline ?? [.13, .2])[u.job ? 1 : 0], onFall: story && ((w, me) => story(w, u, me)) }, 4, u);
  fx(world, 'corgi.p', f.x, f.z, { u: f.id });
}
function howl(world, u, r, damage, last) {
  if (!alive(u)) return;
  fx(world, last ? 'corgi.r2' : 'corgi.r1', u.x, u.z, { u: u.id, r });
  for (const f of foesIn(world, u.x, u.z, r)) {
    hurt(world, u, f, damage, { ...AD, crit: last });
    if (last && !f.boss) buff(world, f, { id: 'panic', panic: true, mods: { ms: .15 } }, 1.8, u); else shoveFrom(world, f, u.x, u.z, .6, .12);
  }
}
export const corgi = {
  p: {
    name: '搶第一聲', text: '你打到的敵人會變成「頭條」：四秒內，大家打牠都更痛。同一個敵人八秒只能上一次頭條。',
    onBasic(world, u, f) { if (!styleOf(u)?.story) scoop(world, u, f); }, onSkill: (world, u, f) => scoop(world, u, f),
  },
  q: {
    name: '連吠', aim: 'dir', range: 7, cd: [6, 5.5, 5, 4.5], mp: [26, 30, 34, 38], hit: .1, end: .5,
    nums: { 每聲: [18, 34, 48, 65] }, plus: { 每聲: { ad: .8 } }, text: '往前連叫三聲，每一聲都會穿過去。', jobText: '叫五聲。',
    run(world, u, rank, { dx, dz }) {
      const damage = power(this, '每聲', rank, u), n = u.job ? 5 : 3;
      for (let i = 0; i < n; i++) after(world, i * .13 + .01, () => {
        if (!alive(u)) return;
        const [x, z] = turn(dx, dz, (i % 2 ? .1 : -.1) * (i ? 1 : 0));
        shoot(world, u, { k: 'bark', x: u.x + x * .7, z: u.z + z * .7, vx: x * 17, vz: z * 17, r: 1.05, life: 7 / 17, onHit(w, s, f) { if (s.seen.includes(f.id)) return false; s.seen.push(f.id); hurt(w, u, f, damage, AD); return false; } });
      });
    },
  },
  w: {
    name: '追籃子', aim: 'self', range: 2, free: true, cd: [14, 13, 12, 11], mp: [38, 44, 49, 55], hit: 0, end: 0,
    nums: { 每口: [18, 34, 50, 65] }, plus: { 每口: { ad: .95 } }, text: '三秒內跑得超快，經過的敵人都被咬一口。', jobText: '一路掉報紙，後面的敵人踩到會滑得很慢。',
    run(world, u, rank) {
      const damage = power(this, '每口', rank, u), bitten = new Map();
      fx(world, 'corgi.w', u.x, u.z, { u: u.id });
      buff(world, u, { id: 'chase', steady: true, mods: { ms: .7 } }, 3);
      zone(world, u, { k: 'chase', x: u.x, z: u.z, r: 1.4, life: 3, every: .1, first: .05, follow: u.id, onTick(w, me) {
        for (const f of foesIn(w, u.x, u.z, 1.4)) { if ((bitten.get(f.id) ?? 0) > w.tick) continue; bitten.set(f.id, w.tick + ticks(1.2)); fx(w, 'corgi.bite', f.x, f.z, { u: u.id }); hurt(w, u, f, damage, AD); }
        if (u.job && (w.tick - me.born) % 9 < 3 && u.moving) zone(w, u, { k: 'paper', x: u.x, z: u.z, r: 1.1, life: 3, every: .3, onTick(ww, p) { for (const f of foesIn(ww, p.x, p.z, p.r)) slow(ww, f, .5, .6, 'paper'); } });
      } });
    },
  },
  e: {
    name: '第一聲早安', aim: 'self', range: 6.5, free: true, cd: [15, 14, 13, 12], mp: [44, 51, 57, 64], hit: 0, end: 0,
    nums: { 補血: [34, 58, 85, 110] }, plus: { 補血: { ad: .85 } }, text: '大叫一聲把隊友叫醒：解除暈眩和緩速、補一口血、跑快一點。附近的敵人被嚇得變慢。', jobText: '隊友的攻擊也提高。',
    run(world, u, rank) {
      const amount = power(this, '補血', rank, u);
      fx(world, 'corgi.e', u.x, u.z, { u: u.id, r: 6.5 });
      for (const h of alliesIn(world, u.x, u.z, 6.5)) {
        cleanse(h);
        heal(world, u, h, amount);
        buff(world, h, { id: 'morning', mods: { ms: .25, ...(u.job ? { adMul: .1, apMul: .1 } : {}) } }, 3, u);
      }
      for (const f of foesIn(world, u.x, u.z, 6.5)) slow(world, f, .35, 1.5);
    },
  },
  r: {
    name: '吠到沒聲', aim: 'self', range: 7, cd: [80, 70, 60], mp: [100, 120, 140], hit: .2, end: 3.2, mobile: true,
    nums: { 每圈: [26, 52, 80] }, plus: { 每圈: { ad: .65 } }, text: '邊跑邊叫三秒，聲波一圈比一圈大。最後一聲用盡全力，把敵人嚇得往回跑。', jobText: '叫滿四秒半。',
    run(world, u, rank) {
      const damage = power(this, '每圈', rank, u), n = u.job ? 11 : 7;
      for (let i = 0; i < n; i++) after(world, i * .4 + .01, () => howl(world, u, 3 + i * 3.4 / n, damage, false));
      after(world, n * .4 + .15, () => howl(world, u, 7.6, damage * 3, true));
    },
  },
};

// ── 西瓜 ──
export function paw(world, u, x, z, r, damage, seconds, wait, big = 0) {
  fx(world, 'xigua.tell', x, z, { r, wait, big });
  after(world, wait, () => { fx(world, 'xigua.paw', x, z, { r, big }); for (const f of foesIn(world, x, z, r)) { hurt(world, u, f, damage, { ...AD, crit: !!big }); stun(world, f, seconds, u); } });
}
export const xigua = {
  p: {
    name: '朕累了', text: '停在原地一秒半就會躺下來。躺著一樣能打人，而且一直回血、護甲變厚。',
    onTick(world, u) {
      if (u.walked || u.dash || u.push) { u.stillAt = world.tick; unbuff(u, 'lounge'); return; }
      const flat = styleOf(u)?.flat; // 躺平：更快躺下，補的血加倍
      if (world.tick - (u.stillAt ?? 0) < (flat ? 15 : 45)) return;
      buff(world, u, { id: 'lounge', mods: { armor: u.job ? 30 : 18 } }, .4);
      if (world.tick % 15 === 0) heal(world, u, u, stats(u).hp * (u.job ? .017 : .011) * (flat ? 2 : 1), { quiet: true });
    },
  },
  q: {
    name: '御掌', aim: 'point', range: 7, r: 2.3, cd: [7.5, 7, 6.5, 6], mp: [32, 37, 42, 46], hit: .16, end: .34,
    nums: { 傷害: [65, 115, 165, 215] }, plus: { 傷害: { ad: 1.45, hp: .12 } }, text: '抬一隻爪子就夠了。天上掉下一隻巨掌，把底下的敵人拍扁一下。', jobText: '連拍三掌。',
    run(world, u, rank, { x, z, dx, dz }) {
      const damage = power(this, '傷害', rank, u);
      for (let i = 0; i < (u.job ? 3 : 1); i++) { const [ox, oz] = turn(dx, dz, i === 1 ? 1.2 : -1.2); paw(world, u, x + (i ? ox * 2.2 : 0), z + (i ? oz * 2.2 : 0), 2.3, damage * (i ? .6 : 1), .8, .3 + i * .16); }
    },
  },
  w: {
    name: '伸懶腰', aim: 'self', range: 3.6, cd: [13, 12, 11, 10], mp: [36, 41, 47, 52], hit: .12, end: .36,
    nums: { 護盾: [95, 155, 210, 265], 傷害: [43, 70, 95, 120] }, plus: { 護盾: { hp: .15 }, 傷害: { hp: .07 } }, text: '伸一個大懶腰，撞開旁邊的敵人、讓牠們變慢，自己得到護盾。', jobText: '附近的隊友也分到一半護盾。',
    run(world, u, rank) {
      const amount = power(this, '護盾', rank, u), damage = power(this, '傷害', rank, u);
      fx(world, 'xigua.w', u.x, u.z, { u: u.id, r: 3.6 });
      shield(world, u, u, amount, 4.5);
      if (u.job) for (const h of heroesIn(world, u.x, u.z, 5.5)) if (h !== u) shield(world, u, h, amount * .5, 4);
      for (const f of foesIn(world, u.x, u.z, 3.6)) { hurt(world, u, f, damage, AD); shoveFrom(world, f, u.x, u.z, 2.4, .24); slow(world, f, .35, 1.6); }
    },
  },
  e: {
    name: '金龍出巡', aim: 'dir', range: 9, cd: [12, 11.2, 10.4, 9.6], mp: [42, 48, 55, 61], hit: .18, end: .4,
    nums: { 傷害: [36, 70, 105, 140] }, plus: { 傷害: { ad: 1.4 } }, text: '叫金龍往前飛一趟，把路上的敵人全拖到你面前。', jobText: '一次出動兩條。',
    run(world, u, rank, { dx, dz }) {
      const damage = power(this, '傷害', rank, u);
      for (const a of u.job ? [-.3, .3] : [0]) {
        const [x, z] = turn(dx, dz, a);
        shoot(world, u, { k: 'dragon', x: u.x + x, z: u.z + z, vx: x * 15, vz: z * 15, r: 1.35, life: 9 / 15, onHit(w, s, f) { if (s.seen.includes(f.id)) return false; s.seen.push(f.id); hurt(w, u, f, damage, AD); pullTo(w, f, u.x + x * 1.6, u.z + z * 1.6, gap(f, u) - 1.4, .42); return false; } });
      }
    },
  },
  r: {
    name: '雲上萬歲', aim: 'self', range: 6.8, cd: [90, 80, 70], mp: [100, 120, 140], hit: .3, end: .5,
    nums: { 每掌: [95, 175, 255] }, plus: { 每掌: { ad: .85, hp: .07 } }, text: '腳下湧出一片雲海，巨掌一隻接一隻往敵人頭上拍，拍五秒。站在雲裡的隊友比較耐打。', jobText: '最後再壓下一隻超大的。',
    run(world, u, rank) {
      const damage = power(this, '每掌', rank, u), r = 6.8;
      zone(world, u, { k: 'cloudsea', x: u.x, z: u.z, r, life: 5, every: .5, first: .2, n: 0, onTick(w, me) {
        me.n++;
        for (const h of alliesIn(w, me.x, me.z, r)) buff(w, h, { id: 'clouds', mods: { dr: .22 } }, .7);
        const pool = foesIn(w, me.x, me.z, r), a = me.n * 2.4, f = pool[(me.n * 7) % Math.max(1, pool.length)];
        paw(w, u, f ? f.x : me.x + cos(a) * r * .6, f ? f.z : me.z + sin(a) * r * .6, 2.5, damage, .5, .2);
      }, onEnd(w, me) { if (u.job && alive(u)) paw(w, u, me.x, me.z, r, damage * 2, 1.4, .3, 1); } });
    },
  },
};
