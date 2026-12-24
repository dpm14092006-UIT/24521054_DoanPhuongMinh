import { localhostHostValidation, toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createAuditServer } from './server';

export const ALLOWED_ORIGIN = 'http://localhost:8787';

/** HTTP stateless, chỉ có công cụ đọc. Nghe 127.0.0.1, chặn Origin lạ (DNS rebinding). */
export function startHttpServer(port = 8787) {
  const handler = createMcpHandler(() => createAuditServer({ readOnly: true }), { legacy: 'reject' });
  const serveMcp = toNodeHandler(handler);
  const validHost = localhostHostValidation();

  const http = createServer((req, res) => {
    if (!validHost(req, res)) return;
    if (req.headers.origin !== ALLOWED_ORIGIN) {
      res.writeHead(403).end('Origin không được phép');
      return;
    }
    if (req.url !== '/mcp') {
      res.writeHead(404).end();
      return;
    }
    if (req.method !== 'POST') {
      res.writeHead(405, { Allow: 'POST' }).end();
      return;
    }
    void serveMcp(req, res);
  });
  return new Promise<typeof http>((resolve, reject) => {
    http.once('error', reject);
    http.listen(port, '127.0.0.1', () => resolve(http));
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await startHttpServer(Number(process.env.PORT ?? 8787));
  console.error('MCP HTTP: http://127.0.0.1:8787/mcp');
}
