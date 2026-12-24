import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { ALLOWED_ORIGIN } from './http';

export async function connectHttp(port = 8787) {
  const client = new Client(
    { name: 'pr-reviewer', version: '1.0.0' },
    { versionNegotiation: { mode: { pin: '2026-07-28' } } },
  );
  await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), {
    requestInit: { headers: { Origin: ALLOWED_ORIGIN } },
  }));
  return client;
}
