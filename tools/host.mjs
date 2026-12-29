// 把放在自己電腦上的遊戲複製一份到 docs/play/。只拿執行用的檔案；原本的資料夾只讀不改。
// 用法：host.mjs [代號…]
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const FUN = join(import.meta.dirname, '../..'), OUT = join(import.meta.dirname, '..', process.env.PLAY ?? 'docs/play');
const GAMES = {
  burp: { from: 'Game21', door: 'data-show="#panel.title" data-done="!#boot" data-loader="#boot"', take: ['index.html', 'style.css', 'src', 'assets', 'vendor'] },
  goddess: { from: 'Game25', door: 'data-show=".screen.title:not(.off)" data-done="#loading:is(.done, .slide)" data-loader="#loading"', take: ['index.html', 'favicon.svg', 'src', 'ui', 'assets', 'vendor'], fix: {
    // 靜態網站沒有連線伺服器：開頭只留「自己玩」
    'src/ui/title.js': [["        button('.main', '開房間', () => app.host(), '把代碼給朋友，最多 8 個人'),\n", ''], [/        el\('form\.join'.*'加入'\)\),\n/, ''], ["button('', '自己玩'", "button('.main', '自己玩'"]] } },
  mid: { from: 'Game11/v2', door: 'data-show="#lobby:not([hidden])" data-done="#roster > *"', take: ['index.html', 'style.css', 'src'], fix: { 'index.html': [['<title>中路合戰 v2</title>', '<title>中路合戰</title>']], 'style.css': [['#console { position: absolute;', '#console { grid-template-rows: minmax(0, 1fr); position: absolute;']] } },
  trio: { from: 'Game9', door: 'data-show="#panel" data-done="#panel > *" data-low', take: ['index.html', 'style.css', 'src', 'art/battle', 'art/fields', 'art/portraits'], fix: { 'index.html': [['<title>三人小隊｜戰鬥原型</title>', '<title>三人小隊</title>']] } }
};
const skip = f => !/(^|\/)(\.DS_Store|\.git|node_modules)(\/|$)|\.(md|map|psd|py|flac)$/.test(f);
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(GAMES)) {
  const g = GAMES[id], to = join(OUT, id), from = join(FUN, g.from), fixed = {};
  // 先確認來源都在、要改的字都找得到，才動現有的那份
  for (const f of g.take) if (!existsSync(join(from, f))) throw new Error(`${id} 少了 ${f}`);
  for (const [f, list] of Object.entries(g.fix ?? {})) { let s = readFileSync(join(from, f), 'utf8'); for (const [a, b] of list) { const n = s.replace(a, b); if (n === s) throw new Error(`${id}/${f} 找不到要改的那段：${a}`); s = n; } fixed[f] = s; }
  rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
  for (const f of g.take) cpSync(join(from, f), join(to, f), { recursive: true, filter: skip }); for (const [f, s] of Object.entries(fixed)) writeFileSync(join(to, f), s);
  const page = join(to, 'index.html'), html = readFileSync(page, 'utf8'); if (!html.includes('</title>')) throw new Error(`${id} 的網頁沒有標題，不知道牌子要接在哪`);
  // 網頁底色先寫死成黑的，換頁那一下才不會閃白
  writeFileSync(page, html.replace(/<html(?![^>]*style)/, '<html style="background:#050706"').replace('</title>', () => `</title>\n<script src="../door.js" data-id="${id}" ${g.door}></script>${/rel=["']?(shortcut )?icon/.test(html) ? '' : '\n<link rel="icon" href="../../favicon.svg" type="image/svg+xml">'}`));
  if (existsSync(join(to, 'vendor')) && !walk(join(to, 'vendor')).some(f => /licen[sc]e/i.test(f))) cpSync(join(import.meta.dirname, '../node_modules/three/LICENSE'), join(to, 'vendor/three-LICENSE.txt'));
  cpSync(join(import.meta.dirname, '../src/door.js'), join(OUT, 'door.js')); const all = walk(to); console.log(id, all.length, '個檔', (all.reduce((s, f) => s + statSync(f).size, 0) / 1048576).toFixed(1), 'MB');
}
