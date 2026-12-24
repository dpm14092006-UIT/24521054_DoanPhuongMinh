import type { LanguageModelV4GenerateResult } from '@ai-sdk/provider';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { MockLanguageModelV4 } from 'ai/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectInMemory, mcpToolsForAgent } from '../src/agent/mcpBridge';
import { MAX_STEPS, createQaAgent } from '../src/agent/qaAgent';
import { PROJECT_ROOT } from '../src/shared';

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 5, text: 5, reasoning: 0 },
};
const callTool = (toolName: string, input: object, id: string): LanguageModelV4GenerateResult => ({
  content: [{ type: 'tool-call', toolCallId: id, toolName, input: JSON.stringify(input) }],
  finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
  usage,
  warnings: [],
});

let conn: Awaited<ReturnType<typeof connectInMemory>>;
beforeAll(async () => {
  conn = await connectInMemory({ readOnly: false });
});
afterAll(() => conn.close());

describe('ToolLoopAgent', () => {
  it(`stopWhen isStepCount(${MAX_STEPS}): mô hình muốn gọi mãi vẫn dừng ở bước ${MAX_STEPS}`, async () => {
    let n = 0;
    const model = new MockLanguageModelV4({
      doGenerate: async () => callTool('check_forbidden_patterns', { dir: 'packages/contracts' }, `c${n++}`),
    });
    const agent = createQaAgent(model, await mcpToolsForAgent(conn.client));
    const result = await agent.generate({ prompt: 'kiểm tra' });
    expect(result.steps).toHaveLength(MAX_STEPS);
    expect(model.doGenerateCalls).toHaveLength(MAX_STEPS);
  });

  it('propose_a11y_patch dừng chờ người duyệt và KHÔNG ghi file', async () => {
    const before = existsSync(path.join(PROJECT_ROOT, '.patches'));
    const model = new MockLanguageModelV4({
      doGenerate: callTool(
        'propose_a11y_patch',
        { file: 'apps/web/src/main.tsx', ruleId: 'image-alt', find: '<img', replace: '<img alt=""', reason: 'Ảnh trang trí cần alt rỗng' },
        'p1',
      ),
    });
    const agent = createQaAgent(model, await mcpToolsForAgent(conn.client));
    const result = await agent.generate({ prompt: 'sửa lỗi a11y' });
    expect(result.content.some((p) => p.type === 'tool-approval-request')).toBe(true);
    expect(result.content.some((p) => p.type === 'tool-result')).toBe(false);
    expect(existsSync(path.join(PROJECT_ROOT, '.patches'))).toBe(before);
  });

  it('đầu vào sai schema bị chặn trước khi tới server', async () => {
    const model = new MockLanguageModelV4({
      doGenerate: [
        callTool('propose_a11y_patch', { file: '../../.env', ruleId: 'x', find: 'a', replace: 'b', reason: 'thử ghi ra ngoài' }, 'p2'),
        { content: [{ type: 'text', text: 'Dừng.' }], finishReason: { unified: 'stop', raw: 'stop' }, usage, warnings: [] },
      ],
    });
    const agent = createQaAgent(model, await mcpToolsForAgent(conn.client));
    const result = await agent.generate({ prompt: 'thử' });
    expect(result.content.some((p) => p.type === 'tool-approval-request')).toBe(false);
    const errors = result.steps.flatMap((s) => s.content).filter((p) => p.type === 'tool-error');
    expect(errors.length).toBeGreaterThan(0);
  });
});
