import type { McpServer } from '@modelcontextprotocol/server';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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

const Output = z.object({ patchFile: z.string(), diff: z.string(), applied: z.literal(false) });

/** Unified diff cho đúng một chỗ thay thế (đủ để người duyệt đọc hoặc `git apply`). */
export function unifiedDiff(file: string, source: string, find: string, replace: string): string {
  const start = source.indexOf(find);
  const lineStart = source.lastIndexOf('\n', start - 1) + 1;
  const nextBreak = source.indexOf('\n', start + find.length - 1);
  const lineEnd = nextBreak === -1 ? source.length : nextBreak + 1;
  const before = source.slice(lineStart, lineEnd);
  const after = before.slice(0, start - lineStart) + replace + before.slice(start - lineStart + find.length);
  const lines = (s: string) => (s === '' ? [] : s.replace(/\n$/, '').split('\n'));
  const removed = lines(before);
  const added = lines(after);
  const line = source.slice(0, lineStart).split('\n').length;
  return [
    `--- a/${file}`,
    `+++ b/${file}`,
    `@@ -${line},${removed.length} +${line},${added.length} @@`,
    ...removed.map((l) => `-${l}`),
    ...added.map((l) => `+${l}`),
    '',
  ].join('\n');
}

export async function writePatchProposal(root: string, input: z.infer<typeof PatchInput>) {
  const target = resolveInside(root, input.file);
  const source = (await readFile(target, 'utf8')).replace(/\r\n/g, '\n');
  // Đề xuất phải khớp đúng một chỗ trong file, nếu không người duyệt không biết sửa ở đâu.
  const matches = source.split(input.find).length - 1;
  if (matches !== 1) throw new Error(`Đoạn cần sửa phải xuất hiện đúng 1 lần trong ${input.file}, hiện có ${matches}`);
  const diff = unifiedDiff(input.file, source, input.find, input.replace);
  const dir = resolveInside(root, '.patches');
  await mkdir(dir, { recursive: true });
  const patchFile = path.join(dir, `${input.ruleId}-${randomUUID().slice(0, 8)}.json`);
  await writeFile(patchFile, JSON.stringify({ ...input, diff, createdAt: new Date().toISOString() }, null, 2), { flag: 'wx' });
  // Luôn trả đường dẫn dạng POSIX để kết quả giống nhau trên Windows và Linux.
  return Output.parse({ patchFile: path.relative(root, patchFile).split(path.sep).join('/'), diff, applied: false });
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
