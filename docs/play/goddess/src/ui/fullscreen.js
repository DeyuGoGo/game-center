// 全螢幕：開頭畫面的按鈕和設定頁共用。
export const canFull = () => !!document.fullscreenEnabled, isFull = () => !!document.fullscreenElement;
export async function goFull(on = !isFull()) {
  if (!on) { if (isFull()) await document.exitFullscreen(); return; }
  await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  await navigator.keyboard?.lock?.(['Escape']).catch(() => {}); // Esc 留給遊戲開選單，按住一樣能離開全螢幕；不支援的瀏覽器就照舊
}
// 進出全螢幕時（按鈕、Esc、F11 都算）通知一聲。node 不在畫面上就不用再理了
export function onFull(node, run) {
  const tell = () => { if (node.isConnected) run(); else document.removeEventListener('fullscreenchange', tell); };
  document.addEventListener('fullscreenchange', tell); run();
}
