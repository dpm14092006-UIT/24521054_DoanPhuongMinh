import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PACKAGE_ROOT } from '../src/config.js';
import { resolveInside } from '../src/lib/paths.js';

// Static server for the sandbox page, bound to 127.0.0.1 only. Usage: npm run serve -- [port]
const root = path.join(PACKAGE_ROOT, '.sandbox', 'broken-page');
const port = Number(process.argv[2] ?? 5180);
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

// A 1x1 grey GIF for any missing image, so the page renders without 404 noise.
const PIXEL = Buffer.from('R0lGODlhAQABAIAAAMzMzAAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64');

createServer((req, res) => {
  void (async () => {
    const urlPath = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname);
    try {
      const file = await resolveInside(root, urlPath === '/' ? 'index.html' : urlPath.slice(1));
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      if (/\.(png|jpe?g|gif|webp)$/i.test(urlPath)) {
        res.writeHead(200, { 'content-type': 'image/gif' });
        res.end(PIXEL);
        return;
      }
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
    }
  })();
}).listen(port, '127.0.0.1', () => {
  console.error(`serving ${root} at http://127.0.0.1:${port}/`);
});
