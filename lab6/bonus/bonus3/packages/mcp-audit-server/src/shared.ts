import { readdir } from 'node:fs/promises';
import path from 'node:path';

export const PROJECT_ROOT = path.resolve(process.env.AUDIT_ROOT ?? path.join(import.meta.dirname, '../../..'));

// Không cho công cụ đọc/ghi ra ngoài thư mục dự án.
export function resolveInside(p: string): string {
  const full = path.resolve(PROJECT_ROOT, p);
  if (full !== PROJECT_ROOT && !full.startsWith(PROJECT_ROOT + path.sep)) throw new Error(`Đường dẫn nằm ngoài dự án: ${p}`);
  return full;
}

const SKIP = new Set(['node_modules', 'dist', 'dist-e2e', '.git', 'fixtures', 'screenshots', 'audit-artifacts', 'playwright-report', 'test-results', 'generated']);

export async function listFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFiles(full)));
    else if (entry.isFile() && /(\.(ts|tsx|js|jsx|mjs|json|ya?ml|html)|^\.env.*)$/.test(entry.name) && entry.name !== 'package-lock.json') out.push(full);
  }
  return out;
}

// Lỗi dự đoán được thì báo isError để AI tự sửa, không làm sập server.
export function toolError(err: unknown) {
  const text = err instanceof Error ? err.message : String(err);
  return { isError: true, content: [{ type: 'text' as const, text }] };
}
