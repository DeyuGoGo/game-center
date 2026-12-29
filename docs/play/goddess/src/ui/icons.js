// 各種小圖在大圖裡的位置。回傳的都是 CSS 的 background-position。
import { HERO_IDS } from '../sim/heroes.js';
import { ITEM_IDS } from '../sim/items.js';
import { BOOK_IDS } from '../sim/books.js';
import { STYLE } from '../sim/styles.js';
import { el } from './dom.js';

const at = (n, cols, rows) => `${cols > 1 ? n % cols / (cols - 1) * 100 : 0}% ${rows > 1 ? Math.floor(n / cols) / (rows - 1) * 100 : 0}%`;
// 招式圖示：10 欄 6 列，每位主角五格（被動 Q W E R）
const ROWS = ['lubu', 'corgi', 'zhaoyun', 'nobunaga', 'hanzo', 'shangxiang', 'mira', 'zhuge', 'zeus', 'luna', 'renbaling', 'xigua'], KEYS = ['p', 'q', 'w', 'e', 'r'];
const BADGES = ['mask', 'quilt', 'pillow', 'plug', 'potion', 'coin', 'home', 'job', 'bag', 'cup', 'clock', 'chest'], MOODS = ['sleep', 'frown', 'toss', 'happy', 'angry', 'dream'];
const skillCell = (hero, key) => at(ROWS.indexOf(hero) * 5 + KEYS.indexOf(key), 10, 6);
const styleCell = (id, row) => at(ROWS.indexOf(STYLE[id].hero) + row * ROWS.length, ROWS.length, 3); // 流派圖示：每位主角一欄。第一列普攻流、第二列它換掉的 Q、第三列另一條（換掉的招用同一張）
const faceCell = (hero, job) => at(HERO_IDS.indexOf(hero) + (job ? HERO_IDS.length : 0), HERO_IDS.length, 2);
const itemCell = id => at(ITEM_IDS.indexOf(id), 7, 5);
const bookCell = id => at(BOOK_IDS.indexOf(id), 4, 2);
const badgeCell = id => at(BADGES.indexOf(id), 6, 2);
export const moodCell = id => at(MOODS.indexOf(id), MOODS.length, 1);

const pic = (cls, pos, label) => el(`i.pic.${cls}`, { style: { 'background-position': pos }, ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }) });
export const stylePic = id => pic('style', styleCell(id, STYLE[id].basic ? 0 : 2));
export const skillPic = (hero, key, style = null) => STYLE[style]?.skills?.[key] ? pic('style', styleCell(style, STYLE[style].basic ? 1 : 2)) : pic('skill', skillCell(hero, key));
export const facePic = (hero, job = false) => pic('face', faceCell(hero, job));
export const itemPic = id => pic('item', itemCell(id));
export const bookPic = id => pic('book', bookCell(id));
export const badgePic = id => pic('badge', badgeCell(id));
export const foePic = () => pic('foe', '50% 50%'); // 說明頁用的小怪
export const lampPic = lit => pic('lamp', lit ? '0% 0%' : '100% 0%'); // 左邊亮的，右邊熄的
export const bustURL = (hero, job) => `assets/ui/bust-${hero}-${job ? 3 : 1}.webp`;

// ── 能力值的小圖示 ── 都是剪影，縮到很小也看得懂。畫在 24×24 的格子裡
const burst = (n, out, low) => `M${Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, r = i % 2 ? low : out; return `${(12 + Math.cos(a) * r).toFixed(1)} ${(12 + Math.sin(a) * r).toFixed(1)}`; }).join('L')}Z`;
const SHIELD = 'M12 1.6L21 4.7V11.2C21 16.9 17.3 20.7 12 22.5C6.7 20.7 3 16.9 3 11.2V4.7Z', DROP = 'M12 1.6C16 7.2 19.4 10.9 19.4 14.9C19.4 19.2 16.1 22.4 12 22.4C7.9 22.4 4.6 19.2 4.6 14.9C4.6 10.9 8 7.2 12 1.6Z', HEART = 'M12 21.4C5 16 1.8 12.4 1.8 8.2C1.8 4.9 4.3 2.6 7.2 2.6C9.2 2.6 11 3.7 12 5.6C13 3.7 14.8 2.6 16.8 2.6C19.7 2.6 22.2 4.9 22.2 8.2C22.2 12.4 19 16 12 21.4Z';
const GLYPH = {
  ad: 'M22 2L21 7.2L11.8 16.4L7.6 12.2L16.8 3ZM4.9 11.4L12.6 19.1L10.8 20.9L8.4 18.5L5.3 21.6C4.5 22.4 3.2 22.4 2.4 21.6C1.6 20.8 1.6 19.5 2.4 18.7L5.5 15.6L3.1 13.2Z',
  ap: 'M10.4 2.4C11.2 8.8 13.9 11.5 20.3 12.3C13.9 13.1 11.2 15.8 10.4 22.2C9.6 15.8 6.9 13.1 .5 12.3C6.9 11.5 9.6 8.8 10.4 2.4ZM19.3 .8C19.6 3.6 20.7 4.7 23.5 5C20.7 5.3 19.6 6.4 19.3 9.2C19 6.4 17.9 5.3 15.1 5C17.9 4.7 19 3.6 19.3 .8Z',
  armor: `${SHIELD}M12 5V19.2C15.7 17.7 17.9 15 17.9 11.2V7Z`, mr: `${SHIELD}M12 5.6C12.6 9.6 14.1 11.1 18.1 11.7C14.1 12.3 12.6 13.8 12 17.8C11.4 13.8 9.9 12.3 5.9 11.7C9.9 11.1 11.4 9.6 12 5.6Z`,
  as: 'M1.8 3.6H6.8L14 12L6.8 20.4H1.8L9 12ZM10.8 3.6H15.8L23 12L15.8 20.4H10.8L18 12Z', cdr: 'M4.6 1.8H19.4V4.4H18C18 8.2 15.6 10 13.7 12C15.6 14 18 15.8 18 19.6H19.4V22.2H4.6V19.6H6C6 15.8 8.4 14 10.3 12C8.4 10 6 8.2 6 4.4H4.6ZM8.6 4.4C8.8 6 9.9 7.3 12 9.4C14.1 7.3 15.2 6 15.4 4.4Z',
  crit: burst(8, 11.4, 5.2), ms: 'M9 2H16V10.4C16 12.5 17.3 13.2 19.4 13.9C21.8 14.7 23 16.2 23 18.6V21H9ZM2.4 5.4H7V7.8H2.4ZM.8 10.6H7V13H.8ZM2.4 15.8H7V18.2H2.4Z',
  hp: HEART, mp: DROP, steal: DROP, heal: 'M8.6 2H15.4V8.6H22V15.4H15.4V22H8.6V15.4H2V8.6H8.6Z', pen: 'M1 9.6H12.6V4L23 12L12.6 20V14.4H1Z', range: 'M2.4 19.2L14.4 7.2L10.6 3.4H20.6V13.4L16.8 9.6L4.8 21.6Z', thorns: burst(5, 11.6, 4), gold: 'M12 1.6A10.4 10.4 0 1 0 12 22.4A10.4 10.4 0 1 0 12 1.6ZM12 5.4L18.6 12L12 18.6L5.4 12Z',
}, SAME = { critDmg: 'crit', hpr: 'hp', mpr: 'mp' };
export function glyph(key) { const id = SAME[key] ?? key, box = el(`i.glyph.${id}`, { 'aria-hidden': 'true' }); box.innerHTML = `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${GLYPH[id]}"/></svg>`; return box; }
