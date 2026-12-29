// 服部半藏、孫尚香
import { cos, gap, sin, toward, turn } from '../math.js';
import { after, alive, buff, foesIn, fx, hurt, root, shoot, shoveFrom, slow, stun, unbuff, zone } from '../combat.js';
import { dash } from '../motion.js';
import { settle } from '../map.js';
import { buffOf, stats } from '../stats.js';
import { summon } from '../pets.js';
import { power } from './power.js';

const AD = { kind: 'skill', school: 'ad' };

// ── 服部半藏 ──
// 大手裏劍：從 from 手上飛出去，再飛回他手上，去和回各打一次
export function shuriken(world, u, from, dx, dz, damage, k = 'shuriken') {
  const hits = new Map();
  shoot(world, from, { k, x: from.x + dx * .5, z: from.z + dz * .5, vx: dx * 16, vz: dz * 16, r: .95, life: 3, back: 8.5, onHit(w, shot, f) {
    const leg = shot.home ? 2 : 1;
    if ((hits.get(f.id) ?? 0) >= leg) return false;
    hits.set(f.id, leg); hurt(w, u, f, damage, AD); return false;
  } });
}
export const hanzo = {
  p: {
    name: '殘影', text: '用完招式後，下一下普攻特別痛，影子也會跟著砍旁邊兩個敵人。普攻打剩不到三成血的敵人，一定爆擊。',
    sure: f => f.hp < stats(f).hp * .3,
    onCast(world, u) { buff(world, u, { id: 'shade' }, 5); },
    onBasic(world, u, f) {
      if (!buffOf(u, 'shade')) return;
      unbuff(u, 'shade');
      const n = stats(u).ad * (u.job ? .9 : .6), others = foesIn(world, f.x, f.z, 3.2).filter(o => o !== f).slice(0, u.job ? 4 : 2);
      fx(world, 'hanzo.p', f.x, f.z, { u: u.id });
      hurt(world, u, f, n, { ...AD, crit: true });
      for (const o of others) { fx(world, 'hanzo.p', o.x, o.z, { u: u.id }); hurt(world, u, o, n, AD); }
    },
  },
  q: {
    name: '大手裏劍', aim: 'dir', range: 8.5, cd: [7, 6.5, 6, 5.5], mp: [28, 32, 36, 41], hit: .12, end: .28,
    nums: { 每趟: [22, 40, 58, 75] }, plus: { 每趟: { ad: 1 } }, text: '丟出大手裏劍，飛出去再飛回來，去和回都會打到人。', jobText: '一次丟三把。',
    run(world, u, rank, { dx, dz }) {
      const damage = power(this, '每趟', rank, u);
      for (const a of u.job ? [-.38, 0, .38] : [0]) shuriken(world, u, u, ...turn(dx, dz, a), damage * (a ? .6 : 1));
    },
  },
  w: {
    name: '影遁', aim: 'point', range: 6.8, cd: [12, 11, 10, 9], mp: [38, 44, 49, 55], hit: .03, end: .06,
    nums: { 爆炸: [36, 60, 85, 110] }, plus: { 爆炸: { ad: 1.25 } }, text: '瞬間移到指定地點，敵人暫時看不到你。原地留下的影子一秒後爆炸，把敵人炸暈。', jobText: '隱身久一點，落地處也留一個影子。',
    run(world, u, rank, { x, z }) {
      const damage = power(this, '爆炸', rank, u), spots = [[u.x, u.z]];
      fx(world, 'hanzo.w', u.x, u.z, { u: u.id, x1: x, z1: z });
      [u.x, u.z] = settle(x, z, u.r); u.px = u.x; u.pz = u.z; u.warp = world.tick;
      if (u.job) spots.push([u.x, u.z]);
      buff(world, u, { id: 'stealth', stealth: true, mods: { ms: .2 } }, u.job ? 2.2 : 1.3);
      for (const [sx, sz] of spots) after(world, .9, () => { fx(world, 'hanzo.w2', sx, sz, { r: 2.5 }); for (const f of foesIn(world, sx, sz, 2.5)) { hurt(world, u, f, damage, AD); stun(world, f, .7, u); } });
    },
  },
  e: {
    name: '分身', aim: 'self', range: 4, cd: [16, 15, 14, 13], mp: [48, 55, 62, 70], hit: .12, end: .22,
    nums: { 分身攻擊: [.35, .45, .55, .65] }, unit: { 分身攻擊: '%' }, text: '叫出兩個分身幫忙打六秒。敵人分不出哪個是真的。', jobText: '變成三個。',
    run(world, u, rank) {
      const n = u.job ? 3 : 2, share = power(this, '分身攻擊', rank, u);
      fx(world, 'hanzo.e', u.x, u.z, { u: u.id });
      for (let i = 0; i < n; i++) { const a = i * 6.283 / n + .6; summon(world, u, { type: 'clone', slot: i, look: u.type, x: u.x + cos(a) * 1.5, z: u.z + sin(a) * 1.5, life: 6, base: { hp: stats(u).hp * .332, ad: stats(u).ad * share, as: stats(u).as, ms: 6, range: 2.1, armor: 10 } }); }
    },
  },
  r: {
    name: '影縫', aim: 'point', range: 7.5, r: 5.6, cd: [80, 70, 60], mp: [100, 120, 140], hit: .2, end: .3,
    nums: { 傷害: [75, 145, 215] }, plus: { 傷害: { ad: 1.65 } }, text: '把範圍內的敵人釘在地上，再一個一個砍過去。血剩不多的直接解決，每解決一個，冷卻少三秒。', jobText: '斬殺的門檻變高。',
    run(world, u, rank, { x, z }) {
      const damage = power(this, '傷害', rank, u), marked = foesIn(world, x, z, 5.6).sort((a, b) => b.hp - a.hp || a.id - b.id).slice(0, 12), limit = u.job ? .26 : .18;
      fx(world, 'hanzo.r', x, z, { u: u.id, r: 5.6 });
      for (const f of marked) root(world, f, 1.5, u);
      buff(world, u, { id: 'shadowed', invuln: true, stealth: true, hidden: true, disarm: true }, .3 + marked.length * .09);
      marked.forEach((f, i) => after(world, .25 + i * .09, () => {
        if (!alive(u) || !alive(f)) return;
        const a = i * 2.1;
        [u.x, u.z] = settle(f.x + cos(a) * 1.1, f.z + sin(a) * 1.1, u.r); u.warp = world.tick;
        fx(world, 'hanzo.r1', f.x, f.z, { u: u.id, i, a });
        hurt(world, u, f, damage, { ...AD, crit: true });
        if (alive(f) && !f.boss && f.hp < stats(f).hp * limit) hurt(world, u, f, f.hp + 1, { kind: 'skill', school: 'true', crit: true });
        if (!alive(f)) u.cd.r -= 90;
      }));
      after(world, .32 + marked.length * .09, () => { fx(world, 'hanzo.r2', u.x, u.z, { u: u.id, r: 3 }); for (const f of foesIn(world, u.x, u.z, 3)) hurt(world, u, f, damage * .5, AD); });
    },
  },
};

// ── 孫尚香 ──
const arrow = (world, u, dx, dz, spec) => shoot(world, u, { k: 'arrow', x: u.x + dx * .6, z: u.z + dz * .6, vx: dx * (spec.speed ?? 22), vz: dz * (spec.speed ?? 22), life: (spec.far ?? 9) / (spec.speed ?? 22), ...spec });
export const shangxiang = {
  p: {
    name: '走射', text: '每射三箭，就多射兩支小箭到旁邊的敵人身上（轉職後四支）。射箭時跑得比較快。',
    onShoot(world, u, target) {
      buff(world, u, { id: 'stride', mods: { ms: .1 } }, 1.4);
      if (buffOf(u, 'barrage')) { const [dx, dz] = toward(u.x, u.z, target.x, target.z), n = stats(u).ad * .55; for (const a of [-.16, .16]) { const [x, z] = turn(dx, dz, a); arrow(world, u, x, z, { k: 'arrow2', r: .45, far: 10, onHit: (w, s, f) => { if (s.seen.includes(f.id)) return false; s.seen.push(f.id); hurt(w, u, f, n, { kind: 'item', school: 'ad' }); return false; } }); } }
      if (u.swings % 3) return;
      const others = foesIn(world, u.x, u.z, stats(u).range + 1).filter(f => f !== target).sort((a, b) => gap(a, target) - gap(b, target) || a.id - b.id).slice(0, u.job ? 4 : 2);
      for (const f of others) { const [dx, dz] = toward(u.x, u.z, f.x, f.z); shoot(world, u, { k: 'arrow2', x: u.x + dx * .5, z: u.z + dz * .5, vx: dx * 20, vz: dz * 20, homing: f.id, speed: 20, life: 1.5, onHit: (w, s, o) => { hurt(w, u, o, stats(u).ad * .5, { kind: 'item', school: 'ad' }); return true; } }); }
    },
  },
  q: {
    name: '翻身箭', aim: 'dir', range: 4, cd: [6, 5.5, 5, 4.5], mp: [26, 30, 34, 38], hit: .02, end: .05,
    nums: { 傷害: [32, 60, 90, 115] }, plus: { 傷害: { ad: 1.6 } }, text: '往滑鼠方向翻身，落地時朝最近的敵人射出一支穿透箭。', jobText: '翻兩個跟斗射兩箭。',
    run(world, u, rank, { x, z }) {
      const damage = power(this, '傷害', rank, u);
      const release = () => {
        const f = foesIn(world, u.x, u.z, 11).sort((a, b) => gap(a, u) - gap(b, u) || a.id - b.id)[0], [dx, dz] = f ? toward(u.x, u.z, f.x, f.z) : [u.fx, u.fz];
        fx(world, 'shang.q2', u.x, u.z, { u: u.id, dx, dz });
        arrow(world, u, dx, dz, { k: 'pierce', r: .85, far: 12, speed: 26, onHit: (w, s, o) => { if (s.seen.includes(o.id)) return false; s.seen.push(o.id); hurt(w, u, o, damage, AD); return false; } });
        if (Math.abs(dx) > .12) u.side = dx > 0 ? 1 : -1;
      };
      fx(world, 'shang.q', u.x, u.z, { u: u.id, x1: x, z1: z });
      dash(world, u, x, z, .3, { clip: 'roll', high: 1.1, ease: 'out', end() { release(); if (u.job) after(world, .16, () => alive(u) && release()); } });
    },
  },
  w: {
    name: '火箭雨', aim: 'point', range: 9.5, r: 3.3, cd: [12, 11.3, 10.6, 10], mp: [44, 51, 57, 64], hit: .2, end: .36,
    nums: { 每波: [9, 15, 22, 30] }, plus: { 每波: { ad: .4 } }, text: '往指定地點下一陣火箭雨，敵人受傷又跑不快。', jobText: '範圍更大，落完地上還會燒一下。',
    run(world, u, rank, { x, z }) {
      const damage = power(this, '每波', rank, u), r = u.job ? 4.2 : 3.3;
      zone(world, u, { k: 'arrowrain', x, z, r, life: u.job ? 3.6 : 2.6, every: .25, first: .35, onTick(w, me) { for (const f of foesIn(w, x, z, r)) { hurt(w, u, f, damage, AD); slow(w, f, .3, .6, 'arrowrain'); } } });
    },
  },
  e: {
    name: '扇射', aim: 'dir', range: 7.5, cd: [9, 8.5, 8, 7.5], mp: [34, 39, 44, 49], hit: .12, end: .3,
    nums: { 每箭: [20, 36, 52, 70] }, plus: { 每箭: { ad: .85 } }, text: '一次射出七支箭，散成扇形。靠近的敵人會被射退。', jobText: '變成十一支。',
    run(world, u, rank, { dx, dz }) {
      const n = u.job ? 11 : 7, damage = power(this, '每箭', rank, u), hits = new Map();
      fx(world, 'shang.e', u.x, u.z, { u: u.id, dx, dz });
      for (let i = 0; i < n; i++) {
        const [x, z] = turn(dx, dz, (i - (n - 1) / 2) * .13);
        arrow(world, u, x, z, { k: 'arrow2', r: .55, far: 8, onHit(w, s, f) {
          const c = hits.get(f.id) ?? 0; hits.set(f.id, c + 1);
          hurt(w, u, f, damage * (c ? .45 : 1), AD);
          if (!c && gap(u, f) < 4) shoveFrom(w, f, u.x, u.z, 1.8, .2);
          return true;
        } });
      }
    },
  },
  r: {
    name: '連弩', aim: 'self', range: 9, cd: [75, 65, 55], mp: [100, 120, 140], hit: .15, end: .25,
    nums: { 攻速: [.7, .9, 1.1] }, unit: { 攻速: '%' }, text: '七秒內攻速大增、射得更遠，每一箭旁邊再多兩支會穿透的箭。', jobText: '持續十秒。',
    run(world, u, rank) {
      fx(world, 'shang.r', u.x, u.z, { u: u.id });
      buff(world, u, { id: 'barrage', mods: { as: power(this, '攻速', rank, u), range: 1.6, ms: .1 } }, u.job ? 10 : 7);
    },
  },
};
