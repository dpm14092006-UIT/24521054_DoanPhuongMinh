import { tool } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createQaAgent, runWithApproval } from '../src/agent';
import { resolveInside } from '../src/shared';
import { parseAriaSnapshot } from '../src/tools/auditWcagRoute';
import { fixClickableDivs } from '../src/tools/proposeA11yPatch';
import { scanText } from '../src/tools/scanEnvSecrets';

describe('scan_env_secrets', () => {
  it('bắt key theo regex và che giá trị', () => {
    const fake = 'AIza' + 'x'.repeat(35);
    const [hit] = scanText('a.ts', `const k = '${fake}';`);
    expect(hit?.kind).toContain('Google');
    expect(hit?.preview).not.toContain(fake);
  });
  it('bắt chuỗi gán cứng bằng AST', () => expect(scanText('a.ts', "const apiSecret = 'abcdefabcdef';")).toHaveLength(1));
  it('đọc từ process.env thì không báo nhầm', () => expect(scanText('a.ts', 'const apiSecret = process.env.X;')).toHaveLength(0));
});

it('audit_wcag_route: nút không tên và heading nhảy cấp', () => {
  const rules = parseAriaSnapshot('- heading "A" [level=1]\n- heading "B" [level=3]\n- button\n- button "OK"').map((v) => v.rule);
  expect(rules).toEqual(['heading-order', 'missing-name']);
});

it('propose_a11y_patch: chỉ đổi div có onClick, giữ div thường', () => {
  expect(fixClickableDivs('a.tsx', 'const a = <div><div onClick={f}>Like</div></div>;'))
    .toBe('const a = <div><button type="button" onClick={f}>Like</button></div>;');
});

it('không cho đi ra ngoài dự án', () => expect(() => resolveInside('../../etc/passwd')).toThrow());

describe('QA agent', () => {
  const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
  const call = (n: number, toolName: string) => ({
    content: [{ type: 'tool-call' as const, toolCallId: `c${n}`, toolName, input: '{}' }],
    finishReason: { unified: 'tool-calls' as const, raw: undefined }, usage, warnings: [],
  });
  const done = { content: [{ type: 'text' as const, text: 'xong' }], finishReason: { unified: 'stop' as const, raw: undefined }, usage, warnings: [] };

  for (const approved of [true, false]) {
    it(`${approved ? 'duyệt thì chạy' : 'từ chối thì KHÔNG chạy'} propose_a11y_patch`, async () => {
      const execute = vi.fn(async () => 'patched');
      let n = 0;
      const model = new MockLanguageModelV4({ doGenerate: async () => (n++ === 0 ? call(n, 'propose_a11y_patch') : done) });
      const agent = createQaAgent(model, { propose_a11y_patch: tool({ inputSchema: z.object({}), execute }) });
      expect(await runWithApproval(agent, 'sửa', async () => approved)).toBe('xong');
      expect(execute).toHaveBeenCalledTimes(approved ? 1 : 0);
    });
  }

  it('vòng lặp vô tận bị chặn ở bước 15', async () => {
    let n = 0;
    const model = new MockLanguageModelV4({ doGenerate: async () => call(++n, 'scan') });
    const agent = createQaAgent(model, { scan: tool({ inputSchema: z.object({}), execute: async () => 'ok' }) });
    await runWithApproval(agent, 'quét', async () => true);
    expect(n).toBe(15);
  });
});
