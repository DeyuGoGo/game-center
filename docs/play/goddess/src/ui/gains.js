// 買了會變多強：每一招的數字、普攻一秒打多痛，從多少變成多少。商店和書那頁共用。
import { KEYS } from '../sim/act.js';
import { powerWith } from '../sim/skills/power.js';
import { basicWith, scaleOf } from '../sim/basic.js';
import { skillOf, styleOf } from '../sim/styles.js';
import { statsIf } from '../sim/stats.js';
import { el, num } from './dom.js';
import { glyph, skillPic } from './icons.js';

// 下面的 u 至少要有 type 和 style
const perSecond = (u, s) => basicWith(styleOf(u), s) * s.as * (1 + s.crit * (s.critDmg - 1));
const sharesOf = (u, key) => Object.values(skillOf(u, key).plus ?? {}), hitShare = (u, stat) => styleOf(u)?.scale?.[stat] ?? 0;
export const eats = (u, stat) => !!hitShare(u, stat) || KEYS.some(key => sharesOf(u, key).some(plus => plus[stat])); // 這個人有沒有招式吃這項能力
// 主要靠哪幾項變強。普攻流：攻速，加上普攻吃的；其他：至少兩個數字吃得到才算
export const feeds = u => styleOf(u)?.basic ? ['as', ...Object.keys(scaleOf(styleOf(u)))] : ['ad', 'ap', 'hp'].filter(stat => KEYS.flatMap(key => sharesOf(u, key)).filter(plus => plus[stat]).length > 1);
export const usedBy = (u, stat) => [['普攻', hitShare(u, stat)], ...KEYS.map(key => [key, sharesOf(u, key).reduce((n, plus) => Math.max(n, plus[stat] ?? 0), 0)])].filter(([, share]) => share);
// 每一招最主要的那個數字。還沒學的照第一級算
export const mainPower = (u, key, rank, s) => { const skill = skillOf(u, key), what = Object.keys(skill.plus ?? {})[0]; return what ? powerWith(skill, what, Math.max(1, rank), s) : 0; };
// 從能力值 a 變成 b，這一招最主要的那個數字是靠哪一項長大的
export const grownBy = (u, key, a, b) => Object.entries(sharesOf(u, key)[0]).map(([stat, share]) => [stat, share * (b[stat] - a[stat])]).sort((p, q) => q[1] - p[1])[0][0];

const line = (mark, from, to, dim = false) => el('li' + (dim ? '.raw' : ''), {}, mark, el('span.n', {}, num(from)), el('i', {}, '→'), el('b.n', {}, num(to)));
// 只寫多了多少的短版，給書那頁用
export function adds(u, change) {
  const now = statsIf(u, {}), then = statsIf(u, change), more = KEYS.map(key => [key, Math.round(mainPower(u, key, u.ranks[key], then)) - Math.round(mainPower(u, key, u.ranks[key], now))]).filter(([, n]) => n > 0), hit = Math.round(perSecond(u, then)) - Math.round(perSecond(u, now));
  return [more.length ? el('p.adds', {}, ...more.map(([key, n]) => el('span', {}, key.toUpperCase(), el('b', {}, `+${n}`)))) : null, hit > 0 ? el('p.adds', {}, el('span', {}, '普攻每秒傷害', el('b', {}, `+${hit}`))) : null];
}
// change：換成哪些裝備或書。一點都沒變就是空的
export function gains(u, change) {
  const now = statsIf(u, {}), then = statsIf(u, change), rows = [];
  for (const key of KEYS) { const a = mainPower(u, key, u.ranks[key], now), b = mainPower(u, key, u.ranks[key], then); if (num(b) !== num(a) && b > a) rows.push(line(el('span.cut', {}, skillPic(u.type, key, u.style), el('b.n', {}, key.toUpperCase())), a, b, !u.ranks[key])); }
  const a = perSecond(u, now), b = perSecond(u, then); if (num(b) !== num(a) && b > a) rows.push(line(el('span.hit', {}, glyph('ad'), '普攻每秒傷害'), a, b));
  return rows.length ? el('ul.gains', {}, ...rows) : null;
}
