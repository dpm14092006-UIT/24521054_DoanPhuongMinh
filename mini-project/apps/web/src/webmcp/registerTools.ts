import { PetitionSchema, PostListSchema, ReactionResultSchema, StreakSchema } from '@s3t/contracts';
import { z } from 'zod';
import { apiFetch } from '../lib/api';
import { getModelContext, type WebMcpTool } from './types';

export interface WebMcpDeps {
  getToken: () => Promise<string>;
  askConsent: (req: { title: string; detail: string }) => Promise<boolean>;
}

const text = (value: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(value) }] });

const SignInput = z.object({ petitionId: z.string().regex(/^[a-z0-9-]{3,60}$/) });
const ReactInput = z.object({ text: z.string().trim().min(1).max(200) });

/**
 * Công cụ WebMCP. Công cụ đọc chạy luôn; công cụ GHI bắt buộc qua client.requestUserInteraction
 * và hộp thoại đồng ý. Đầu vào agent luôn được Zod kiểm tra trước khi gọi API.
 */
export function buildWebMcpTools(deps: WebMcpDeps): WebMcpTool[] {
  return [
    {
      name: 'get_feed',
      description: 'Đọc 20 bài mới nhất của S3T Pulse',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true },
      execute: async () => text(await apiFetch('/posts', PostListSchema)),
    },
    {
      name: 'get_mandan_streak',
      description: 'Đọc chuỗi trận và bảng xếp hạng (dữ liệu mẫu) của Man Dan FC',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true },
      execute: async () => text(await apiFetch(`/streak/${encodeURIComponent('Man Dan FC')}`, StreakSchema)),
    },
    {
      name: 'sign_petition',
      description: 'Ký tên vào một kiến nghị thay người dùng. Luôn hỏi người dùng trước.',
      inputSchema: { type: 'object', properties: { petitionId: { type: 'string' } }, required: ['petitionId'] },
      annotations: { readOnlyHint: false },
      execute: async (raw, client) => {
        const { petitionId } = SignInput.parse(raw);
        const ok = await client.requestUserInteraction(() =>
          deps.askConsent({ title: 'AI agent muốn ký kiến nghị', detail: `Ký tên bạn vào kiến nghị "${petitionId}".` }),
        );
        if (!ok) return text({ status: 'denied', message: 'Người dùng đã từ chối.' });
        const res = await apiFetch(`/petitions/${petitionId}/sign`, PetitionSchema.extend({ alreadySigned: z.boolean() }), {
          method: 'POST',
          token: await deps.getToken(),
        });
        return text({ status: 'signed', count: res.count });
      },
    },
    {
      name: 'react_mandan',
      description: 'Gửi một lời bình của người hâm mộ (tối đa 200 ký tự). Luôn hỏi người dùng trước.',
      inputSchema: { type: 'object', properties: { text: { type: 'string', maxLength: 200 } }, required: ['text'] },
      annotations: { readOnlyHint: false },
      execute: async (raw, client) => {
        const input = ReactInput.parse(raw);
        const ok = await client.requestUserInteraction(() =>
          deps.askConsent({ title: 'AI agent muốn đăng lời bình', detail: `Nội dung: "${input.text}"` }),
        );
        if (!ok) return text({ status: 'denied', message: 'Người dùng đã từ chối.' });
        await apiFetch(`/streak/${encodeURIComponent('Man Dan FC')}/reactions`, ReactionResultSchema, {
          method: 'POST',
          token: await deps.getToken(),
          body: { text: input.text, clientRequestId: crypto.randomUUID() },
        });
        return text({ status: 'posted' });
      },
    },
  ];
}

export const WEBMCP_TOOL_NAMES = ['get_feed', 'get_mandan_streak', 'sign_petition', 'react_mandan'] as const;

/** Đăng ký nếu trình duyệt hỗ trợ. Trả danh sách tên công cụ (rỗng nếu không hỗ trợ). */
export function registerWebMcp(deps: WebMcpDeps): { supported: boolean; tools: string[]; cleanup: () => void } {
  const mc = getModelContext();
  const tools = buildWebMcpTools(deps);
  if (!mc) return { supported: false, tools: tools.map((t) => t.name), cleanup: () => undefined };
  for (const t of tools) mc.registerTool(t);
  return {
    supported: true,
    tools: tools.map((t) => t.name),
    cleanup: () => {
      for (const t of tools) mc.unregisterTool?.(t.name);
    },
  };
}
