import type { McpServer } from '@modelcontextprotocol/server';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { PROJECT_ROOT, listFiles, resolveInside, toolError, toolOk } from '../shared';

/** Các mẫu bị trừ điểm theo slide 44 (−20) và slide 12/13. */
export const FORBIDDEN: ReadonlyArray<{ rule: string; re: RegExp }> = [
  { rule: 'gridfs-stream (đã khai tử, thay bằng signed upload)', re: /['"]gridfs-stream['"]/ },
  { rule: 'ReactDOM.render (React 19 dùng createRoot)', re: /ReactDOM\.render\s*\(/ },
  { rule: 'URL Heroku chết', re: /\.herokuapp\.com/ },
  { rule: 'Firebase compat SDK (dùng modular)', re: /firebase\/compat\// },
  { rule: 'kiểu any', re: /:\s*any\b|as any\b|<any>/ },
];

const Violation = z.object({ file: z.string(), line: z.number().int(), rule: z.string() });
const Output = z.object({ scanned: z.number().int(), violations: z.array(Violation) });

export async function checkForbidden(dir: string) {
  const files = await listFiles(dir, ['.ts', '.tsx', '.js', '.mjs', '.jsx']);
  const violations: z.infer<typeof Violation>[] = [];
  for (const file of files) {
    // Bỏ qua chính file khai báo luật để không tự báo lỗi
    if (file.endsWith(path.join('tools', 'checkForbiddenPatterns.ts')) || path.basename(file) === 'eslint.config.js') continue;
    (await readFile(file, 'utf8')).split('\n').forEach((text, i) => {
      for (const f of FORBIDDEN) if (f.re.test(text)) violations.push({ file: path.relative(dir, file), line: i + 1, rule: f.rule });
    });
  }
  return Output.parse({ scanned: files.length, violations });
}

export function registerForbiddenTool(server: McpServer) {
  server.registerTool(
    'check_forbidden_patterns',
    {
      description: 'Read-only: tìm các mẫu bị trừ điểm (gridfs-stream, ReactDOM.render, herokuapp, firebase compat, any)',
      inputSchema: z.object({ dir: z.string().default('.') }),
      outputSchema: Output,
      annotations: { readOnlyHint: true },
    },
    async ({ dir }) => {
      try {
        return toolOk(await checkForbidden(resolveInside(PROJECT_ROOT, dir)));
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
