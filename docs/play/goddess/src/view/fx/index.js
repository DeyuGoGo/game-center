// 特效總表：規則送來的代號 → 要放哪一個效果。
import { Kit, LEAVE } from './kit.js';
import { COMMON } from './common.js';
import { FOE } from './foes.js';
import { LUBU } from './lubu.js';
import { CORGI } from './corgi.js';
import { ZHAOYUN } from './zhaoyun.js';
import { NOBUNAGA } from './nobunaga.js';
import { HANZO } from './hanzo.js';
import { SHANGXIANG } from './shangxiang.js';
import { MIRA } from './mira.js';
import { ZHUGE } from './zhuge.js';
import { ZEUS } from './zeus.js';
import { LUNA } from './luna.js';
import { RENBALING } from './renbaling.js';
import { XIGUA } from './xigua.js';
import { ITEMS } from './items.js';
import { BOSSES } from './bosses.js';
import { BRAWL } from './styles-brawl.js';
import { BLADE } from './styles-blade.js';
import { SHOOT, burning } from './styles-shoot.js';
import { SONG } from './styles-song.js';
import { STYLE } from '../../sim/styles.js';

const BOOKS = { lubu: LUBU, corgi: CORGI, zhaoyun: ZHAOYUN, nobunaga: NOBUNAGA, hanzo: HANZO, shangxiang: SHANGXIANG, mira: MIRA, zhuge: ZHUGE, zeus: ZEUS, luna: LUNA, renbaling: RENBALING, xigua: XIGUA };
// 流派的特效：沒寫到的（普攻、命中、代表色）照原本那位的
const PATHS = { ...BRAWL, ...BLADE, ...SHOOT, ...SONG }, STYLED = Object.fromEntries(Object.entries(PATHS).map(([id, book]) => [id, { ...BOOKS[STYLE[id].hero], ...book }]));
const ALL = [COMMON, FOE, ITEMS, BOSSES, ...Object.values(BOOKS), ...Object.values(PATHS)], join = key => Object.assign({}, ...ALL.map(b => b[key]));
const FXS = join('fx'), SHOTS = join('shots'), ZONES = join('zones');
const mix = (a, b, k) => a + (b - a) * k, missing = new Set(), CROWD = 4, MATES = { few: .56, many: .42 }, HUSH = .8, KINDS = new Set(['hero', 'foe', 'pet']);
const lookUp = (table, key) => { const it = table[key]; if (!it && !missing.has(key)) { missing.add(key); console.warn('還沒做的特效：' + key); } return it; };

export class FxBook {
  constructor(view) { this.view = view; this.kit = new Kit(view); this.shots = new Map(); this.zones = new Map(); this.hush = 1; }
  of(u) { return STYLED[u?.style] ?? BOOKS[u?.look ?? u?.type] ?? (u?.kind === 'foe' ? FOE : COMMON); }
  // 隊友的特效調淡，人多時更淡，才不會八個人的光疊成一片白、找不到自己
  gain(u) { const { me, sim } = this.view, { aside } = this.kit; if (!u || u.kind === 'foe') return aside; return aside * (u === me || u.owner === me?.id ? 1 : sim?.heroes.length > CROWD ? MATES.many : MATES.few) * this.hush; } // 地上有紅圈時大家都再暗一點；女神的手快拍下來時全部讓開
  // icy：這條流派的光全部換成藍白電光（vfx.js）
  by(u, run, k = 1) { const { kit, view: { vfx } } = this, { gain, icy } = vfx; vfx.gain = this.gain(u) * k; vfx.icy = !!this.of(u).icy; kit.skill = true; run(); kit.skill = false; Object.assign(vfx, { gain, icy }); }
  // 有些事件沒寫是誰放的：看代號開頭是哪個角色
  owner({ u, k }) { const { sim } = this.view, name = k.split('.')[0]; return u === undefined ? sim.heroes.find(h => h.type.startsWith(name)) : sim.byId[u]; }
  // 找不到放招的人（剛接回連線、已經離場）就用事件裡的位置代替
  play(e) {
    const u = this.view.sim.byId[e.u], who = u && KINDS.has(u.kind) && (!u.gone || this.view.actors.map.has(u.id)) ? this.view.actors.get(u) : { x: e.x, z: e.z, y: 0, lift: 0, size: 2, u: { fx: e.dx ?? 1, fz: e.dz ?? 0 } };
    this.by(this.owner(e), () => lookUp(FXS, e.k)?.(this.kit, e, who));
  }
  poof(a) { COMMON.poof(this.kit, a); }
  gone(a) { this.by(a.u, () => this.of(a.u).gone?.(this.kit, a)); } // 分身散掉

  // 每一拍記下位置，畫的時候補在中間
  tick(sim) {
    for (const s of sim.shots) {
      const m = this.shots.get(s.id);
      if (m) { m.x0 = m.x1; m.z0 = m.z1; m.x1 = s.x; m.z1 = s.z; m.dx = s.dx ?? m.dx; m.dz = s.dz ?? m.dz; m.homing = s.homing; }
      else this.shots.set(s.id, this.flying(s));
    }
    const live = new Set(sim.shots.map(s => s.id)); for (const id of this.shots.keys()) if (!live.has(id)) this.shots.delete(id);
    for (const z of sim.zones) { // t 跟著規則的時間走：卡住一下或剛接回連線時，快結束的東西才會照樣淡掉
      const m = this.zones.get(z.id), t = (sim.tick - z.born) / 30;
      if (m) { m.x1 = z.x; m.z1 = z.z; m.t = Math.max(m.t, t - .1); } else this.zones.set(z.id, { id: z.id, k: z.k, x: z.x, z: z.z, x1: z.x, z1: z.z, r: z.r, t: t > .2 ? t : 0, life: (z.until - z.born) / 30, src: z.src, follow: z.follow, job: sim.byId[z.src]?.job, ends: z.x0 === undefined ? null : [z.x0, z.z0, z.x1, z.z1] });
    }
    const kept = new Set(sim.zones.map(z => z.id)); for (const m of this.zones.values()) if (!kept.has(m.id)) m.out ??= 0; // 時間到了先留一下，慢慢淡掉
  }
  // 一局結束：飛到一半的停住，留在場上的淡掉
  leave() { this.kit.leave(); for (const m of this.zones.values()) m.out ??= 0; for (const m of this.shots.values()) { m.out ??= 0; m.x0 = m.x1 = m.x; m.z0 = m.z1 = m.z; } }
  // 還剩多濃：1 是正常，正在淡掉的慢慢變 0。淡完就收掉
  left(list, m, dt) { if (m.out === undefined) return 1; if ((m.out += dt) < LEAVE) return 1 - m.out / LEAVE; list.delete(m.id); return 0; }
  flying(s) {
    const kit = this.kit, view = this.view, src = view.actors.map.get(s.src), born = src ? [src.x + s.dx * .4, src.z + s.dz * .4] : [s.x, s.z];
    const m = { id: s.id, k0: s.k, k: 0, src: s.src, x: born[0], z: born[1], x0: born[0], z0: born[1], x1: s.x, z1: s.z, dx: s.dx ?? 1, dz: s.dz ?? 0, t: 0, life: (s.until - s.born) / 30, big: s.big, homing: s.homing, crit: s.crit, r: s.r, suit: s.suit, beat: s.beat, from: born, gap: 0,
      trail(code, color, size, life, alpha = .7) {
        if (m.gap > 0) return; m.gap = .016; const p = kit.at(m.x, m.z, m.h ?? 1.1, .9); if (code === 'lick') { m.gap = .024; kit.lick(p.x, p.y, p.z, { size: [size, size * .25], color, life, alpha, vy: .2, rot: kit.aim(m.dx, m.dz) + Math.PI / 2 + (Math.random() - .5) * .8 }); return; }
        kit.vfx.add({ look: code, x: p.x, y: p.y, z: p.z, rot: Math.random() * 6, size: [size, size * .2], color, alpha, life });
      },
      solid(sheet, cell, size, h, turn) { m.h = h; view.cast.troupes[sheet]?.put(cell, { x: m.x, y: h - size * .42, z: m.z, size, turn, breath: -1 }); view.marks.put(0, m.x, 0, m.z, size * .4, size * .26, 0, [0, 0, .02], .5); } };
    return m;
  }
  draw(dt, alpha, sim) {
    this.hush += ((sim.tells.length ? HUSH : 1) - this.hush) * (1 - Math.exp(-dt * 8));
    for (const m of this.shots.values()) {
      const k = this.left(this.shots, m, dt); if (!k) continue; m.t += dt; m.gap -= dt; m.x = mix(m.x0, m.x1, alpha); m.z = mix(m.z0, m.z1, alpha);
      const aim = sim.byId[m.homing], done = Math.hypot(m.x - m.from[0], m.z - m.from[1]), left = aim ? Math.hypot(aim.x - m.x, aim.z - m.z) : 0;
      m.k = aim ? done / (done + left + .001) : Math.min(1, m.t / m.life);
      this.by(sim.byId[m.src], () => lookUp(SHOTS, m.k0)?.draw(this.kit, m, dt), k);
    }
    for (const z of this.zones.values()) { const k = this.left(this.zones, z, dt); if (!k) continue; z.t = z.out === undefined ? z.t + dt : Math.min(z.life, z.t + dt); z.x = mix(z.x, z.x1, .5); z.z = mix(z.z, z.z1, .5); this.by(sim.byId[z.src], () => ZONES[z.k]?.(this.kit, z, dt), k); }
    this.auras(sim, dt); this.kit.step(dt);
  }
  // 流派一直掛在身上的樣子：飄在旁邊的兵器、手上的牌、存起來的力氣。著火的敵人也在這裡畫
  auras(sim, dt) {
    if (this.view.finale) return;
    for (const a of this.view.actors.map.values()) {
      const { u } = a; if (a.dead || u.gone || !u.buffs || u.buffs.some(b => b.hidden)) continue;
      if (u.kind === 'foe') { if (u.buffs.some(b => b.id === 'ablaze')) this.by(u, () => burning(this.kit, a, dt)); } else if (u.style) this.by(u, () => this.kit.wear(a, () => this.of(u).aura?.(this.kit, a, dt, sim)));
    }
  }
}
