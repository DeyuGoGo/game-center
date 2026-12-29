// 畫在畫布上的小頭像：女神、頭目、寶箱、隊友。都是從已經載好的大圖裡切一塊出來。
import { HERO_IDS } from '../sim/heroes.js';

const load = name => { const i = new Image(); i.src = `assets/ui/${name}.webp`; return i; };
export const FACES = load('faces');
const MOODS = load('goddess'), BADGES = load('badges'), WORRIED = 1, CHEST = 11, COLS = 6;
// 頭目的頭在整張圖的哪裡：左、上、邊長，都是佔長邊的幾成
const HEADS = { rooster: [.42, 0, .45], frogking: [.46, 0, .48], tiger: [.31, .02, .56], bear: [.34, .03, .48], clock: [.48, .22, .48] };

const cellOf = (image, col, row, size) => ({ image, x: col * size, y: row * size, side: size });
export const heroHead = u => { const s = FACES.width / HERO_IDS.length, c = cellOf(FACES, HERO_IDS.indexOf(u.type), u.job ? 1 : 0, s); return { image: c.image, x: c.x + s * .1, y: c.y + s * .06, side: s * .8 }; };
export const goddessHead = () => cellOf(MOODS, WORRIED, 0, MOODS.height);
export const chestHead = () => cellOf(BADGES, CHEST % COLS, CHEST / COLS | 0, BADGES.width / COLS);
export function bossHead(troupe, type) {
  const at = HEADS[type], image = troupe?.textures[0].image; if (!at || !image) return null;
  const [x, y, w, h] = troupe.sheet.cells[0], long = Math.max(w, h); return { image, x: x + at[0] * long, y: y + at[1] * long, side: at[2] * long };
}
// 小怪：整隻都放進去
export function foeHead(troupe) {
  const image = troupe?.textures[0].image; if (!image) return null;
  const [x, y, w, h] = troupe.sheet.cells[0], side = Math.max(w, h) * 1.06; return { image, x: x - (side - w) / 2, y: y - (side - h) / 2, side };
}
// 把怪的頭畫進一小張正方形的畫布
export function paintFoe(canvas, troupe, type) {
  const g = canvas.getContext('2d'), s = canvas.width, h = bossHead(troupe, type) ?? foeHead(troupe);
  g.clearRect(0, 0, s, s); if (h) g.drawImage(h.image, h.x, h.y, h.side, h.side, 0, 0, s, s);
}
// 斜切的小牌子：深色底、頭像、一圈顏色
export function plaque(g, head, x, y, size, color) {
  const h = size / 2, s = size * .08, shape = () => { g.beginPath(); g.moveTo(x - h + s, y - h); g.lineTo(x + h + s, y - h); g.lineTo(x + h - s, y + h); g.lineTo(x - h - s, y + h); g.closePath(); };
  g.save(); shape(); g.fillStyle = '#12141d'; g.lineJoin = 'miter'; g.lineWidth = size * .22; g.strokeStyle = 'rgba(8,9,14,.92)'; g.stroke(); g.fill(); g.clip();
  if (head?.image.width) g.drawImage(head.image, head.x, head.y, head.side, head.side, x - h * 1.12, y - h * 1.12, size * 1.12, size * 1.12);
  g.restore(); shape(); g.lineWidth = size * .09; g.strokeStyle = color; g.stroke();
}
