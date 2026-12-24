// Tiny static server: http://localhost:4176/fighter-kite/ (same subfolder as on GitHub Pages)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public', import.meta.url));
const repo = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const port = Number(process.env.PORT || 4176);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

http.createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/' || path === '/fighter-kite') { res.writeHead(302, { location: '/fighter-kite/' }); return res.end(); }
  // /dev/ also serves the bots, to watch them play in the browser. Only here, never on the published page.
  const dev = path.startsWith('/dev/');
  const base = dev ? repo : root;
  const rel = path.replace(/^\/(fighter-kite|dev)\//, '') || 'index.html';
  const file = normalize(join(base, rel));
  if (!file.startsWith(base + sep)) { res.writeHead(403); return res.end(); }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': `${types[extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-store' });
    res.end(data);
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(port, () => console.log(`http://localhost:${port}/fighter-kite/`));
