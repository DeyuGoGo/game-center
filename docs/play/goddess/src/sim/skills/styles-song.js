// 流派：宙斯、紫宮露娜
import { gap, near, toward } from '../math.js';
import { after, alive, alliesIn, buff, emit, fire, foesIn, fx, heal, hurt, pool, shoot, shove, unbuff, unitOf, worth } from '../combat.js';
import { strikeNow } from '../basic.js';
import { buffOf, stats } from '../stats.js';
import { skillOf } from '../styles.js';
import { power } from './power.js';
import { tune } from './voices.js';

const swung = (world, u, target, crit) => emit(world, { t: 'swing', u: u.id, b: target.id, crit });

// ── 宙斯 ──
export const AURA = 3.8; // 雷霆附體的時候，離身上多近會被電到
// 每一下普攻都從身上往外放電：沒被閃電跳到的，靠近就電
function discharge(world, u, blow, hits) {
  const close = foesIn(world, u.x, u.z, AURA).filter(f => !hits.includes(f)); fx(world, 'thunder.burst', u.x, u.z, { u: u.id, r: AURA, to: close.slice(0, 8).map(f => [f.x, f.z]) });
  for (const f of close) blow.graze(f, 1.1);
}
const thunder = {
  id: 'thunder', name: '雷神', line: '普攻就是閃電，自己會跳',
  text: '普攻變成閃電，一放就中，再跳到旁邊兩個敵人。每三下，天上多劈一道落雷。', jobText: '多跳兩個人。', school: 'ap', scale: { ad: .6, ap: .4 }, wind: .15, meter: u => [u.swings % 3 / 2, 2, u.swings % 3 === 2],
  nums: { 落雷: [30, 70] }, plus: { 落雷: { ap: .6 } }, build: ['whip', 'boots', 'bomb', 'stormlyre', 'siege', 'staff', 'sagestaff', 'angelwing'], reads: ['haste', 'magic', 'life'], order: 'qwe',
  strike(world, u, target, blow) {
    const jumps = u.job ? 4 : 2, hits = [target]; swung(world, u, target, blow.crit);
    for (let i = 0; i < jumps; i++) { const from = hits.at(-1), next = foesIn(world, from.x, from.z, 4.2).filter(o => !hits.includes(o)).sort((a, b) => gap(a, from) - gap(b, from) || a.id - b.id)[0]; if (!next) break; hits.push(next); }
    fx(world, 'thunder.arc', u.x, u.z, { u: u.id, path: [[u.x, u.z], ...hits.map(f => [f.x, f.z])] }); const { x, z } = target;
    hits.forEach((f, i) => { if (i) blow.graze(f, .7); else blow.land(f); }); if (buffOf(u, 'possessed')) discharge(world, u, blow, hits); if (u.swings % 3) return;
    after(world, .1, () => { fx(world, 'thunder.bolt', x, z, { u: u.id, r: 1.8 }); for (const f of foesIn(world, x, z, 1.8)) hurt(world, u, f, power(thunder, '落雷', u.job ? 2 : 1, u), { kind: 'basic', school: 'ap' }); });
  },
  skills: { q: {
    name: '雷霆附體', aim: 'self', range: 6.3, free: true, cd: [13, 12, 11, 10], mp: [40, 46, 52, 58], hit: 0, end: 0,
    nums: { 攻速: [.5, .65, .8, .95] }, unit: { 攻速: '%' }, text: '五秒內普攻變很快，跑得快又耐打，而且每一下都會電到身邊所有的敵人。衝進怪堆裡最划算。', jobText: '變成七秒。',
    run(world, u, rank) { fx(world, 'thunder.q', u.x, u.z, { u: u.id }); buff(world, u, { id: 'possessed', mods: { as: power(this, '攻速', rank, u), dr: .35, ms: .2 } }, u.job ? 7 : 5, u); strikeNow(world, u, 1); },
    bot: (world, u) => worth(foesIn(world, u.x, u.z, AURA)) >= 3,
  } },
};
const FURY = [3, 2]; // 放幾招之後，下一招放兩次
const twice = {
  id: 'twice', name: '神怒', line: '放三招，下一招劈兩次',
  text: '每放三次招式，下一招會自己再放一次。', jobText: '變成每放兩次。', order: 'qwe', meter: u => { const ready = !!buffOf(u, 'wrathful'), need = FURY[u.job ? 1 : 0]; return [ready ? 1 : u.fury / need, need, ready]; },
  on: { onCast(world, u, key, at) {
    if (!buffOf(u, 'wrathful')) { u.fury++; const need = FURY[u.job ? 1 : 0], ready = u.fury >= need; if (ready) { u.fury = 0; buff(world, u, { id: 'wrathful' }, 40, u); fx(world, 'twice.ready', u.x, u.z, { u: u.id }); } return; }
    unbuff(u, 'wrathful'); const rank = u.ranks[key], skill = skillOf(u, key); fx(world, 'twice.cast', u.x, u.z, { u: u.id });
    after(world, .4, w => { if (!alive(u)) return; fx(w, 'twice.echo', u.x, u.z, { u: u.id }); skill.run(w, u, rank, at); });
  } },
};
export const zeus = [thunder, twice];

// ── 紫宮露娜 ──
const lowest = (world, u, r) => alliesIn(world, u.x, u.z, r).filter(h => h.kind === 'hero' && h.hp < stats(h).hp).sort((a, b) => a.hp / stats(a).hp - b.hp / stats(b).hp || a.id - b.id)[0];
const rock = {
  id: 'rock', name: '搖滾', line: '普攻是音波，打越多補越多',
  text: '普攻變成音波，打穿一直線。打中越多敵人，幫血最少的隊友補越多。每四拍一個重拍，把敵人推開，附近隊友全部補血。放完招式，下一下一定是重拍。', jobText: '重拍打得更寬。', school: 'ap', scale: { ad: .6, ap: .36 }, range: 6, meter: u => [u.swings % 4 / 3, 3, u.swings % 4 === 3],
  nums: { 每個補: [6, 14], 重拍補: [18, 40] }, plus: { 每個補: { ap: .07 }, 重拍補: { ap: .2 } }, build: ['harp', 'boots', 'whip', 'stormlyre', 'bomb', 'angelwing', 'siege', 'sagestaff'], reads: ['haste', 'magic', 'life'], order: 'qwe',
  on: { onCast(world, u) { u.swings += 3 - u.swings % 4; } },
  strike(world, u, target, blow) {
    const g = u.job ? 2 : 1, beat = u.swings % 4 === 0, wide = !!buffOf(u, 'solo'), [dx, dz] = toward(u.x, u.z, target.x, target.z, u.fx, u.fz), r = .85 + (wide ? .55 : 0) + (beat ? .3 * g : 0), k = beat ? 1.5 : 1, amount = power(rock, '每個補', g, u);
    fire(world, u, 'onShoot', target, blow.crit); fx(world, 'rock.riff', u.x, u.z, { u: u.id, dx, dz, beat, r, i: u.swings % 4 });
    shoot(world, u, { k: 'riff', x: u.x + dx * .6, z: u.z + dz * .6, vx: dx * 19, vz: dz * 19, r, beat, life: 7.6 / 19, basic: true, onHit(w, s, f) {
      if (s.seen.includes(f.id)) return false; s.seen.push(f.id); if (s.seen.length === 1) blow.land(f, k); else blow.graze(f, k * .75);
      if (beat) shove(w, f, dx, dz, 1.2, .16); const mate = lowest(w, u, 8.5); if (mate) heal(w, u, mate, amount, { quiet: true }); return false;
    } });
    if (beat) for (const h of alliesIn(world, u.x, u.z, 7)) { heal(world, u, h, power(rock, '重拍補', g, u)); fx(world, 'luna.p', h.x, h.z, { u: h.id }); }
  },
  skills: { q: {
    name: '獨奏', aim: 'self', range: 6, free: true, cd: [12, 11, 10, 9], mp: [36, 41, 47, 52], hit: 0, end: 0,
    nums: { 攻速: [.55, .7, .85, 1] }, unit: { 攻速: '%' }, text: '四秒內普攻變很快，音波變寬。', jobText: '變成六秒。',
    run(world, u, rank) { fx(world, 'rock.q', u.x, u.z, { u: u.id }); buff(world, u, { id: 'solo', mods: { as: power(this, '攻速', rank, u) } }, u.job ? 6 : 4, u); strikeNow(world, u, 1); },
    bot: (world, u) => worth(foesIn(world, u.x, u.z, 7)) >= 2,
  } },
};
const ENCORE = { hops: [8, 10], cap: .12, back: 9 }; // 彈幾下；護盾最厚是最大生命的幾成；轉職後每彈一下，其他招少等幾拍
const reprise = {
  id: 'reprise', name: '安可', line: '音符彈更多下，補滿變護盾',
  text: '安可曲多彈三下。補滿了還多的，變成護盾。', jobText: '每彈一下，其他招式的冷卻都少一點。', order: 'wqe',
  on: { onSpill(world, u, h, n) { if (h.kind === 'hero') pool(world, u, h, n, stats(h).hp * ENCORE.cap); } },
  skills: { w: {
    name: '安可再安可', aim: 'ally', range: 9, cd: [9, 8.5, 8, 7.5], mp: [48, 55, 62, 70], hit: .16, end: .34,
    nums: { 補血: [50, 70, 92, 112] }, plus: { 補血: { ap: .75 } }, text: '一顆音符在隊友之間彈八下，彈到誰就補誰，第一個補兩倍。補滿了還多的變成護盾。飄到女神那邊，她會睡得更熟。', jobText: '變成十下。每彈一下，其他招式的冷卻都少一點。',
    run(world, u, rank, { ally }) {
      const amount = power(this, '補血', rank, u);
      const go = (from, to, left, last) => {
        if (!to) return; fx(world, 'luna.w', from.x, from.z, { u: u.id, x1: to.x, z1: to.z, b: to.id });
        after(world, .22, () => {
          if (to.kind === 'goddess') heal(world, u, to, amount * .4); else if (alive(to)) tune(world, u, to, amount * (last ? .85 : 2)); // 第一個補兩倍，先給誰就看你
          fx(world, 'reprise.hop', to.x, to.z, { u: to.id, n: ENCORE.hops[u.job ? 1 : 0] - left }); if (u.job) for (const k of ['q', 'e', 'r']) u.cd[k] -= ENCORE.back; if (left <= 1) return;
          const mates = [...world.heroes.filter(h => alive(h) && h !== to && near(h, to.x, to.z, 9)), ...(near(world.goddess, to.x, to.z, 11) && to !== world.goddess ? [world.goddess] : [])];
          go(to, mates.sort((a, b) => a.hp / stats(a).hp - b.hp / stats(b).hp || a.id - b.id)[0] ?? (to === u ? null : u), left - 1, to);
        });
      };
      go(u, unitOf(world, ally) ?? u, ENCORE.hops[u.job ? 1 : 0], null);
    },
  } },
};
export const luna = [rock, reprise];
