import type { LanguageModelV4CallOptions, LanguageModelV4GenerateResult } from '@ai-sdk/provider';
import { MockLanguageModelV4 } from 'ai/test';

// Scripted stand-in for Gemini: each model call returns the next scripted turn (or the fallback),
// so agent behaviour can be tested offline and deterministically.
export type Turn = { tool: string; input: Record<string, unknown> } | { text: string };

const usage = { inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 5, text: 5, reasoning: 0 } };
let callId = 0;

function toResult(turn: Turn): LanguageModelV4GenerateResult {
  if ('text' in turn) return { content: [{ type: 'text', text: turn.text }], finishReason: { unified: 'stop', raw: 'stop' }, usage, warnings: [] };
  callId += 1;
  return {
    content: [{ type: 'tool-call', toolCallId: `call-${callId}`, toolName: turn.tool, input: JSON.stringify(turn.input) }],
    finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
    usage,
    warnings: [],
  };
}

export function scriptedModel(turns: Turn[], fallback?: Turn): MockLanguageModelV4 & { calls: LanguageModelV4CallOptions[] } {
  const queue = [...turns];
  const calls: LanguageModelV4CallOptions[] = [];
  const model = new MockLanguageModelV4({
    doGenerate: (options) => {
      calls.push(options);
      const next = queue.shift() ?? fallback ?? { text: 'Done.' };
      return Promise.resolve(toResult(next));
    },
  });
  return Object.assign(model, { calls });
}
