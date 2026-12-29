// 提醒：按了沒反應是為什麼、現在該做什麼、怪從哪裡來。只看狀態，不改狀態。
import { DT } from '../sim/math.js';
import { KEYS, costOf } from '../sim/act.js';
import { JOB_LEVEL, JOB_WAVE, R_LEVELS, atHome, canJob, canRank } from '../sim/commands.js';
import { LINEUP } from '../sim/foe-types.js';
import { nextBuy } from '../sim/advice.js';
import { GATES, HOME, SEASONS } from '../sim/map.js';
import { buffOf, has, stats } from '../sim/stats.js';
import { plan } from '../sim/waves.js';
import { CORNER } from './words.js';

const LOW = .3, CALM = 11, SHOW = 8, PATIENT = 9, OUT = HOME + 7, SOON = 10, TEACH = 7, { hypot, max } = Math;
export const NEWBIE = 3; // 前三波多幫一點忙

// ── 按了沒反應是為什麼 ── 可以按的時候回傳 null
const wait = ticks => `還要 ${Math.ceil(ticks * DT)} 秒`;
export function whyNot(w, u, key) {
  if (key === 's') return u.gone || atHome(u) ? null : '回女神身邊才能換'; // 倒下的時候也能換，等著也有事做
  if (u.gone) return '倒下了，等一下就回來';
  if (key === 'd') { const left = (u.drinkAt ?? 0) - w.tick; return !u.potions ? '沒有藥水了' : left > 0 ? wait(left) : null; }
  if (key === 't') return canJob(w, u) ? null : u.job ? '已經轉職了' : w.wave < JOB_WAVE ? `第 ${JOB_WAVE} 波以後才能轉職` : u.level < JOB_LEVEL ? `${JOB_LEVEL} 級才能轉職` : '回女神身邊才能轉職';
  if (!KEYS.includes(key)) return null;
  if (!u.ranks[key]) return key === 'r' && u.level < R_LEVELS[0] ? `${R_LEVELS[0]} 級才能學` : '還沒學';
  const left = u.cd[key] - w.tick; if (left > SOON) return wait(left);
  if (u.mp < costOf(u, key)) return '魔力不夠';
  return has(u, 'stun') ? '被暈住了' : has(u, 'silence') ? '現在放不出來' : null;
}

// ── 怪從哪裡來 ── 每一路走最前面的那一隻；還沒出來就指著門口
export function fronts(w) {
  const lists = plan(w, max(0, w.wave - 1)), far = f => hypot(f.x, f.z);
  return SEASONS.filter(s => lists[s].length).map(season => { const first = w.foes.filter(f => f.season === season && !f.gone && !f.boss).sort((a, b) => far(a) - far(b))[0], [x, z] = GATES[season]; return { season, type: first?.type ?? LINEUP[season].basic, x: first?.x ?? x, z: first?.z ?? z }; });
}
export const cornersOf = lanes => lanes.length === SEASONS.length ? '四個角落' : lanes.map(s => CORNER[s]).join('、');

// ── 現在該做什麼 ── 回傳 [大字, 小字, 語氣]
export class Guide {
  constructor() { this.reset(); }
  reset() { this.richAt = this.pointAt = 0; this.teachAt = null; this.usedA = false; }
  next(w, u, time) {
    const near = w.foes.some(f => !f.gone && hypot(f.x - u.x, f.z - u.z) < CALM), home = atHome(u), want = nextBuy(w, u), rich = !!want?.room && want.cost <= u.gold, learn = KEYS.some(k => canRank(u, k)), fresh = w.wave < NEWBIE;
    if (!rich || want.id !== want.goal || near) this.richAt = time; // 只買得起材料就先不催
    if (!learn) this.pointAt = time;
    if (buffOf(u, 'angel')) return ['天使之翼', '等一下就站起來'];
    if (u.gone) return rich ? ['等一下就回來', '這時候也能買裝備，按 P'] : null;
    if (u.hp < stats(u).hp * LOW && (near || !home)) return ['快倒了', !whyNot(w, u, 'd') ? '按 D 喝藥水' : near ? '先跑開，再按 B 回去' : '按 B 回女神身邊補滿', 'bad']; // 只講現在做得到的
    if (learn && (u.level < 3 || time - this.pointAt > PATIENT)) return KEYS.some(k => u.ranks[k]) ? ['有新的點數', '點 + 再學一招'] : ['點招式上面的 +', '先學一招'];
    if (home && rich && !want.gift && fresh) return u.items.some(Boolean) ? ['還買得起一件', '再按一次 F'] : ['按 F 買推薦的裝備', '想自己挑就按 P'];
    if (canJob(w, u)) return ['按 T 轉職', '換一套衣服，每一招都變強'];
    if (!u.job && w.wave >= JOB_WAVE && u.level >= JOB_LEVEL) return near ? null : ['可以轉職了', '按 B 回女神身邊'];
    if (fresh && !near && hypot(u.x, u.z) < OUT) return ['右鍵點地板走路', `怪從${cornersOf(fronts(w).map(f => f.season))}來，去路上擋住`];
    if (near && !this.usedA && w.wave > 1 && w.wave < 5) { this.teachAt ??= time; if (time - this.teachAt < TEACH) return ['一邊走一邊打', '滑鼠指著地上按 A，路上的怪會自動打']; }
    if (near || !rich || time - this.richAt >= SHOW) return null;
    return want.gift ? ['可以幫女神買東西了', '按 F 就送，不用走回去'] : home ? null : want.book ? ['可以讀一本書了', '按 B 回女神身邊，讀了一直有效'] : ['錢夠買下一件了', '按 B 回女神身邊'];
  }
}
