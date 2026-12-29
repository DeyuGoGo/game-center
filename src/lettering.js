// 手寫字標「誒，來玩一下」。字形由 tools/trace.py 從 art/lettering.png 描出來。
import L from './lettering.json' with { type: 'json' };
const BALL = '#e5341f';
const comma = (x, y, k, red) => `<path fill="${red}" transform="translate(${x} ${y}) scale(${k})" d="M0 0a26 26 0 1 1 51 7c-4 22-18 40-39 51-6 3-12-4-7-9 7-7 11-13 13-20-11-3-18-15-18-29z"/>`;
export const BOX = { line: [2076, 470], stack: [1500, 800], hey: [560, 470] };
const second = (ink, red) => `<g fill="${ink}" fill-rule="evenodd"><path d="${L.lai}"/><path d="${L.wan}"/><path d="${L.yi}"/><path d="${L.xia}"/></g><circle cx="892" cy="597" r="61" fill="${red}"/>`;
export const line = (ink = '#1c1813', red = BALL) => `<g transform="translate(8 0)"><path fill="${ink}" fill-rule="evenodd" transform="translate(-690 -128) scale(1.27)" d="${L.ei}"/>${comma(440, 318, 1.62, red)}<g transform="translate(546 -440)">${second(ink, red)}</g></g>`;
export const stack = (ink = '#1c1813', red = BALL) => `<g transform="translate(-20 -118)"><path fill="${ink}" fill-rule="evenodd" d="${L.ei}"/>${comma(900, 366, 1, red)}${second(ink, red)}</g>`;
export const hey = (ink = '#1c1813', red = BALL) => `<g transform="translate(8 0)"><path fill="${ink}" fill-rule="evenodd" transform="translate(-690 -128) scale(1.27)" d="${L.ei}"/>${comma(440, 318, 1.62, red)}</g>`;
export const svg = (kind, { ink, red, attr = '' } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOX[kind].join(' ')}" ${attr}>${{ line, stack, hey }[kind](ink, red)}</svg>`;
// 同一組字做成貼紙：外面留一圈白邊
export const sticker = (kind, attr = '', rim = 44) => { const [w, h] = BOX[kind]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-rim} ${-rim} ${w + rim * 2} ${h + rim * 2}" ${attr}><defs><g id="mark-${kind}">${{ line, stack, hey }[kind]()}</g></defs><use href="#mark-${kind}" stroke="#f3ecda" stroke-width="${rim * 2 - 6}" stroke-linejoin="round"/><use href="#mark-${kind}"/></svg>`; };
