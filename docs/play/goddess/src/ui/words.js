// 說明文字：能力值怎麼唸、招式和裝備的說明。數字都跟規則拿同一份來算，寫的和打出來的永遠一樣。
import { ITEMS, KINDS, worth } from '../sim/items.js';
import { BOOKS } from '../sim/books.js';
import { PASSIVES } from '../sim/skills/index.js';
import { powerWith } from '../sim/skills/power.js';
import { STYLE, skillOf } from '../sim/styles.js';
import { basicWith, scaleOf } from '../sim/basic.js';
import { R_LEVELS } from '../sim/commands.js';
import { el, num } from './dom.js';
import { glyph } from './icons.js';

export const STAT = { ad: '物攻', ap: '魔攻', hp: '生命', mp: '魔力', armor: '護甲', mr: '魔抗', pen: '穿透', as: '攻速', crit: '爆擊', critDmg: '爆擊傷害', steal: '普攻吸血', cdr: '冷卻縮短', ms: '跑速', range: '射程', hpr: '每秒回血', mpr: '每秒回魔', heal: '補血量', thorns: '反傷', gold: '多賺金幣' };
const RATIO = new Set(['as', 'crit', 'critDmg', 'steal', 'cdr', 'ms', 'heal', 'thorns', 'gold', 'pen']);
export const SEASON = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' }, CORNER = { winter: '左上', spring: '右上', autumn: '左下', summer: '右下' }, KEY = { p: '被動', q: 'Q', w: 'W', e: 'E', r: 'R' };
export const sideOf = (x, z) => Math.abs(x) > Math.abs(z) ? (x > 0 ? '右邊' : '左邊') : (z > 0 ? '下面' : '上面');

const tidy = v => String(+v.toFixed(1)), percent = v => `${tidy(v * 100)}%`;
export const amount = (key, v) => RATIO.has(key) ? percent(v) : num(v) === tidy(v) ? num(v) : tidy(v);
const FINE = new Set(['as', 'ms']); // 攻速、跑速不是幾成，寫到小數兩位
export const reading = (key, v) => FINE.has(key) ? v.toFixed(2) : RATIO.has(key) ? percent(v) : num(v); // 自己身上現在是多少
export const statRows = list => Object.entries(list).map(([key, v]) => el('li', {}, glyph(key), el('span', {}, STAT[key]), el('b', {}, `+${amount(key, v)}`)));
const inUnit = (v, unit) => unit === '%' ? percent(v) : unit ? `${tidy(v)} ${unit}` : num(v);

// ── 一個數字兩行 ── 上面是現在打多少，下面是怎麼算出來的：本身的數字，加上物攻或魔攻的幾成。s 是能力值，沒有就只寫幾成
const shares = (plus, s) => Object.entries(plus).map(([key, share]) => el(`em.${key}`, {}, `${STAT[key]} ${percent(share)}`, s ? el('b', {}, `+${num(s[key] * share)}`) : null));
function sum(name, total, base, plus, s) { return el('li.sum', {}, el('span', {}, name), el('b.n', {}, total), base || plus ? el('p', {}, base, ...shares(plus ?? {}, s)) : null); }
const ranks = (list, at, unit) => el('span.steps', {}, ...list.flatMap((v, i) => [i ? ' / ' : '', el(i === at ? 'b' : 'span', {}, unit === '%' ? tidy(v * 100) : tidy(v))]));
function skillSum(skill, what, rank, s) {
  const list = skill.nums[what], plus = skill.plus?.[what], unit = skill.unit?.[what], at = Math.max(0, (rank || 1) - 1), total = plus && s ? powerWith(skill, what, at + 1, s) : list[at];
  return sum(what, inUnit(total, unit), ranks(list, at, unit), plus, s);
}
export const effectSums = (item, s) => Object.entries(item.shows ?? {}).map(([name, power]) => sum(name, s ? num(worth(power, s)) : '', power[0] && s ? el('span.steps', {}, `本身 ${power[0]}`) : null, power[1], s));

// 圖示旁邊那行小字：學到第幾級。大招要到 6、10、14 級才能學
function rankText(key, rank, level) {
  const next = key === 'r' && level < R_LEVELS[rank] ? R_LEVELS[rank] : 0;
  return rank ? `　第 ${rank} 級${next ? `，${next} 級可以再升` : ''}` : next ? `　${next} 級可以學` : '　還沒學';
}
// 整句的說明。數字前後的空格不讓它換行，「10 層」才不會拆成兩行
export const prose = (words, cls = '') => el(`p${cls}`, {}, words.replaceAll(' ', '\u00a0'));
const row = (name, list, at, unit) => el('li', {}, el('span', {}, name), el('i', {}, ranks(list, at), unit));
const afterJob = (words, on) => words ? el('p.job' + (on ? '.on' : ''), {}, el('span', {}, '轉職後'), words) : null;
// who 要有 type、style、job。rank 是 null 就不寫學到第幾級
export function skillTip(who, key, rank = 0, s = null, level = 99) {
  if (key === 'p') { const p = PASSIVES[who.type]; return [el('h3', {}, p.name, el('small', {}, '被動')), prose(STYLE[who.style]?.passive ?? p.text)]; }
  const skill = skillOf(who, key), at = Math.max(0, (rank || 1) - 1);
  return [
    el('h3', {}, skill.name, el('small', {}, KEY[key] + (rank === null ? '' : rankText(key, rank, level)))), prose(skill.text), afterJob(skill.jobText, who.job),
    el('ul.nums', {}, ...Object.keys(skill.nums ?? {}).map(what => skillSum(skill, what, rank, s)), row('冷卻', skill.cd, at, ' 秒'), skill.blood ? el('li', {}, el('span', {}, '扣生命'), el('i', {}, percent(skill.blood))) : row('魔力', skill.mp, at, '')),
  ];
}
// 流派的說明。普攻流多寫一下普攻現在打多痛
const RESET = '放完招馬上能再普攻一下。';
export function styleTip(id, job = false, s = null) {
  const style = STYLE[id], at = job ? 2 : 1, swap = Object.entries(style.skills ?? {}).map(([key, skill]) => `${KEY[key]} 換成${skill.name}`);
  return [
    el('h3', {}, style.name, el('small', {}, swap[0] ?? '流派')), prose(style.basic ? style.text + RESET : style.text), afterJob(style.jobText, job),
    el('ul.nums', {}, style.basic ? sum('普攻一下', s ? num(basicWith(style, s)) : '', null, scaleOf(style), s) : null, ...Object.keys(style.nums ?? {}).filter(what => style.nums[what][at - 1]).map(what => skillSum(style, what, at, s))),
  ];
}
export const potionTip = () => [el('h3', {}, '藥水'), el('p', {}, '馬上補一點血和魔力，接下來五秒繼續補。')];
export const kindTag = kind => el(`span.kind.is-${kind}`, {}, KINDS[kind]);
export function itemTip(id, { price = null, s = null } = {}) {
  const it = ITEMS[id];
  return [el('h3', {}, it.name, price === null ? kindTag(it.kind) : el('small.gold', {}, num(price))), it.tier > 1 ? prose(it.text) : null, el('ul.nums.stats', {}, ...statRows(it.stats)), it.shows ? el('ul.nums', {}, ...effectSums(it, s)) : null];
}
export function bookTip(id, price = null) { return [el('h3', {}, BOOKS[id].name, price === null ? null : el('small.gold', {}, num(price))), el('ul.nums.stats', {}, ...statRows(BOOKS[id].stats)), el('p.dim', {}, '讀了一直有效，不佔格子')]; }
