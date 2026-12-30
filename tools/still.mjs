// 用網頁自己的 3D 店面拍靜態圖：載入前先看到的那張（燈還沒開）、分享用的縮圖、目錄頂上的日光燈與頁尾的牆腳；順便做小圖示。先跑 build.mjs。
import { execFileSync } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs'; import { serve } from './serve.mjs'; import { front } from '../src/path.js'; import { SPARE, SPOTS } from '../src/games.js'; import { CABS, LAST } from '../src/scene/layout.js';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), DOCS = join(ROOT, process.env.SITE ?? 'docs'), TMP = join(ROOT, 'work/still'), PY = process.env.PYTHON ?? join(process.env.HOME, '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3'); mkdirSync(TMP, { recursive: true });
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#f4ecd8"/><path d="M29 24h6v25h-6z" fill="#1b1b1f"/><ellipse cx="32" cy="50.5" rx="18" ry="6" fill="#1b1b1f"/><circle cx="32" cy="21" r="14" fill="#de3522"/><circle cx="27" cy="16" r="3.8" fill="#ff9f8a"/></svg>`;
writeFileSync(join(DOCS, 'favicon.svg'), ICON);
const s = await serve(DOCS), b = await launch();
const SHOTS = [['still-wide', 1920, 1280, 0, 2], ['still-tall', 540, 1080, 0, 2], ['share', 1200, 630, .5, 2],
  ['beam', 1170, 319, .45, 3, [[-2.6, 2.35, 1.72], [2.1, 2.72, 1.72], [-.36789, .36789, .17495, -.02567]]],
  ['foot', 1170, 360, .85, 3, [[LAST + 1.76, .62, 4.35], [LAST + 1.76, .165, 0], [-.2958, .2958, .091, -.091]]],
  ['foot-m', 1160, 560, .85, 2, [[LAST + 1.751, .62, 4.35], [LAST + 1.751, .449, 0], [-.2952, .3055, .1217, -.1683]]],
  ['foot-s', 390, 480, .85, 3, [[LAST + 2.461, .62, 4.35], [LAST + 2.461, .449, 0], [-.1437, .1437, .1768, -.1768]]]];   // 後面兩格：站的位置、看的點、畫面範圍（左右上下）；第幾站
// 每一站各一張，直接打開某一台時先放（style.css 的 .spot）：橫的從機台左邊 .65 公尺到右邊 1.95 公尺，直的寬高比 .8
SPOTS.forEach(({ id }, i) => { const row = !SPARE || i < CABS - 1;
  const q = front(i, row ? 1.6 : 1.75), m = .6 / 1.07, [t, b, l, r] = q.box, d = front(i, .4615), [T, B] = d.box, x = (T - B) * .4;
  SHOTS.push([`at-${id}`, row ? 1080 : 1000, row ? 444 : 571, row ? .18 : .278, 2, [q.pos, q.look, row ? [-.65 * m, 1.95 * m, t, b] : [l, r, t, b]], i + 1], [`at-${id}-s`, 480, 600, .18, 2, [d.pos, d.look, [-x, x, T, B]], i + 1]);
});
const shoot = async ([name, w, h, power, ratio, cam, at = 0]) => {
  const p = await b.newPage({ viewport: { width: w, height: h } }); await p.addInitScript(() => { document.documentElement ? document.documentElement.dataset.still = 1 : new MutationObserver((_, o) => { if (document.documentElement) { document.documentElement.dataset.still = 1; o.disconnect(); } }).observe(document, { childList: true }); });
  await p.goto(s.url); await p.waitForFunction('window.shop', null, { timeout: 30000 });
  const png = await p.evaluate(async ([power, ratio, cam, at, spare]) => { const S = window.shop, U = S.shop.mat.cab.uniforms; S.ratioCap = ratio; S.resize(); U.uPower.value = power; S.shop.mat.crt.uniforms.uTrue.value = at ? 1 : .5; S.p = S.goal = 0; S.aim();
    if (at) { const id = S.games[at - 1]?.id, dim = innerWidth > innerHeight && at === spare ? .7 : 0; for (let i = 0; i < S.lit.length; i++) { S.lit[i] = i === at - 1 ? 1 : dim; S.on[i] = S.games[i] ? S.lit[i] : 0; } if (id) { S.feed.want = id; await S.feed.frozen(at - 1, id, S.feed.turn); S.shop.mat.crt.uniforms.uClearMix.value = 1; } }
    if (cam) { const C = S.shop.camera, [eye, look, [l, r, t, b]] = cam, n = .05; C.position.set(...eye); C.lookAt(...look); C.projectionMatrix.makePerspective(l * n, r * n, t * n, b * n, n, 60); C.projectionMatrixInverse.copy(C.projectionMatrix).invert(); C.updateMatrixWorld(); }
    S.shop.fresh = true; S.shop.render(0); return S.canvas.toDataURL('image/png').slice(22); }, [power, ratio, cam, at, SPARE ? CABS : 0]);
  writeFileSync(join(TMP, name + '.png'), Buffer.from(png, 'base64')); await p.close();
};
const only = process.argv.slice(2), todo = SHOTS.filter(([n]) => !only.length || only.some(o => n.startsWith(o)));   // 一次開四頁，顯示卡才不會塞住
await Promise.all([...[0, 1, 2, 3].map(async k => { for (let i = k; i < todo.length; i += 4) await shoot(todo[i]); }), (async () => { for (const [name, n] of [['touch', 180], ['favicon', 64]]) { const p = await b.newPage({ viewport: { width: n, height: n } }); await p.setContent(`<style>body{margin:0;background:${n > 100 ? '#f4ecd8' : 'transparent'}}svg{display:block;width:${n}px;height:${n}px}</style>${ICON}`); await p.screenshot({ path: join(TMP, name + '.png'), omitBackground: true }); await p.close(); } })()]);
await b.close(); s.close();
execFileSync(PY, ['-c', `import sys, shutil; from PIL import Image
T, D, A, names = sys.argv[1:]; o = lambda n: Image.open(f'{T}/{n}.png').convert('RGB')
def cat(im, x, y, k):   # 店貓是貼上去的照片：x、y 是前腳著地的點，k 是縮放（原圖寬 1024 等於 420 格）
    c = Image.open(A + '/cat.webp').convert('RGBA'); c = c.resize((round(420*k), round(630*k)), Image.LANCZOS); im.paste(c, (round(x - 205*k), round(y - 464*k)), c); return im
for n in names.split(','): im = o(n); im.resize((im.width*9//10, im.height*9//10), Image.LANCZOS).save(f'{D}/img/{n}.webp', quality=74, method=6)
o('still-wide').resize((1920, 1280), Image.LANCZOS).save(D + '/img/still-wide.webp', quality=82, method=6); o('still-tall').resize((1080, 2160), Image.LANCZOS).save(D + '/img/still-tall.webp', quality=80, method=6)
o('beam').resize((2340, 638), Image.LANCZOS).save(D + '/img/beam.webp', quality=86, method=6); cat(o('foot').resize((2340, 720), Image.LANCZOS), 2121, 555.5, .7031).save(D + '/img/foot.webp', quality=86, method=6); cat(o('foot-m').resize((1740, 840), Image.LANCZOS), 1561.7, 685.1, .5187).save(D + '/img/foot-m.webp', quality=86, method=6); cat(o('foot-s').resize((780, 960), Image.LANCZOS), 573.4, 791.8, .4862).save(D + '/img/foot-s.webp', quality=84, method=6); o('share').resize((1200, 630), Image.LANCZOS).save(D + '/img/share.jpg', quality=88, optimize=True, progressive=True); shutil.copy(T + '/touch.png', D + '/img/touch.png'); shutil.copy(T + '/favicon.png', D + '/favicon.png')`, TMP, DOCS, join(ROOT, 'art'), SPOTS.flatMap(({ id }) => [`at-${id}`, `at-${id}-s`]).join()]);
console.log('靜態圖好了');
