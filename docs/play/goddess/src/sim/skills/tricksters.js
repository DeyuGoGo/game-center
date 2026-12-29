// 米菈、諸葛亮
import { gap, len, random, sin, cos, toSegment, toward, turn } from '../math.js';
import { alive, buff, foesIn, fx, hurt, pullTo, root, shoot, shove, slow, stun, zone } from '../combat.js';
import { settle } from '../map.js';
import { stats } from '../stats.js';
import { gainGold } from '../rewards.js';
import { power } from './power.js';

const AP = { kind: 'skill', school: 'ap' };

// ── 米菈 ──
export const lucky = (world, u, f, damage) => { const win = random(world) < (u.job ? .3 : .22); hurt(world, u, f, damage * (win ? 1.7 : 1), { ...AP, crit: win }); };
export const mira = {
  p: {
    name: '手氣', text: '招式有 22% 機率開到大牌，傷害多七成。打倒敵人也有 22% 機率多拿 6 塊錢。轉職後機率更高，錢也更多。',
    onKill(world, u) { if (random(world) < (u.job ? .35 : .22)) { gainGold(world, u, u.job ? 10 : 6); fx(world, 'mira.p', u.x, u.z, { u: u.id }); } },
  },
  q: {
    name: '飛牌', aim: 'dir', range: 8.5, cd: [5, 4.7, 4.4, 4], mp: [30, 34, 39, 44], hit: .16, end: .34,
    nums: { 每張: [24, 30, 38, 46] }, plus: { 每張: { ap: .5 } }, text: '一次甩出五張牌。打到人之後，牌會再彈到旁邊另一個敵人。', jobText: '變成七張，而且彈兩次。',
    run(world, u, rank, { dx, dz }) {
      const n = u.job ? 7 : 5, damage = power(this, '每張', rank, u);
      fx(world, 'mira.q', u.x, u.z, { u: u.id, dx, dz });
      for (let i = 0; i < n; i++) {
        const [x, z] = turn(dx, dz, (i - (n - 1) / 2) * .15);
        const hop = left => (w, s, f) => {
          if (s.from === f.id) return false;
          lucky(w, u, f, damage * (left === (u.job ? 2 : 1) ? 1 : .6));
          const next = left > 0 && foesIn(w, f.x, f.z, 4.2).filter(o => o !== f).sort((a, b) => gap(a, f) - gap(b, f) || a.id - b.id)[i % 2] ;
          if (next) { const [hx, hz] = toward(f.x, f.z, next.x, next.z); shoot(w, u, { k: 'card', x: f.x, z: f.z, vx: hx * 17, vz: hz * 17, homing: next.id, speed: 17, life: 1, from: f.id, onHit: hop(left - 1) }); }
          return true;
        };
        shoot(world, u, { k: 'card', x: u.x + x * .5, z: u.z + z * .5, vx: x * 19, vz: z * 19, r: .5, life: 8.5 / 19, onHit: hop(u.job ? 2 : 1) });
      }
    },
  },
  w: {
    name: '蓋牌', aim: 'point', range: 8.5, r: 2.6, cd: [10, 9.4, 8.7, 8], mp: [42, 48, 55, 61], hit: .16, end: .32,
    nums: { 每張: [40, 56, 70, 85] }, plus: { 每張: { ap: .9 } }, text: '在地上蓋三張牌，敵人踩到就翻開爆炸，並且被定住一下。', jobText: '蓋五張。',
    run(world, u, rank, { x, z }) {
      const n = u.job ? 5 : 3, damage = power(this, '每張', rank, u);
      fx(world, 'mira.w', x, z, { u: u.id });
      for (let i = 0; i < n; i++) {
        const a = i * 6.2832 / n - 1.57, [cx, cz] = settle(x + cos(a) * 1.7, z + sin(a) * 1.7, .3);
        zone(world, u, { k: 'trapcard', x: cx, z: cz, r: 1.25, life: 20, every: .1, first: .5, i, onTick(w, me) {
          if (!foesIn(w, cx, cz, 1.1).length) return;
          me.until = w.tick;
          fx(w, 'mira.w2', cx, cz, { r: 2.1, i });
          for (const f of foesIn(w, cx, cz, 2.1)) { lucky(w, u, f, damage); root(w, f, .8, u); }
        } });
      }
    },
  },
  e: {
    name: '換位', aim: 'point', range: 7.2, cd: [13, 12, 11, 10], mp: [44, 51, 57, 64], hit: .05, end: .1,
    nums: { 傷害: [40, 56, 70, 90] }, plus: { 傷害: { ap: .85 } }, text: '瞬間換到另一個位子，兩邊都會炸開一堆牌，打傷敵人並讓他們變慢。', jobText: '中途經過的敵人也會被牌掃到。',
    run(world, u, rank, { x, z }) {
      const damage = power(this, '傷害', rank, u), ox = u.x, oz = u.z;
      [u.x, u.z] = settle(x, z, u.r); u.warp = world.tick;
      fx(world, 'mira.e', ox, oz, { u: u.id, x1: u.x, z1: u.z, r: 2.6 });
      const seen = new Set(), burst = (bx, bz, r) => { for (const f of foesIn(world, bx, bz, r)) if (!seen.has(f.id)) { seen.add(f.id); lucky(world, u, f, damage); slow(world, f, .4, 1.6); } };
      burst(ox, oz, 2.6); burst(u.x, u.z, 2.6);
      if (u.job) for (const f of world.foes) if (alive(f) && !seen.has(f.id) && toSegment(f.x, f.z, ox, oz, u.x, u.z) < 1.1 + f.r) { lucky(world, u, f, damage); }
    },
  },
  r: {
    name: '收盤鐘', aim: 'point', range: 9.5, r: 5.6, cd: [85, 75, 65], mp: [110, 132, 154], hit: .4, end: .7,
    nums: { 每響: [46, 80, 120] }, plus: { 每響: { ap: .75 } }, text: '一口大金鐘掉下來敲三響，第一響把敵人敲暈。第三響最痛：鐘響期間敵人掉了多少血，就再多扣三成五（頭目減半）。', jobText: '第三響改成多扣五成。',
    run(world, u, rank, { x, z }) {
      const damage = power(this, '每響', rank, u), before = new Map();
      zone(world, u, { k: 'bell', x, z, r: 5.6, life: 2.5, every: .8, first: .45, n: 0, onTick(w, me) {
        me.n++;
        fx(w, 'mira.r', x, z, { r: 5.6, n: me.n });
        for (const f of foesIn(w, x, z, 5.6)) {
          if (!before.has(f.id)) before.set(f.id, f.hp);
          if (me.n === 1) stun(w, f, 1.1, u); else slow(w, f, .45, 1);
          const owed = me.n === 3 ? Math.max(0, before.get(f.id) - f.hp) * (u.job ? .5 : .35) * (f.boss ? .5 : 1) : 0;
          hurt(w, u, f, damage + owed, { ...AP, crit: me.n === 3 });
        }
      } });
    },
  },
};

// ── 諸葛亮 ──
const clever = (world, u, count) => { if (count >= 3) for (const key of ['q', 'w', 'e', 'r']) u.cd[key] -= u.job ? 45 : 30; };
export const zhuge = {
  p: {
    name: '神機妙算', text: '一招打中三個以上的敵人，其他招式的冷卻都少一秒（轉職後 1.5 秒）。',
  },
  q: {
    name: '風刃', aim: 'dir', range: 10, cd: [5.5, 5, 4.5, 4], mp: [32, 37, 42, 46], hit: .18, end: .36,
    nums: { 傷害: [48, 65, 85, 100] }, plus: { 傷害: { ap: 1.05 } }, text: '搧出一道風刃，一路切過去並把敵人吹退。', jobText: '變成三道。',
    run(world, u, rank, { dx, dz }) {
      const damage = power(this, '傷害', rank, u);
      let count = 0;
      for (const a of u.job ? [-.24, 0, .24] : [0]) {
        const [x, z] = turn(dx, dz, a);
        shoot(world, u, { k: 'gust', x: u.x + x * .6, z: u.z + z * .6, vx: x * 15, vz: z * 15, r: 1.35, life: 10 / 15, onHit(w, s, f) { if (s.seen.includes(f.id)) return false; s.seen.push(f.id); hurt(w, u, f, damage * (a ? .55 : 1), AP); shove(w, f, x, z, 1.4, .2); if (++count === 3) clever(w, u, 3); return false; } });
      }
    },
  },
  w: {
    name: '八卦陣', aim: 'point', range: 9, r: 3.6, cd: [14, 13, 12, 11], mp: [52, 60, 68, 75], hit: .22, end: .4,
    nums: { 每半秒: [18, 24, 30, 34] }, plus: { 每半秒: { ap: .35 } }, text: '在地上畫八卦陣。踩進去的敵人走不出來，還會一直受傷。', jobText: '陣更大、更久。',
    run(world, u, rank, { x, z }) {
      const r = u.job ? 4.5 : 3.6, damage = power(this, '每半秒', rank, u), held = new Set();
      let first = true;
      zone(world, u, { k: 'bagua', x, z, r, life: u.job ? 5.2 : 4.2, every: .5, first: .3, onTick(w) {
        const hits = foesIn(w, x, z, r);
        if (first) { clever(w, u, hits.length); first = false; }
        for (const f of hits) { held.add(f.id); hurt(w, u, f, damage, AP); slow(w, f, .45, .7, 'bagua'); }
      }, onStep(w) {
        for (const f of w.foes) { if (!held.has(f.id) || f.boss || f.fixed || !alive(f)) continue; const d = len(f.x - x, f.z - z); if (d > r - .2 && d < r + 1.6) { f.x = x + (f.x - x) / d * (r - .2); f.z = z + (f.z - z) / d * (r - .2); } }
      } });
    },
  },
  e: {
    name: '空城計', aim: 'point', range: 8, r: 4.6, cd: [16, 15, 14, 13], mp: [48, 55, 62, 70], hit: .24, end: .42,
    nums: { 傷害: [35, 55, 75, 95], 不能動: [1.2, 1.5, 1.8, 2.1] }, plus: { 傷害: { ap: .7 } }, unit: { 不能動: '秒' }, text: '嚇住範圍內的敵人，一兩秒不敢動，護甲和魔抗也變低。', jobText: '回神之後還會慌慌張張往回跑。',
    run(world, u, rank, { x, z }) {
      const seconds = power(this, '不能動', rank, u), damage = power(this, '傷害', rank, u), hits = foesIn(world, x, z, 4.6);
      fx(world, 'zhuge.e', x, z, { u: u.id, r: 4.6 });
      clever(world, u, hits.length);
      for (const f of hits) {
        hurt(world, u, f, damage, AP);
        buff(world, f, { id: 'doubt', confuse: true, stun: true, onEnd: u.job ? (w, me) => { if (!me.boss) buff(w, me, { id: 'panic', panic: true, mods: { ms: .1 } }, 1.4); } : null }, seconds, u);
        buff(world, f, { id: 'open', mods: { armor: -14, mr: -14 } }, 4.5, u);
      }
    },
  },
  r: {
    name: '借東風', aim: 'dir', range: 12, cd: [85, 75, 65], mp: [120, 144, 168], hit: .4, end: .66,
    nums: { 每秒四次: [24, 42, 58] }, plus: { 每秒四次: { ap: .3 } }, text: '叫來一道龍捲風慢慢往前走，附近的敵人全被捲進去。', jobText: '風裡帶火，被捲過的敵人會繼續燒。',
    run(world, u, rank, { dx, dz }) {
      const damage = power(this, '每秒四次', rank, u);
      zone(world, u, { k: 'tornado', x: u.x + dx * 2, z: u.z + dz * 2, r: 2.7, life: u.job ? 6 : 5, every: .25, first: .2, fire: u.job, onStep(w, me) { me.x += dx * .085; me.z += dz * .085; }, onTick(w, me) {
        const near = foesIn(w, me.x, me.z, 5.4);
        if (w.tick - me.born < 8) clever(w, u, near.length);
        for (const f of near) {
          pullTo(w, f, me.x, me.z, .75, .2);
          if (gap(f, me) < 2.7 + f.r) { hurt(w, u, f, damage, AP); if (u.job) buff(w, f, { id: 'burn', dot: 30 + stats(u).ap * .2 }, 2.5, u); }
        }
      } });
    },
  },
};
