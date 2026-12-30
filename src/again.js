// GitHub 第一次送檔案偶爾會回 503。這裡檔案多，漏一個就開不起來，所以等一下再拿，最多再試四次。
export const nap = n => new Promise(go => setTimeout(go, 400 * 2 ** n * (.7 + Math.random() * .6))); const MOST = 4, bare = window.fetch.bind(window);
export const own = u => { try { const v = new URL(u, document.baseURI); return v.origin === location.origin && v.protocol.startsWith('http') ? v : null; } catch { return null; } };

// 用法跟 fetch 一樣；別的網站的、不是拿檔案的照原本
export async function get(what, how) {
  const most = (how?.method ?? what.method ?? 'GET').toUpperCase() === 'GET' && own(what.url ?? what) ? MOST : 0;
  for (let n = 0; ; n++) {
    try { const r = await bare(what instanceof Request ? what.clone() : what, n ? { ...how, cache: 'reload' } : how); if (n >= most || r.status < 500 && r.status !== 429) return r; }
    catch (e) { if (n >= most || e.name === 'AbortError') throw e; }
    await nap(n);
  }
}
export async function take(url) { const r = await get(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return r; }

// 圖片的 error 事件：還能再試就先擋下來，換個網址重拿
const tried = new WeakMap();
export function again(e) {
  const i = e.target, v = i instanceof HTMLImageElement && i.src && own(i.src), n = tried.get(i) ?? 0; if (!v || n >= MOST) return;
  e.stopImmediatePropagation(); tried.set(i, n + 1); const was = i.src; v.searchParams.set('again', n + 1); nap(n).then(() => { if (i.src === was) i.src = v.href; });
}

// 程式或樣式漏掉沒辦法單獨補，整頁重來，最多兩次；keep 是重來之前要留住的東西
const KEY = 'again'; let broke = false;
export function redo(keep) {
  if (broke) return; broke = true; let n; try { n = +sessionStorage.getItem(KEY); if (n > 1) return; sessionStorage.setItem(KEY, n + 1); } catch { return; }   // 不給存就數不了，不重來
  keep?.(); nap(n + 1).then(() => location.reload());
}
export const opened = () => { if (!broke) try { sessionStorage.removeItem(KEY); } catch { /* 沒存過 */ } };
