import { ToolLoopAgent, isStepCount, tool } from 'ai';
import { z } from 'zod';

const applyPatch = tool({
  description: 'Ghi bản vá vào file',
  inputSchema: z.object({ file: z.string(), diff: z.string() }),
  needsApproval: true, // phải có người duyệt mới chạy
  execute: async ({ file }) => `Đã vá ${file}`,
});

export const qaAgent = new ToolLoopAgent({
  model: 'anthropic/claude-sonnet-4-5',
  instructions: 'Kiểm tra WCAG và lộ secret. Không sửa file khi chưa được duyệt.',
  tools: { applyPatch },
  stopWhen: isStepCount(20), // chặn vòng lặp vô hạn
});
