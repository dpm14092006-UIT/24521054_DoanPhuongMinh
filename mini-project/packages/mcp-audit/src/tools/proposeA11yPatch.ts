import type { McpServer } from '@modelcontextprotocol/server';
import { randomUUID } from 'node:crypto';
import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { PROJECT_ROOT, resolveInside, toolError, toolOk } from '../shared';

/**
 * Công cụ DUY NHẤT có ghi. Nó không sửa mã nguồn: chỉ ghi đề xuất vào .patches/<id>.json
 * để người xem lại. Đầu vào được Zod kiểm tra và agent phải được người duyệt trước (toolApproval).
 */
export const PatchInput = z.object({
  file: z.string().regex(/^apps\/web\/src\/[\w/.-]+\.(tsx|ts|css)$/, 'Chỉ được đề xuất cho file trong apps/web/src'),
  ruleId: z.string().regex(/^[a-z0-9-]{2,60}$/),
  find: z.string().min(1).max(2000),
  replace: z.string().max(2000),
  reason: z.string().min(10).max(500),
});

const Output = z.object({ patchFile: z.string(), applied: z.literal(false) });

export async function writePatchProposal(root: string, input: z.infer<typeof PatchInput>) {
  const target = resolveInside(root, input.file);
  await access(target); // file đích phải tồn tại
  const dir = resolveInside(root, '.patches');
  await mkdir(dir, { recursive: true });
  const patchFile = path.join(dir, `${input.ruleId}-${randomUUID().slice(0, 8)}.json`);
  await writeFile(patchFile, JSON.stringify({ ...input, createdAt: new Date().toISOString() }, null, 2), { flag: 'wx' });
  return Output.parse({ patchFile: path.relative(root, patchFile), applied: false });
}

export function registerPatchTool(server: McpServer) {
  server.registerTool(
    'propose_a11y_patch',
    {
      description: 'GHI (cần người duyệt): lưu đề xuất sửa lỗi a11y vào .patches/, không tự áp vào mã nguồn',
      inputSchema: PatchInput,
      outputSchema: Output,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    async (input) => {
      try {
        return toolOk(await writePatchProposal(PROJECT_ROOT, input));
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
