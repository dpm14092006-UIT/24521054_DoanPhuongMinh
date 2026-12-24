import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { Client } from '@modelcontextprotocol/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { askGemini, GeminiReviewError } from '../src/gemini';
import { ALLOWED_ORIGIN, startHttpServer } from '../src/http';
import { connectHttp } from '../src/httpClient';
import { hasProblem, toMarkdown } from '../src/report';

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

describe('POST /mcp', () => {
  it('403 khi Origin lạ', async () => expect((await post({ Origin: 'https://evil.example' })).status).toBe(403));
  it('403 khi thiếu Origin', async () => expect((await post({})).status).toBe(403));
  it('400 khi sai MCP-Protocol-Version', async () =>
    expect((await post({ Origin: ALLOWED_ORIGIN, 'MCP-Protocol-Version': '1999-01-01', 'Mcp-Method': 'tools/list' })).status).toBe(400));
  it('chỉ có công cụ đọc, không có công cụ ghi', async () => {
    const client = await connectHttp(port);
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['audit_wcag_route', 'measure_web_vitals', 'scan_env_secrets']);
    expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
    await client.close();
  });
  it('400 khi Host không phải loopback (DNS rebinding)', async () => {
    expect((await post({ Origin: ALLOWED_ORIGIN, Host: 'evil.example' })).status).toBe(400);
  });
  it('400 khi thiếu MCP-Protocol-Version hoặc Mcp-Method', async () => {
    expect((await post({ Origin: ALLOWED_ORIGIN })).status).toBe(400);
    expect((await post({ Origin: ALLOWED_ORIGIN, 'MCP-Protocol-Version': '2026-07-28' })).status).toBe(400);
  });
  it('400 khi Mcp-Method không khớp JSON-RPC body', async () => {
    expect((await post({ Origin: ALLOWED_ORIGIN, 'MCP-Protocol-Version': '2026-07-28', 'Mcp-Method': 'tools/call' })).status).toBe(400);
  });
  it('chỉ nhận POST /mcp và không mở kết nối SSE legacy', async () => {
    const headers = { Origin: ALLOWED_ORIGIN };
    expect((await fetch(`http://127.0.0.1:${port}/mcp`, { headers })).status).toBe(405);
    expect((await fetch(`http://127.0.0.1:${port}/sse`, { headers })).status).toBe(404);
  });
  it('hai client độc lập đều gọi được, không có công cụ ghi hay session', async () => {
    const a = await connectHttp(port);
    const b = await connectHttp(port);
    try {
      expect((await a.listTools()).tools).toHaveLength(3);
      expect((await b.listTools()).tools).toHaveLength(3);
      await expect(a.callTool({ name: 'propose_a11y_patch', arguments: {} })).rejects.toThrow();
    } finally {
      await Promise.all([a.close(), b.close()]);
    }
  });
});

it('Gemini gọi công cụ MCP rồi trả lời; công cụ lạ bị chặn', async () => {
  const client = await connectHttp(port);
  const create = vi.fn()
    .mockResolvedValueOnce({ id: 'i1', steps: [
      { type: 'function_call', id: 'c1', name: 'scan_env_secrets', arguments: { dir: 'packages/mcp-audit-server/src' } },
      { type: 'function_call', id: 'c2', name: 'measure_web_vitals', arguments: {} },
    ] })
    .mockResolvedValueOnce({ id: 'i2', steps: [], output_text: 'ổn' });
  expect(await askGemini({ interactions: { create } } as never, client, 'x')).toBe('ổn');
  const second = create.mock.calls[1]![0];
  expect(second.previous_interaction_id).toBe('i1');
  expect(second.input[0].result).toContain('findings');
  expect(second.input[1].result).toBe('Công cụ không được phép');
  await client.close();
});

describe('Gemini completion boundary (Interactions giả lập)', () => {
  function scriptedClient() {
    const callTool = vi.fn().mockResolvedValue({ content: [{ type: 'text', text: '{"findings":[]}' }] });
    return {
      client: { listTools: vi.fn().mockResolvedValue({ tools: [] }), callTool } as unknown as Client,
      callTool,
    };
  }
  const toolTurn = (round: number) => ({ id: `i${round}`, steps: [
    { type: 'function_call', id: `c${round}`, name: 'scan_env_secrets', arguments: {} },
  ] });

  it('accepts the completed review returned after the fifth permitted tool round', async () => {
    const { client, callTool } = scriptedClient();
    let round = 0;
    const create = vi.fn().mockImplementation(async () => round < 5
      ? toolTurn(++round)
      : { id: 'done', steps: [], output_text: 'Đã kiểm tra đủ kết quả.' });
    expect(await askGemini({ interactions: { create } } as never, client, 'review')).toBe('Đã kiểm tra đủ kết quả.');
    expect(create).toHaveBeenCalledTimes(6);
    expect(callTool).toHaveBeenCalledTimes(5);
  });

  it('rejects budget exhaustion without executing a sixth tool round', async () => {
    const { client, callTool } = scriptedClient();
    let round = 0;
    const create = vi.fn().mockImplementation(async () => toolTurn(++round));
    await expect(askGemini({ interactions: { create } } as never, client, 'review')).rejects.toThrow(GeminiReviewError);
    expect(create).toHaveBeenCalledTimes(6);
    expect(callTool).toHaveBeenCalledTimes(5);
  });

  for (const output_text of [undefined, '', '   ']) {
    it(`rejects a response without review text (${JSON.stringify(output_text)})`, async () => {
      const { client, callTool } = scriptedClient();
      const create = vi.fn().mockResolvedValue({ id: 'empty', steps: [], output_text });
      await expect(askGemini({ interactions: { create } } as never, client, 'review')).rejects.toThrow('chưa trả về nội dung review');
      expect(callTool).not.toHaveBeenCalled();
    });
  }
});

describe('báo cáo', () => {
  const ok = { secrets: [], wcag: [], lcp: 900, inp: 40 };
  it('đạt hết thì không báo lỗi', () => expect(hasProblem(ok)).toBe(false));
  it('LCP vượt ngưỡng thì báo lỗi', () => expect(hasProblem({ ...ok, lcp: 2501 })).toBe(true));
  it('không đo được INP hoặc LCP thì check thất bại', () => {
    expect(hasProblem({ ...ok, inp: null })).toBe(true);
    expect(hasProblem({ ...ok, lcp: null })).toBe(true);
    expect(hasProblem({ ...ok, inp: 201 })).toBe(true);
  });
  it('nội dung độc hại không phá được comment', () => {
    const md = toMarkdown({ ...ok, wcag: [{ rule: 'x|y', detail: '<img src=x> @admin [a](https://evil.example)' }] }, '@all <b>');
    expect(md).not.toMatch(/<img|@admin|@all|https:\/\/evil|\]\(/);
  });
});
