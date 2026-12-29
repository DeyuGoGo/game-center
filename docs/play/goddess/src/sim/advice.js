// 下一個該買什麼：照每位英雄的推薦順序買成品，買不起就先買材料。裝備花到一定的錢就讀一本書，買齊之後一直讀。
// 每過五波，大家輪流幫女神買四件東西。
// 畫面上的建議和電腦隊友用同一份。
import { BUILDS, ITEMS, quote } from './items.js';
import { BOOKS, bookCost, readSoFar } from './books.js';
import { GIFTS, giftCost } from './goddess.js';
import { HEROES } from './heroes.js';
import { styleOf } from './styles.js';

// 每位英雄適合讀的書，前面的先讀。選了流派就照流派的
const READS = {
  lubu: ['might', 'life', 'calm'], zhaoyun: ['might', 'life', 'calm'], nobunaga: ['might', 'haste', 'calm'], hanzo: ['might', 'crit', 'calm'], shangxiang: ['haste', 'crit', 'might'], corgi: ['haste', 'might', 'crit'],
  mira: ['magic', 'calm', 'life'], zhuge: ['magic', 'calm', 'life'], zeus: ['magic', 'calm', 'life'], luna: ['magic', 'calm', 'life'], renbaling: ['life', 'guard', 'calm'], xigua: ['life', 'might', 'guard'],
};
export const readsOf = u => styleOf(u)?.reads ?? READS[u.type], buildOf = u => styleOf(u)?.build ?? BUILDS[u.type];
const PAGE = 1300, TURN = 5, SHARE = 4; // PAGE：裝備每花多少錢讀一本。 TURN、SHARE：每幾波、全隊一共送女神幾件
// 輪到我送了嗎：還沒送滿，而且沒有人送得比我少
function myTurn(world, u) { const all = world.heroes.map(h => h.tally.gifts); return all.reduce((a, b) => a + b, 0) < Math.floor(world.wave / TURN) * SHARE && u.tally.gifts <= Math.min(...all); }
const owned = u => u.items.filter(Boolean).map(s => s.id);
// 下一件想做的成品：已經有的、已經升成更好的就跳過
export function nextGoal(u) { const have = owned(u); return buildOf(u).find(id => !have.includes(id) && !have.some(h => ITEMS[h].tier > ITEMS[id].tier && ITEMS[h].from.includes(id))); }
// 做這件還缺哪些材料。身上有的先抵掉，一樣的材料一個一個算
function missing(goal, have) {
  const left = [...have], out = [], walk = id => { for (const p of ITEMS[id].from ?? []) { const i = left.indexOf(p); if (i >= 0) { left.splice(i, 1); continue; } out.push(p); walk(p); } };
  walk(goal); return out;
}
// 下一本：推薦的幾本輪流讀，讀滿了才換別的
function nextBook(u) { const open = id => bookCost(u, id) !== null, few = list => list.filter(open).sort((a, b) => u.books[a] - u.books[b])[0]; return few(readsOf(u)) ?? few(Object.keys(BOOKS)); }
const due = u => Math.floor(owned(u).reduce((n, id) => n + ITEMS[id].cost, 0) / PAGE) > readSoFar(u); // 裝備花的錢夠多了，該讀下一本
// 送女神的東西：先送等級最低的
const nextGift = world => Object.keys(GIFTS).filter(k => giftCost(world.goddess, k) !== null).sort((a, b) => world.goddess.gifts[a] - world.goddess.gifts[b] || (a < b ? -1 : 1))[0];

// 這個材料單獨帶著，他用不用得到：靠物攻的人先別買法珠，靠魔攻的人先別買刃和弦
const idle = (u, id) => +(ITEMS[id].kind === (HEROES[u.type].base.ap[0] > 0 ? 'ad' : 'ap'));

// 回傳 { id, goal, cost, room }；該讀書是 { book, cost, room }；輪到女神是 { gift, cost, room }；什麼都不缺就是 null
export function nextBuy(world, u) {
  const gift = nextGift(world), present = gift && { gift, cost: giftCost(world.goddess, gift), room: true };
  if (present && myTurn(world, u)) return present;
  const id = nextBook(u), book = id && { book: id, cost: bookCost(u, id), room: true };
  if (book && due(u)) return book;
  const goal = nextGoal(u), whole = goal && { id: goal, goal, ...quote(u, goal) };
  if (whole?.room && (u.gold >= whole.cost || !ITEMS[goal].from)) return whole;
  const parts = goal ? missing(goal, owned(u)).map(id => ({ id, goal, ...quote(u, id) })).filter(p => p.room).sort((a, b) => idle(u, a.id) - idle(u, b.id) || b.cost - a.cost) : [];
  if (parts.length) return parts.find(p => p.cost <= u.gold) ?? parts.reduce((a, b) => b.cost < a.cost ? b : a); // 買得起的裡面挑用得到、又最貴的，都買不起就看最便宜的
  return whole?.room ? whole : book ?? present ?? null;
}
