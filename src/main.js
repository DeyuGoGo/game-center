// 頁面本身：捲動、按鈕、鍵盤。店面 3D 在 stage.js，載好才接上；載不了就只剩照片跟目錄，一樣能玩。
import { again, opened, redo } from './again.js';
import { GAMES, SPOTS } from './games.js';
const root = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const walk = $('.walk'), box = $('.stage'), canvas = $('canvas'), ui = $('.ui'), hello = $('.hello'), cards = $$('.card'), names = $$('.names a'), stops = $$('.stop'), tag = $('.tag'), pause = $('.pause'), cover = $('.cover'), [prev, next] = $$('.turn'), LAST = stops.length - 1;
const still = matchMedia('(prefers-reduced-motion: reduce)'), touchy = matchMedia('(hover: none), (pointer: coarse)');
let shop = null, step = 1, top = 0, glide = 0, timer = 0, touch = null, here = -1, hand = -1;   // hand：鍵盤走到哪一站，到了把焦點放過去

const measure = () => { top = walk.getBoundingClientRect().top + scrollY; step = stops[1].offsetTop - stops[0].offsetTop || 1; };
const where = () => clamp((scrollY - top) / step, 0, LAST);
const stopGlide = () => { cancelAnimationFrame(glide); glide = 0; };
function slide(k) { stopGlide(); const from = scrollY, to = top + k * step, t0 = performance.now(), time = still.matches ? 0 : 340; const tick = now => { const t = time ? Math.min(1, (now - t0) / time) : 1; scrollTo(0, from + (to - from) * (1 - (1 - t) ** 3)); glide = t < 1 ? requestAnimationFrame(tick) : 0; if (!glide) settled(k); }; glide = requestAnimationFrame(tick); }
// 直接跳到第 k 站，鏡頭自己走過去
function jump(k, focus) { k = clamp(k, 0, LAST); stopGlide(); clearTimeout(timer); scrollTo({ top: top + k * step, behavior: 'instant' }); settled(k); hand = focus ? k : -1; if (shop) { shop.goal = k; shop.dirty = true; } }
function settled(k) { rest = k; const h = k ? '#' + stops[k].id : ''; if (location.hash !== h) history.replaceState(history.state, '', h || location.pathname + location.search); }
// 停在兩台中間的話：離開原本那台超過兩成就走到下一台，不到就回去
const PULL = .2; let rest = 0, below = false;   // below：已經捲到目錄
function settle() { if (!shop || touch || glide || turning) return; const p = (scrollY - top) / step; if (p < 0 || p > LAST) return; const k = Math.round(p); if (Math.abs(p - k) * step < 1) return settled(k); slide(clamp(p > rest ? Math.floor(p + 1 - PULL) : Math.ceil(p - 1 + PULL), 0, LAST)); }
addEventListener('scroll', () => { if (turning) return; below = scrollY > top + LAST * step + 40; if (shop) shop.goal = where(); else early(); if (!glide) { clearTimeout(timer); timer = setTimeout(settle, 120); } }, { passive: true });
for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, () => { stopGlide(); if (turning) { clearTimeout(turning); turning = 0; } }, { passive: true });
// 滑鼠滾輪一格就是一台，馬上走；觸控板照原本的捲動
let fine = 0, notch = 0;
box.addEventListener('wheel', e => {
  if (!shop || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; const now = performance.now();
  if (e.deltaMode === 0 && (!e.wheelDeltaY || e.wheelDeltaY % 120)) { fine = now; return; } if (now - fine < 300) return;
  const p = (scrollY - top) / step, k = Math.round(p) + Math.sign(e.deltaY); if (p > LAST + .01 || k < 0 || k > LAST) return; e.preventDefault(); if (now - notch > 110) { notch = now; jump(k); }
}, { passive: false });

// 左右滑
box.addEventListener('touchstart', e => { if (e.touches.length > 1) return (touch = null); const t = e.touches[0]; touch = [t.clientX, t.clientY]; }, { passive: true });
box.addEventListener('touchend', e => { const s = touch; touch = null; if (!s || !shop) return; const t = e.changedTouches[0], dx = t.clientX - s[0], dy = t.clientY - s[1]; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) jump(Math.round(where()) + (dx < 0 ? 1 : -1)); else { clearTimeout(timer); timer = setTimeout(settle, 160); } }, { passive: true });
box.addEventListener('touchcancel', () => { touch = null; });
// 方向鍵、翻頁鍵、空白鍵都是一次一台；走到底再按就到目錄。按著不放也是一台一台走
const KEYS = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1, ' ': 1 }; let struck = 0, busy = 0;   // busy：正捲去目錄，途中再按不要打斷
addEventListener('keydown', e => {
  const way = e.key === ' ' && e.shiftKey ? -1 : KEYS[e.key], p = (scrollY - top) / step; if (way > 0 && e.timeStamp < busy) return e.preventDefault(); if (!way || !shop || e.altKey || e.ctrlKey || e.metaKey || scrollY > top + LAST * step + (way < 0 && !e.key.startsWith('Arrow') ? innerHeight + 60 : 40) || e.key === ' ' && e.target.closest?.('a, button')) return;
  e.preventDefault(); if (e.repeat && e.timeStamp - struck < 320) return; struck = e.timeStamp; const k = p > LAST + .01 && way < 0 ? LAST : Math.round(where()) + way;
  if (k > LAST) { if (e.key !== 'ArrowRight') { busy = e.timeStamp + 700; $('.list').scrollIntoView({ behavior: still.matches ? 'instant' : 'smooth' }); } return; } jump(k, hand >= 0 || box.contains(document.activeElement));
});
for (const a of $$('a[href^="#"]', box)) a.addEventListener('click', e => { const k = stops.findIndex(s => '#' + s.id === a.getAttribute('href')); if (k < 0 || !shop) return; e.preventDefault(); jump(k, e.detail === 0); });
prev.onclick = e => { const k = Math.round(where()) - 1; jump(k, k < 1 && e.detail === 0); }; next.onclick = () => jump(Math.round(where()) + 1);

// 文字跟著鏡頭走
function follow(s) {
  const p = s.p, to = Math.round(s.goal), set = (e, k, v) => { if (e['_' + k] !== v) { e['_' + k] = v; e.style.setProperty(k, v); } }, f = n => n.toFixed(3);
  const end = smooth(GAMES.length + .3, GAMES.length + .8, p); set(ui, '--near', f(smooth(.2, .7, p))); set(ui, '--end', f(end)); set(ui, '--in', f(smooth(.4, .8, p))); set(hello, '--hi', f(1 - smooth(.06, .4, p))); hello.inert = p > .4;
  cards.forEach((c, i) => { const d = i + 1 - p, off = i + 1 !== to || Math.abs(d) > .22; if (Math.abs(d) < .6) set(c, '--x', (d * 190).toFixed(1) + 'px'); if (c.inert !== off) c.inert = off; });
  const x = clamp(p, 1, names.length), i = Math.min(Math.floor(x), names.length - 1); if (names[0].offsetParent) { const c = n => names[n].offsetLeft + names[n].offsetWidth / 2, t = x - i; set(ui, '--bx', (c(i - 1) + (c(i) - c(i - 1)) * t).toFixed(1) + 'px'); }
  const k = Math.round(p); if (k !== here) { here = k; names.forEach((n, j) => j === k - 1 ? n.setAttribute('aria-current', 'true') : n.removeAttribute('aria-current')); prev.hidden = next.hidden = k === 0; next.disabled = k === LAST; root.classList.toggle('inside', k > 0); }
  if (hand >= 0 && to === hand && Math.abs(p - hand) < .1) { const c = hand ? cards[hand - 1] : hello; hand = -1; c.inert = false; $('a', c).focus({ preventScroll: true }); }
  // 鏡頭在走：指著的那台先放掉，等滑鼠真的動了再重算，不然標籤會黏在畫面上
  if (s.hot >= 0 && (Math.abs(s.v) > .05 || s.push)) point(-1);
  label(s);
}
function label(s) { const i = s.hot, show = i >= 0 && i < GAMES.length && (s.p < .4 || i !== here - 1); if (show) { const [x, y] = s.place(i, 1.66, .42); tag.textContent = GAMES[i].name; const w = tag.offsetWidth; tag.style.transform = `translate(${clamp(x - w / 2, 12, s.w - w - 12).toFixed(1)}px, ${Math.max(70, y - 44).toFixed(1)}px)`; } tag.classList.toggle('show', show); }

// 滑鼠：指到哪台哪台亮，點了走過去；已經在前面就直接開始
const at = e => { const r = here > 0 && Math.abs(shop.p - here) < .3 && cards[here - 1].getBoundingClientRect(); return r && e.clientX > r.left - 30 && e.clientX < r.right + 30 && e.clientY > r.top - 30 && e.clientY < r.bottom + 30 ? -1 : shop.pick(e.clientX, e.clientY - box.getBoundingClientRect().top); };
const point = i => { if (i === shop.hot) return; shop.hot = i; shop.dirty = true; root.classList.toggle('hot', i >= 0); };
canvas.addEventListener('pointermove', e => { if (shop && e.pointerType !== 'touch' && Math.abs(shop.v) < .05) point(at(e)); });
box.addEventListener('pointermove', e => { if (shop && e.pointerType !== 'touch') shop.point(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
canvas.addEventListener('pointerleave', () => { if (shop) point(-1); });
canvas.addEventListener('click', e => { if (!shop) return; const i = at(e); if (i < 0) return; if (Math.abs(shop.p - 1 - i) < .1) { $('.push', cards[i])?.click(); } else jump(i + 1); });
// 鑽進螢幕，最後那一格帶去遊戲頁當底圖（站內的才接得起來，別的網站就淡成它開場的顏色 first）
function play(i) {
  if (root.classList.contains('going')) return; const url = GAMES[i].url, home = !/^https?:/.test(url); if (!shop || still.matches) { location.href = url; return; }
  root.classList.add('going'); root.classList.toggle('away', new URL(url, location.href).origin !== location.origin); root.style.setProperty('--first', GAMES[i].first ?? '#000'); shop.enter(i, async () => {
    const pic = shop.snap(); if (home) try { sessionStorage.setItem('shop', pic); } catch { /* 存不下就算了 */ }
    // 換頁那一下瀏覽器會先收掉 3D 畫布，露出一片白：先蓋上最後那一格的照片再走
    cover.src = pic; await cover.decode().catch(() => {}); cover.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => { location.href = url; }));
  });
}
// 只能用電腦玩的：手機上改成把連結傳到電腦
if (touchy.matches) for (const a of $$('.push[data-desk]')) {
  const b = $('b', a); b.textContent = '傳到電腦'; a.classList.add('desk');
  a.addEventListener('click', async e => { e.preventDefault(); e.stopImmediatePropagation(); const url = a.href, title = $('h2', a.closest('.card')).textContent.trim();
    try { if (navigator.share) return await navigator.share({ title, url }); await navigator.clipboard.writeText(url); b.textContent = '已複製連結'; setTimeout(() => { b.textContent = '傳到電腦'; }, 2400); } catch (err) { if (err.name !== 'AbortError') location.href = url; } });
}
cards.forEach((c, i) => $('.push', c)?.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !shop) return; e.preventDefault(); play(i); }));
addEventListener('pageshow', e => { if (e.persisted) { root.classList.remove('going', 'away'); cover.hidden = true; shop?.reset(); nap(); resized(); } });
// 指著、選到「開始玩」：機台上的 START 跟著亮
cards.forEach((c, i) => { const b = $('.push', c); if (!b) return; const set = on => () => { if (shop) shop.ready = on ? i : -1; }; for (const e of ['pointerenter', 'pointerdown', 'focus']) b.addEventListener(e, set(true)); for (const e of ['pointerleave', 'pointercancel', 'blur']) b.addEventListener(e, set(false)); });
// 看得到店面才跑
let seen = true; const nap = () => shop?.sleep(document.hidden || !seen); document.addEventListener('visibilitychange', nap);
const say = () => { pause.textContent = shop.held ? '播放畫面' : '暫停畫面'; }; pause.onclick = () => { shop.hold(!shop.held); say(); };
// 瀏覽器不給自動播（例如手機省電模式）：等第一次點下去再播
function blocked() { say(); const go = e => { if (pause.contains(e.target)) return; removeEventListener('click', go, true); if (shop?.held) { shop.hold(false); say(); } }; addEventListener('click', go, true); pause.addEventListener('click', () => removeEventListener('click', go, true), { once: true }); }
// 轉手機、改視窗大小：站在哪台就還是哪台。iPhone 的 Safari 會分幾次改版面，捲動位置也自己動，所以先記住原本那台，等它停下來再對一次
let turning = 0, keep = -1, size = '';
function resized() { const now = [walk.offsetWidth, walk.offsetHeight, canvas.clientHeight].join(); if (now === size) return; const first = !size; size = now; if (first) return; if (!turning) keep = below ? -1 : rest; clearTimeout(turning); turning = setTimeout(() => { turning = 0; fit(); }, 450); fit(); }
function fit() { measure(); shop?.resize(); if (keep >= 0) jump(keep); else if (shop) shop.goal = where(); if (shop) shop.paint(); else early(); }

function able() { try { const g = document.createElement('canvas').getContext('webgl2'); return !!g && !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')) && g.getParameter(g.MAX_TEXTURE_SIZE) >= 4096; } catch { return false; } }
async function open() {
  if (!able()) return root.classList.add('flat'); const go = $('.push', hello), or = $('.or', hello), dark = $('.dark'), late = setTimeout(() => shop || root.classList.add('flat'), 60000);
  try {
    const { Stage } = await import('./stage.js').catch(e => { redo(); throw e; }); opened(); measure();
    const s = new Stage(canvas, { games: GAMES, palette: SPOTS.map(g => g.palette), calm: still.matches, at: where(), onMove: follow, onBlock: blocked }); await s.load(t => { or.textContent = Math.round(t * 100) + '%'; dark.textContent = '開燈中 ' + or.textContent; }); clearTimeout(late); root.classList.remove('flat'); go.classList.remove('wait'); $('b', go).textContent = '逛一圈'; or.textContent = '或往下滑'; window.shop = shop = s; measure(); shop.p = shop.goal = where(); rest = Math.round(shop.p);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); shop.sleep(true); shop = null; root.classList.remove('on'); root.classList.add('flat'); });
    if (root.dataset.still) return; s.start({ flicker: where() < .5 }); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('on'))); pause.hidden = false; say(); follow(s);
     new IntersectionObserver(([e]) => { seen = e.isIntersecting; nap(); }).observe(box);
    clearTimeout(timer); timer = setTimeout(settle, 400);
  } catch (e) { console.error(e); root.classList.add('flat'); }
}
const shot = $('.spot'), upright = matchMedia('(max-aspect-ratio: 6/5)'), spot = k => { const url = `img/at-${stops[k].id}${upright.matches ? '-s' : ''}.webp`; if (shot.getAttribute('src') !== url) shot.src = url; };
// 3D 還沒好的時候：捲到哪台就先看哪台的文字，按鈕也能用
function early() { if (shop || root.classList.contains('flat')) return; const k = rest = Math.round(where()); root.classList.toggle('deep', k > 0); root.classList.toggle('last', k === LAST); if (k > 0) spot(k); hello.inert = k > 0; cards.forEach((c, i) => { c.style.setProperty('--x', '0px'); c.inert = i !== k - 1; }); }
// 圖片漏掉的再拿一次；有些在這支程式跑之前就失敗了
addEventListener('error', again, true); for (const i of document.images) if (i.complete && i.currentSrc && !i.naturalWidth) i.src += '';
measure(); early(); resized(); addEventListener('resize', resized); const sizes = new ResizeObserver(resized); sizes.observe(canvas); sizes.observe(walk); open();
