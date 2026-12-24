import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pathToFileURL } from 'node:url';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/server';
import { loadConfig, type DevAgentConfig } from './config.js';
import { log } from './lib/log.js';
import { createDevServer, type ServerOptions } from './mcpServer.js';

// Streamable HTTP entry (slide 26, guardrail 4): binds 127.0.0.1 only, rejects browser Origins that are not
// allow-listed with 403 Forbidden, and rejects Host headers other than loopback (DNS rebinding).
export const BIND_HOST = '127.0.0.1';
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);
const MAX_BODY = 1_000_000;

export function isOriginAllowed(origin: string | undefined, allowedOrigins: string[]): boolean {
  if (origin === undefined || origin === '') return true; // non-browser MCP clients send no Origin
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false; // "null" or garbage
  }
  return allowedOrigins.some((a) => {
    const allowed = new URL(a);
    // Port-agnostic: dev servers pick ports freely, but scheme and hostname must match.
    return allowed.protocol === parsed.protocol && allowed.hostname === parsed.hostname;
  });
}

export function isHostAllowed(host: string | undefined): boolean {
  if (!host) return false;
  const name = host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : (host.split(':')[0] ?? '');
  return LOOPBACK_HOSTS.has(name.toLowerCase());
}

function jsonRpcError(res: ServerResponse, status: number, message: string): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message }, id: null }));
}

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error('Request body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function handle(req: IncomingMessage, res: ServerResponse, config: DevAgentConfig, options: ServerOptions): Promise<void> {
  const origin = req.headers.origin;
  if (!isOriginAllowed(origin, config.httpAllowedOrigins)) {
    log(`http: 403 for Origin ${origin ?? '(none)'}`);
    jsonRpcError(res, 403, 'Forbidden: Origin not allowed');
    return;
  }
  if (!isHostAllowed(req.headers.host)) {
    jsonRpcError(res, 403, 'Forbidden: Host not allowed');
    return;
  }
  const url = new URL(req.url ?? '/', `http://${BIND_HOST}`);
  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  if (url.pathname !== '/mcp') {
    jsonRpcError(res, 404, 'Not found');
    return;
  }
  if (req.method !== 'POST') {
    // Stateless server: no standalone SSE stream (GET) and no sessions to delete (DELETE). The spec allows 405 here.
    res.writeHead(405, { 'content-type': 'application/json', allow: 'POST' });
    res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed' }, id: null }));
    return;
  }
  const body = await readBody(req);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === 'string') headers.set(k, v);
    else if (Array.isArray(v)) headers.set(k, v.join(', '));
  }
  const request = new Request(url, { method: 'POST', headers, body: new Uint8Array(body) });

  // Stateless mode: a fresh server + transport per request, so no session state is shared between callers.
  const server = createDevServer(config, options);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    const response = await transport.handleRequest(request);
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    res.end(Buffer.from(await response.arrayBuffer()));
  } finally {
    await server.close();
  }
}

export async function startHttpServer(
  config: DevAgentConfig,
  port: number = config.httpPort,
  options: ServerOptions = {},
): Promise<{ url: string; server: Server; close: () => Promise<void> }> {
  const server = createServer((req, res) => {
    handle(req, res, config, options).catch((err: unknown) => {
      log(`http: ${err instanceof Error ? err.message : String(err)}`);
      if (!res.headersSent) jsonRpcError(res, 500, 'Internal error');
      else res.end();
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, BIND_HOST, resolve);
  });
  const address = server.address() as AddressInfo;
  const url = `http://${BIND_HOST}:${address.port}/mcp`;
  return {
    url,
    server,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
        server.closeAllConnections();
      }),
  };
}

// Run directly: npm run server:http
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const config = loadConfig();
  const { url } = await startHttpServer(config);
  log(`Streamable HTTP ready at ${url} | allowed origins: ${config.httpAllowedOrigins.join(', ')}`);
}
