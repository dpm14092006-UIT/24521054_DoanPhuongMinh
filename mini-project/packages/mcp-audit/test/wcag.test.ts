import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectInMemory } from '../src/agent/mcpBridge';

// Trang cố ý lỗi: ảnh thiếu alt và nút không có tên (slide 17: phải phát hiện được lỗi cài sẵn).
const BAD = '<!doctype html><html lang="vi"><head><title>lỗi</title></head><body><main><h1>Thử</h1><img src="data:,"><button></button></main></body></html>';

let server: Server;
let url: string;
beforeAll(async () => {
  server = createServer((_req, res) => res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(BAD));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});
afterAll(() => server.close());

describe('audit_wcag_route trong Chromium thật', () => {
  it('phát hiện image-alt và button-name, trả structuredContent', async () => {
    const { client, close } = await connectInMemory({ readOnly: true });
    const res = await client.callTool({ name: 'audit_wcag_route', arguments: { url } });
    await close();
    expect(res.isError).toBeFalsy();
    const { violations } = res.structuredContent as { violations: { id: string }[] };
    expect(violations.map((v) => v.id).sort()).toEqual(['button-name', 'image-alt']);
  }, 60_000);
});
