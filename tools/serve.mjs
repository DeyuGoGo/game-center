// 本機看網站用的小伺服器（影片要能跳著讀）。用法：node tools/serve.mjs [埠號]
import { createServer } from 'node:http'; import { createReadStream, statSync } from 'node:fs'; import { extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.glb': 'model/gltf-binary', '.txt': 'text/plain; charset=utf-8' };
export function serve(root, port = 0) {
  const s = createServer((q, r) => {
    try {
      let p = join(root, normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '')), st = statSync(p); if (st.isDirectory()) { if (!q.url.split('?')[0].endsWith('/')) { r.writeHead(301, { location: q.url.split('?')[0] + '/' }); return r.end(); } p = join(p, 'index.html'); st = statSync(p); }
      const type = MIME[extname(p)] ?? 'application/octet-stream', m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? ''); let a = 0, b = st.size - 1; if (m) { if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, st.size - +m[2]); }
      r.writeHead(m ? 206 : 200, { 'content-type': type, 'content-length': b - a + 1, 'accept-ranges': 'bytes', 'cache-control': 'no-store', ...(m && { 'content-range': `bytes ${a}-${b}/${st.size}` }) }); const f = createReadStream(p, { start: a, end: b }); f.on('error', () => r.destroy()); r.on('close', () => f.destroy()); f.pipe(r);
    } catch { r.writeHead(404); r.end(); }
  });
  return new Promise(ok => s.listen(port, () => ok({ url: `http://localhost:${s.address().port}/`, close: () => s.close() })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log((await serve(fileURLToPath(new URL('../docs', import.meta.url)), +(process.argv[2] ?? 8330))).url);
