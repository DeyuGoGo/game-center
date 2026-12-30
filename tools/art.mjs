// 把標誌、插畫、手寫字合成場景要用的貼圖：招牌、燈箱、海報、說明卡、價格貼紙、門外的街。
// 用法：node tools/art.mjs [sign marquee posters cards sticker street]
import { createServer } from 'node:http'; import { readFile, mkdir } from 'node:fs/promises'; import { existsSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { dirname, extname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs'; import { GAMES, SPARE } from '../src/games.js'; import { CABS } from '../src/scene/layout.js'; import { svg, hey } from '../src/lettering.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), TMP = join(ROOT, 'work/art'), OUT = join(ROOT, process.env.SHOP ?? 'docs/shop'), PY = process.env.PYTHON ?? join(process.env.HOME, '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3');
const has = p => existsSync(join(ROOT, p)), img = (p, style) => has(p) ? `<img src="/${p}" style="position:absolute;${style}">` : `<div style="position:absolute;${style};background:#555"></div>`;
// 每張燈箱：插畫往上下挪多少、標誌多高、擺哪裡
const BAR = { dive: { y: 38, h: .74, x: 50 }, await: { y: 50, h: .84, x: 50 }, burp: { y: 50, h: .98, x: 50 }, goddess: { y: 58, h: 1.0, x: 53 }, paw: { y: 50, h: 1.02, x: 50 } };
const TITLE = JSON.parse(await readFile(join(ROOT, 'art/title.json')));   // 海報上的標題：寬、離上緣幾 %
const W = 1536, H = 252, PW = 512, PH = 724, END = (CABS - 1) * H;   // END：「調整中」那台在第幾列
const page = {
  sign: [2050, 560, () => `<div style="position:absolute;inset:0;background:#fbf6e8"></div>
    <div style="position:absolute;left:0;right:0;bottom:0;height:122px;background:#d9301f"></div>
    <div style="position:absolute;left:96px;top:58px;width:1858px">${svg('line', { attr: 'width="1650" style="display:block;margin:0 auto"' })}</div>
    <div style="position:absolute;left:0;right:0;bottom:41px;text-align:center;font:46px/1 Huninn;letter-spacing:.62em;text-indent:.62em;color:#fff6e4">GAME CENTER</div>`],
  marquee: [W, H * 8, () => GAMES.map((g, i) => { const b = BAR[g.id] ?? { y: 50, h: .84, x: 50 }; return `<div style="position:absolute;left:0;top:${i * H}px;width:${W}px;height:${H}px;overflow:hidden;background:#222">${img(`art/banner/${g.id}.webp`, `left:0;width:100%;height:512px;top:${-(512 - H) * b.y / 100}px;object-fit:cover`)}
      ${g.id === 'burp' ? [[34.2, 34], [37.1, 9], [62.2, 9], [63.6, 34]].map(([x, w]) => `<i style="position:absolute;left:${x}%;top:-10%;width:${w}px;height:120%;background:#d8f53b;transform:skewX(-14deg)"></i>`).join('') : ''}
      ${g.id === 'paw' ? '<i style="position:absolute;inset:0;background:radial-gradient(ellipse 34% 110% at 50% 50%,#0d4d9a 0 45%,#0d4d9a00)"></i>' : ''}
      ${has(`art/logo/${g.id}.webp`) ? `<img src="/art/logo/${g.id}.webp" style="position:absolute;height:${b.h * 100}%;left:${b.x}%;top:50%;transform:translate(-50%,-50%);filter:${g.id === 'paw' ? [[3, 0], [-3, 0], [0, 3], [0, -3]].map(([x, y]) => `drop-shadow(${x}px ${y}px 0 #5a2c10)`).join(' ') + ' saturate(1.25) contrast(1.08)' : 'drop-shadow(0 3px 5px #0009)'}">` : ''}</div>`; }).join('')
    + `<div style="position:absolute;left:0;top:${END}px;width:${W}px;height:${H}px;background:#f3ead2"><svg viewBox="0 0 560 470" height="190" style="position:absolute;left:96px;top:31px">${hey()}</svg></div>`.repeat(+SPARE)],
  posters: [PW * 8, PH, () => GAMES.slice(0, 7).map((g, i) => { const t = TITLE[g.id] ?? { w: 84, y: 5 }; return `<div style="position:absolute;left:${i * PW}px;top:0;width:${PW}px;height:${PH}px;background:#888;overflow:hidden"><div style="position:absolute;inset:0">${img(`art/poster/${g.id}.webp`, 'left:0;top:0;width:100%;height:auto')}
      ${has(`art/logo/${g.id}.webp`) ? `<img src="/art/logo/${g.id}.webp" style="position:absolute;width:${t.w}%;left:50%;top:${t.y}%;transform:translateX(-50%);filter:drop-shadow(0 4px 7px #0007)">` : ''}</div></div>`; }).join('')
    + `<div style="position:absolute;left:${7 * PW}px;top:0;width:${PW}px;height:${PH}px;overflow:hidden">${img('art/paper.webp', 'left:0;top:0;width:512px;height:512px')}${img('art/notice.webp', 'left:0;top:512px;width:512px;height:212px')}</div>`],
  cards: [W, H * 8, () => GAMES.map((g, i) => cards(g, i)).join('') + [0, 1, 2].map(k => `<div style="position:absolute;left:${k * 512}px;top:${END}px;width:512px;height:${H}px;background:#101114"></div>`).join('').repeat(+SPARE)],
  sticker: [400, 168, () => `<div style="position:absolute;inset:0;background:#fffaf0"></div><div style="position:absolute;inset:10px;border:9px solid #d9301f;border-radius:16px"></div><div style="position:absolute;inset:0;display:grid;place-items:center;font:92px/1 Huninn;color:#d9301f;letter-spacing:.06em;text-indent:.06em">免費</div>`],
  street: [1536, 1004, () => img('art/street.webp', 'left:0;top:-20px;width:1536px;height:1024px')]
};
// 說明卡：操作一張、畫面一張、人數時間一張
function cards(g, i) {
  const cell = (k, inner, bg) => `<div style="position:absolute;left:${k * 512}px;top:${i * H}px;width:512px;height:${H}px;background:${bg};overflow:hidden">${inner}</div>`, dark = '#14151a';
  const f = g.keys.length > 2 ? 34 : Math.max(...g.keys.map(([, t]) => t.length)) > 6 ? 36 : 40, key = g.keys.map(([k, t]) => `<div style="display:flex;align-items:center;gap:20px"><span style="flex:none;min-width:${f * 1.5}px;box-sizing:border-box;text-align:center;background:#fbf7ec;color:#17171b;border-radius:11px;padding:${f * .2}px ${f * .42}px ${f * .24}px;box-shadow:0 5px 0 #b9b2a0;font-size:${f}px;line-height:1">${k}</span><span style="font-size:${f + 2}px;line-height:1.1;white-space:nowrap">${t}</span></div>`).join('');
  const still = `art/still/${g.id}.webp`;
  return cell(0, `<div style="position:absolute;inset:0;border:10px solid ${g.tone};box-sizing:border-box"></div><div style="position:absolute;inset:22px 34px 26px;display:flex;flex-direction:column;justify-content:space-evenly;color:#fbf7ec">${key}</div>`, dark)
    + cell(1, img(still, 'inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 45%'), '#333')
    + cell(2, `<div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:18px;padding-left:44px;color:#17171b;font-size:${g.players.length > 6 ? 54 : 68}px;line-height:1"><span>${g.players}</span><span>${g.time}</span></div><div style="position:absolute;right:0;top:0;bottom:0;width:64px;background:${g.tone}"></div>`, '#f5efdf');
}
const MIME = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.ttf': 'font/ttf', '.html': 'text/html; charset=utf-8' };
const want = process.argv.slice(2).filter(a => page[a]), list = want.length ? want : Object.keys(page); await mkdir(TMP, { recursive: true });
const server = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]), k = p.slice(1); if (page[k]) { const [w, h, f] = page[k]; r.setHeader('content-type', MIME['.html']); return r.end(`<!doctype html><meta charset=utf-8><style>@font-face{font-family:Huninn;src:url(/art/fonts/jf-openhuninn-2.1.ttf)}body{margin:0;width:${w}px;height:${h}px;position:relative;overflow:hidden;font-family:Huninn;background:#000}</style>${f()}`); }
  try { const b = await readFile(join(ROOT, p)); r.setHeader('content-type', MIME[extname(p)] ?? 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } }).listen(0); await new Promise(f => server.once('listening', f)); const base = `http://localhost:${server.address().port}/`;
const b = await launch(); await Promise.all(list.map(async k => { const [w, h] = page[k], p = await b.newPage({ viewport: { width: w, height: h } }); await p.goto(base + k, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: join(TMP, k + '.png') }); await p.close(); })); await b.close(); server.close();
if (list.includes('posters')) execFileSync(PY, [join(ROOT, 'tools/paper.py'), join(TMP, 'posters.png'), GAMES.slice(0, 7).map(g => g.id).join(), String(PW)]);   // 跟目錄的海報一樣，做成貼久了的紙
execFileSync(PY, ['-c', `import sys; from PIL import Image
for k in sys.argv[3:]:
    q = {'marquee': 90, 'posters': 88, 'cards': 86, 'sign': 92}.get(k, 88); Image.open(f'{sys.argv[1]}/{k}.png').convert('RGB').save(f'{sys.argv[2]}/{k}.webp', quality=q, method=5)`, TMP, OUT, ...list]);
console.log(list.join(' '));
