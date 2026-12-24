import { localhostHostValidation, toNodeHandler } from '@modelcontextprotocol/node';
import { McpServer, createMcpHandler } from '@modelcontextprotocol/server';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { registerWcagTool } from './tools/auditWcagRoute';
import { registerVitalsTool } from './tools/measureWebVitals';
import { registerScanTool } from './tools/scanEnvSecrets';

export const ALLOWED_ORIGIN = 'http://localhost:8787';

export function startHttpServer(port = 8787) {
  // Stateless: mỗi yêu cầu một McpServer mới. KHÔNG đăng ký propose_a11y_patch vì bot chỉ được đọc.
  const handler = createMcpHandler(
    () => {
      const server = new McpServer({ name: 'mcp-pr-reviewer', version: '1.0.0' });
      registerScanTool(server);
      registerWcagTool(server);
      registerVitalsTool(server);
      return server;
    },
    { legacy: 'reject' }, // SDK tự kiểm tra MCP-Protocol-Version và Mcp-Method
  );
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
  await startHttpServer();
  console.error('MCP HTTP: http://127.0.0.1:8787/mcp');
}
