import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHttpServer } from '../src/http';
import { connectHttp } from '../src/httpClient';

let http: Server;
let port: number;
beforeAll(async () => {
  http = await startHttpServer(0);
  port = (http.address() as AddressInfo).port;
});
afterAll(() => http.close());

const post = (headers: Record<string, string>) =>
  fetch(`http://127.0.0.1:${port}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
  });

describe('MCP HTTP (Streamable, stateless)', () => {
  it('403 khi Origin lạ', async () => expect((await post({ Origin: 'https://evil.example' })).status).toBe(403));
  it('400 khi client cũ (legacy) gửi phiên bản giao thức không hỗ trợ', async () =>
    expect((await post({ Origin: 'http://localhost:8787', 'MCP-Protocol-Version': '1999-01-01', 'Mcp-Method': 'tools/list' })).status).toBe(400));
  it('403 khi thiếu Origin', async () => expect((await post({})).status).toBe(403));
  it('qua HTTP chỉ có công cụ đọc', async () => {
    const client = await connectHttp(port);
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).not.toContain('propose_a11y_patch');
    expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
    await client.close();
  });
});
