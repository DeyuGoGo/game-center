// 站內遊戲共用（build.mjs 打包成 docs/play/door.js）：
// 進來時先留著機台螢幕上最後那一格，遊戲準備好了再淡掉；開頭畫面的角落放一塊「回店裡」。
// 設定寫在 script 標籤上：id＝哪一台、show＝看得到這個元素時才放牌子、done＝出現這個元素（前面加 ! 是消失）就算準備好、loader＝遊戲自己的載入畫面
import { again, get, opened, own, redo } from './again.js';
const me = document.currentScript, { id, show, done, loader } = me.dataset, root = document.documentElement, shop = new URL('../', me.src).href; let pic = null;
try { pic = sessionStorage.getItem('shop'); sessionStorage.removeItem('shop'); } catch { /* 不給存就不留底圖 */ }
// 遊戲自己抓的檔案、圖片漏掉了也照樣再拿；程式或樣式漏掉就整頁重來，底圖留著
window.fetch = get; const guard = i => (i.addEventListener('error', again), i); window.Image = new Proxy(window.Image, { construct: (T, a) => guard(new T(...a)) });
for (const k of ['createElement', 'createElementNS']) { const make = document[k]; document[k] = function (...a) { const e = make.apply(this, a); return e instanceof HTMLImageElement ? guard(e) : e; }; }
addEventListener('error', e => { const t = e.target; if (t.tagName === 'SCRIPT' && own(t.src) || t.rel === 'stylesheet' && own(t.href)) redo(() => { if (pic) sessionStorage.setItem('shop', pic); }); else again(e); }, true); addEventListener('DOMContentLoaded', opened);
const css = document.createElement('style'); css.textContent = `
@font-face { font-family: "Shop"; src: url(${shop}font.woff2) format("woff2"); font-display: swap; }
.to-shop { position: fixed; z-index: 60; right: max(16px, env(safe-area-inset-right)); top: max(16px, env(safe-area-inset-top)); display: none; align-items: center; gap: 9px; min-height: 44px; padding: 0 18px 0 14px; border-radius: 22px; background: #f3ead2; color: #17181a; font: 17px/1 Shop, sans-serif; letter-spacing: 0; text-decoration: none; box-shadow: 0 2px 12px rgb(0 0 0 / .4); }
.to-shop::before { content: ""; width: 14px; height: 14px; border-radius: 50%; background: radial-gradient(circle at 36% 30%, #ffb3a4, #e5341f 42%, #9c1c0d); }
.to-shop:focus-visible { outline: 3px solid #ff5a41; outline-offset: 3px; } @media (hover: hover) { .to-shop:hover { background: #fff; } }
body:has(${show}) .to-shop { display: inline-flex; }
/* 底圖一層、壓暗一層，兩層一起淡掉。很快就好的遊戲看不到壓暗那一步 */
.from-shop::before, .from-shop::after { content: ""; position: fixed; inset: 0; z-index: 97; pointer-events: none; transition: opacity .45s; } .from-shop::before { background: #000 var(--shop) center / cover; } .from-shop::after { z-index: 98; background: rgb(8 9 14 / .66); animation: shop-dim .5s .5s both; } .shop-gone::before, .shop-gone::after { opacity: 0; }
@keyframes shop-dim { from { background-color: transparent; color: transparent; } } ${loader ? `.from-shop ${loader} { z-index: 99; background: none; animation: shop-dim .5s .5s both; }` : ''}`;
me.after(css);
if (pic) {
  root.style.setProperty('--shop', `url(${pic})`); root.classList.add('from-shop'); const t0 = performance.now(), ok = () => done[0] === '!' ? document.body && !document.querySelector(done.slice(1)) : document.querySelector(done);
  const look = () => { if (!ok() && performance.now() - t0 < 60000) return requestAnimationFrame(look); requestAnimationFrame(() => { root.classList.add('shop-gone'); setTimeout(() => { root.classList.remove('from-shop', 'shop-gone'); root.style.removeProperty('--shop'); }, 500); }); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', look) : look();
}
addEventListener('DOMContentLoaded', () => {
  const a = document.createElement('a'), n = history.length, back = document.referrer.split('#')[0].replace(/index\.html$/, '') === shop; a.className = 'to-shop'; a.href = `${shop}#${id}`; a.textContent = '回店裡'; document.body.append(a);
  a.addEventListener('click', e => { if (back && n > 1 && history.length === n && !(e.metaKey || e.ctrlKey || e.shiftKey)) { e.preventDefault(); history.back(); } });
});
