import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { ALLOWED_ORIGIN } from './http';

/** Client HTTP: server dùng legacy:'reject' nên phải ghim phiên bản giao thức mới. */
export async function connectHttp(port = 8787) {
  const client = new Client({ name: 's3t-http-client', version: '2.0.0' }, { versionNegotiation: { mode: { pin: '2026-07-28' } } });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), { requestInit: { headers: { Origin: ALLOWED_ORIGIN } } }),
  );
  return client;
}
