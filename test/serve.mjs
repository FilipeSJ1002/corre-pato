// Servidor estático mínimo para testes locais (o Vercel faz isso em produção).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const root = new URL(process.env.ROOT || '../public/', import.meta.url).pathname;
const fallback = new URL('../public/', import.meta.url).pathname; // vendor/ só existe em public
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const port = +process.argv[2] || 5173;
http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = normalize(join(root, p));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  for (const f of [file, normalize(join(fallback, p))]) {
    try { const b = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); return res.end(b); }
    catch { /* tenta o próximo */ }
  }
  res.writeHead(404); res.end('404');
}).listen(port, () => console.log('http://localhost:' + port));
