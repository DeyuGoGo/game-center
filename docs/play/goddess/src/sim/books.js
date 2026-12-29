// 女神床邊書櫃裡的書：讀過就一直有效，只加在自己身上，也不佔格子。同一本可以一直讀，每讀一次貴一點。
import { CAP, stats } from './stats.js';
const PRICE = 130, STEP = 15;
// stats：每讀一次加多少；most：最多讀幾次
export const BOOKS = {
  might: { name: '物攻之書', most: 10, stats: { ad: 8 } },
  magic: { name: '魔攻之書', most: 10, stats: { ap: 14 } },
  haste: { name: '攻速之書', most: 10, stats: { as: .08 } },
  crit: { name: '爆擊之書', most: 8, stats: { crit: .04 } },
  life: { name: '生命之書', most: 10, stats: { hp: 120 } },
  guard: { name: '防禦之書', most: 10, stats: { armor: 7, mr: 7 } },
  calm: { name: '冷卻之書', most: 5, stats: { cdr: .03 } },
  swift: { name: '跑速之書', most: 6, stats: { ms: .025 } },
};
export const BOOK_IDS = Object.keys(BOOKS), unread = () => Object.fromEntries(BOOK_IDS.map(id => [id, 0]));
export const readSoFar = u => BOOK_IDS.reduce((n, id) => n + u.books[id], 0);
export const readUp = (u, id) => u.books[id] >= BOOKS[id].most, topped = (u, id) => Object.keys(BOOKS[id].stats).every(k => k in CAP && stats(u)[k] >= CAP[k]); // 這本讀滿了；這本加的能力已經到頂，再讀也沒用
export const bookCost = (u, id) => readUp(u, id) || topped(u, id) ? null : PRICE + STEP * u.books[id]; // 不能再讀就是 null

export function read(world, u, id) {
  const cost = bookCost(u, id);
  if (cost === null || u.gold < cost) return false;
  u.gold -= cost; u.tally.spent += cost; u.tally.books++;
  u.books = { ...u.books, [id]: u.books[id] + 1 }; u.stale = true;
  world.events.push({ t: 'book', u: u.id, id, n: u.books[id] });
  return true;
}
