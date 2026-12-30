// 網頁內容。文字都從 games.js 來，這裡只排版。
import { GAMES, SPARE, SPOTS } from './games.js'; import { sticker, svg } from './lettering.js'; import LOGO from './logos.json' with { type: 'json' };
const wide = id => Math.round(Math.min(440, Math.sqrt(58000 * LOGO[id][0] / LOGO[id][1])));   // 每個字標看起來差不多大
const MANY = '零一二三四五六七八'[GAMES.length], esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cap = '<span class="cap" aria-hidden="true"><i></i></span>';
const facts = g => [['人數', g.players], ...(g.pace ? [] : [['一局', '約 ' + g.time]]), ['裝置', g.phone ? '電腦、手機' : '電腦'], ...(g.login ? [['登入', g.login]] : []), ...(g.load ? [['下載', g.load]] : []), ...(g.by ? [['製作', g.by]] : [])];
const card = (g, i) => `
      <article class="card" data-i="${i}" inert aria-labelledby="t-${g.id}">
        <h2 id="t-${g.id}"><img src="img/logo-${g.id}.webp" width="${LOGO[g.id][0]}" height="${LOGO[g.id][1]}" style="--w:${wide(g.id)}" alt="${esc(g.name)}" loading="lazy"><span>${esc(g.name)}</span></h2>
        <p class="line">${esc(g.line)}</p>
        <dl>${facts(g).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        <ul class="keys" aria-label="操作">${g.keys.map(([k, v]) => `<li><kbd>${esc(k)}</kbd>${esc(v)}</li>`).join('')}</ul>
        <a class="push" href="${g.url}"${g.phone ? '' : ' data-desk'}>${cap}<b>開始玩</b></a>
      </article>`;
// 牆上的海報：每張貼的高低、歪的角度、用哪種膠帶、怎麼黏都不一樣。膠帶一條是 [角度, 左右, 上下]，斜的黏角、直的跨過上緣
const TAPE = [[[-38, -9, -1.6], [44, -9, -1.4]], [[-84, -5, -2.4], [87, -4, -2.9]], [[-46, -10, -1], [33, -8, -2]], [[-31, -8, -2.2], [94, -5, -2.6]], [[-92, -4, -2.8], [39, -9, -1.7]], [[-42, -9, -1.3], [51, -10, -1]], [[-35, -8, -1.9], [47, -9, -1.5]]];
const hang = n => { const i = n % 7; const [[a, ax, ay], [b, bx, by]] = TAPE[i]; return Object.entries({ r: [-1.6, 1.1, -.6, 1.9, .9, -1.8, 1.3][i] + 'deg', y: [0, 34, 10, 46, 18, -8, 38][i] + 'px', s: [100, 94, 100, 92, 97, 100, 95][i] + '%', n: [7, 2, 15, 1, 4, 20, 12][i] + '%', c: [1, .25, .8, 0, .3, 0, .6][i], t: i * 5 % 6, u: (i * 5 + 3) % 6, w: [0, 1, 0, 3, 1, 2, 0][i], a: a + 'deg', ax: ax + '%', ay: ay + '%', b: b + 'deg', bx: bx + '%', by: by + '%' }).map(([k, v]) => `--${k}:${v}`).join(';'); };
const CURL = ['goddess'];   // 這張有一角翹起來，影子要照著紙的形狀（tools/paper.py）
const flyer = (g, i) => `
      <li style="${hang(i)}"><a href="${g.url}"><span class="sheet${CURL.includes(g.id) ? ' curl' : ''}"><img src="img/poster-${g.id}.webp" srcset="img/poster-${g.id}-s.webp 480w, img/poster-${g.id}.webp 960w" sizes="(max-width:700px) 44vw, min(29vw, 360px)" width="960" height="1440" alt="" loading="lazy" decoding="async"><b></b><i></i><i></i></span><span class="note"><h3>${esc(g.name)}</h3><p>${esc(g.kind)}</p><p class="meta"><span>${esc(g.players)}</span> <span>${esc(g.time)}</span> <span>${g.phone ? '電腦、手機' : '電腦'}</span></p>${g.by ? `<p>${esc(g.by)}製作</p>` : ''}</span></a></li>`;
const arrow = d => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="${d < 0 ? 'M15 4.5 7.5 12 15 19.5' : 'M9 4.5 16.5 12 9 19.5'}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const page = ({ css, main, v }) => `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>誒，來玩一下</title>
<meta name="description" content="DeyuGoGo 的${MANY}款網頁遊戲，用瀏覽器就能玩。">
<meta name="theme-color" content="#0a0d0c">
<link rel="canonical" href="https://deyugogo.github.io/game-center/">
<meta property="og:type" content="website"><meta property="og:title" content="誒，來玩一下"><meta property="og:description" content="DeyuGoGo 的${MANY}款網頁遊戲，用瀏覽器就能玩。"><meta property="og:url" content="https://deyugogo.github.io/game-center/"><meta property="og:image" content="https://deyugogo.github.io/game-center/img/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="zh_TW"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.svg" type="image/svg+xml"><link rel="icon" href="favicon.png" sizes="64x64" type="image/png"><link rel="apple-touch-icon" href="img/touch.png">
<link rel="preload" href="font.woff2?v=${v}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="img/push.webp" as="image">
<style>${css}</style>
<script>{ const c = document.documentElement.classList; c.add('js'); if (/^#(${SPOTS.map(g => g.id).join('|')})$/.test(location.hash)) c.add('deep');
    // 主程式沒載到：重來兩次，還是不行就只留照片和目錄
    addEventListener('error', e => { if (e.target.tagName !== 'SCRIPT' || !e.target.src.startsWith(location.origin)) return; const n = +sessionStorage.again || 0; if (n > 1) return c.add('flat'); sessionStorage.again = n + 1; setTimeout(() => location.reload(), 700 * (n + 1)); }, true); }</script>
<script type="module" src="${main}"></script>
</head>
<body>
<a class="skip" href="#list">跳到目錄</a>
<main>
  <section class="walk" aria-label="店裡">
    <i class="stop" id="top"></i>${SPOTS.map(g => `<i class="stop" id="${g.id}"></i>`).join('')}
    <div class="stage">
      <picture class="still"><source media="(max-aspect-ratio: 4/5)" srcset="img/still-tall.webp"><img src="img/still-wide.webp" width="1920" height="1280" alt="晚上的老電動間，一排白色大型電玩機台，牆上招牌寫著「誒，來玩一下」" fetchpriority="high"></picture>
      <img class="spot" alt="">
      <canvas aria-hidden="true"></canvas><img class="cover" alt="" hidden>
      <div class="ui">
        <p class="dark" aria-hidden="true">開燈中</p>
        <header class="bar">
          <a class="mark" href="#top" aria-label="回門口">${svg('line', { ink: 'currentColor', red: '#ff4a33', attr: 'aria-hidden="true"' })}</a>
          <button class="pause" type="button" hidden>暫停畫面</button>
          <a class="more" href="#list">目錄</a>
        </header>
        <div class="hello">
          <h1>誒，來玩一下</h1>
          <p>DeyuGoGo 的${MANY}款網頁遊戲</p>
          <a class="push wait" href="#${GAMES[0].id}">${cap}<b>開燈中</b></a><span class="or"></span>
        </div>
${GAMES.map(card).join('')}
${SPARE ? `      <article class="card empty" data-i="${GAMES.length}" inert><h2><span>調整中</span></h2><p class="line">下一款還在做。</p><a class="plain" href="#list">看目錄</a></article>
` : ''}        <button class="turn prev" type="button" aria-label="上一台" hidden>${arrow(-1)}</button><button class="turn next" type="button" aria-label="下一台" hidden>${arrow(1)}</button>
        <nav class="names" aria-label="機台"><i class="ball" aria-hidden="true"></i>${SPOTS.map(g => `<a href="#${g.id}">${esc(g.name)}</a>`).join('')}</nav>
        <span class="tag" aria-hidden="true"></span>
      </div>
    </div>
  </section>
  <section class="list" id="list" aria-labelledby="t-list">
    <div class="beam" aria-hidden="true"></div>
    <h2 id="t-list"><span class="slip">目錄</span></h2>
    <ul class="wall">${GAMES.map(flyer).join('')}
${SPARE ? '<li class="paper" style="--r:-1.4deg"><img src="img/paper.webp" width="600" height="600" alt="手寫的「調整中」" loading="lazy" decoding="async"></li>' : ''}
    </ul>
  </section>
</main>
<footer>
  <div><a class="mark" href="#top" aria-label="回門口">${sticker('stack', 'aria-hidden="true"')}</a>
  <p class="slip"><a href="https://github.com/DeyuGoGo">GitHub：DeyuGoGo</a></p><p class="slip fine">字型：jf open 粉圓（<a href="font-license.txt">OFL</a>）</p></div>
</footer>
</body>
</html>
`;
// 網址打錯時看到的頁面（GitHub Pages 會拿 404.html 來用）：最後一台「調整中」當背景
export const lost = ({ v }) => `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>沒有這一頁</title>
<meta name="robots" content="noindex">
<base href="/game-center/">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<style>
@font-face { font-family: Huninn; src: url(font.woff2?v=${v}) format("woff2"); font-display: swap; }
html { background: #050706; color: #f6f1e5; font: 23px/1.5 Huninn, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif; }
body { margin: 0; min-height: 100vh; min-height: 100svh; background: url(img/at-next.webp) 0 50% / cover no-repeat; }
main { position: absolute; left: 37vw; top: 33vh; } h1 { margin: 0; font-size: clamp(30px, 3vw, 54px); font-weight: 400; line-height: 1.2; } p { margin: 18px 0 26px; }
a { display: inline-flex; align-items: center; min-height: 48px; padding: 0 24px; border-radius: 24px; background: #f6f1e5; color: #1c1813; font-size: 18px; text-decoration: none; } a:focus-visible { outline: 3px solid #ffd54a; outline-offset: 5px; }
@media (max-aspect-ratio: 6/5) { body { background: linear-gradient(transparent 46%, rgb(6 8 7 / .7) 64%, rgb(6 8 7 / .94)), url(img/at-next-s.webp) 50% 0 / cover no-repeat; } main { left: 0; right: 0; top: auto; bottom: 10vh; text-align: center; } h1 { font-size: 44px; } } @media (max-height: 560px) and (min-aspect-ratio: 6/5) { html { font-size: 19px; } main { top: 26vh; } p { margin: 8px 0 14px; } }
</style>
</head>
<body><main><h1>沒有這一頁</h1><p>網址可能打錯了。</p><a href="./">回店裡</a></main></body>
</html>
`;
