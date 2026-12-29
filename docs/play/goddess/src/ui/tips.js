// 滑鼠停在圖示上時跳出來的說明。整個遊戲共用一塊板子，內容由 tip(node, () => 內容) 決定。
import { el } from './dom.js';

const GAP = 12, BODY = 92; // BODY：畫面正中間留給自己的角色，說明板不要壓到
let board = null, from = null, make = null;
// 平常放在圖示的正上方，放不下就放下面。能力值：放在整塊的上面，不要蓋住旁邊那幾項；商店右邊那欄的小材料：放到商店外面
function place(node) {
  const { width, height } = board.getBoundingClientRect(), a = (node.closest('.vals') ?? node).getBoundingClientRect(), shop = node.closest('.shop')?.getBoundingClientRect();
  if (shop && shop.right + GAP * 2 + width < innerWidth) { put(shop.right + GAP, Math.min(innerHeight - height - GAP, a.top)); return; }
  const plus = node.parentElement?.querySelector('.plus.on')?.getBoundingClientRect(), up = Math.min(a.top, plus?.top ?? a.top) - height - GAP, kit = node.closest('.kit'), mid = innerWidth / 2; let left = a.left + a.width / 2 - width / 2;
  if (kit && left < mid + BODY && left + width > mid - BODY) left = mid - BODY - width;
  put(Math.min(innerWidth - width - GAP, Math.max(GAP, left)), up > GAP ? up : Math.min(innerHeight - height - GAP, a.bottom + GAP));
}
function put(left, top) { board.style.left = Math.round(left) + 'px'; board.style.top = Math.round(top) + 'px'; }
function open(node, build) { board ??= document.body.appendChild(el('div.tip.plate', { role: 'tooltip' })); from = node; make = build; refresh(); }
function refresh() { if (!from) return; const body = make(); if (!body || !from.isConnected) { shut(); return; } board.replaceChildren(...[body].flat().filter(Boolean)); board.classList.add('on'); place(from); }
export function shut() { from = null; board?.classList.remove('on'); }
export function drop(node) { if (from === node) shut(); } // 這個圖示要拿掉了
export function tip(node, build) {
  node.addEventListener('pointerenter', () => open(node, build)); node.addEventListener('focus', () => open(node, build));
  node.addEventListener('pointerleave', () => { if (from === node) shut(); }); node.addEventListener('blur', () => { if (from === node) shut(); });
  return node;
}
