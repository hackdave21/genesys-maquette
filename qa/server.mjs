// Petit serveur statique pour les tests (le sprite SVG et les polices
// ne se chargent pas correctement en file://).
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, resolve, normalize } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
};

export const root = resolve('frontend');

export function start(port = 4173) {
  const server = createServer(async (req, res) => {
    const path = normalize(join(root, decodeURIComponent(req.url.split('?')[0])));
    if (!path.startsWith(root)) { res.writeHead(403); return res.end(); }
    try {
      const body = await readFile(path.endsWith('\\') || path.endsWith('/') ? join(path, 'index.html') : path);
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  return new Promise((ok) => server.listen(port, () => ok({ url: `http://localhost:${port}`, close: () => server.close() })));
}

// Pages migrées vers le design system = pages qui chargent assets/css/app.css
export async function migratedPages() {
  const pages = [
    ...(await readdir(root)).filter((f) => f.endsWith('.html')),
    ...(await readdir(join(root, 'admin'))).filter((f) => f.endsWith('.html')).map((f) => `admin/${f}`),
  ];
  const out = [];
  for (const p of pages) {
    const html = await readFile(join(root, p), 'utf8');
    if (/assets\/css\/app\.css/.test(html)) out.push(p);
  }
  return out;
}
