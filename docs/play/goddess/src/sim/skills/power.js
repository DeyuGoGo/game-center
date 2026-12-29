// 招式的數字只寫一份：nums 是每一級的基本值，plus 是再加上哪項能力值的幾成。
// 規則怎麼算、說明怎麼寫、商店裡「買了會變多痛」都從這裡來，才不會寫的跟打的不一樣。
import { stats } from '../stats.js';

const pick = (list, rank) => list[Math.max(0, Math.min(list.length, rank) - 1)];
// s 是能力值：現在的，或是假裝買了某件裝備之後的
export const powerWith = (skill, what, rank, s) => Object.entries(skill.plus?.[what] ?? {}).reduce((n, [stat, share]) => n + s[stat] * share, pick(skill.nums[what], rank));
export const power = (skill, what, rank, u) => powerWith(skill, what, rank, stats(u));
