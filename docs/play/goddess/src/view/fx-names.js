// 特效大圖的排列：每位主角一張 4×2，moon 是大家共用的大場面，foe、bite 是怪的普攻，style、deck 是各流派自己的。look('lubu', 3) 就是呂布那張的第四格。
export const SHEETS = ['lubu', 'corgi', 'common', 'zhaoyun', 'nobunaga', 'hanzo', 'shangxiang', 'mira', 'zhuge', 'zeus', 'luna', 'renbaling', 'xigua', 'moon', 'foe', 'bite', 'style', 'deck'];
const COLS = 3, ROWS = Math.ceil(SHEETS.length / COLS), BASE = 100;
export const look = (name, cell) => BASE + SHEETS.indexOf(name) * 8 + cell;
export const sheetRect = code => { const k = code - BASE, n = k >> 3, i = k & 7, x = (n % COLS) * 4 + i % 4, y = Math.floor(n / COLS) * 2 + (i >> 2); return [x / (COLS * 4), y / (ROWS * 2), (x + 1) / (COLS * 4), (y + 1) / (ROWS * 2), 3, 1]; };
export const isSheet = code => code >= BASE;
