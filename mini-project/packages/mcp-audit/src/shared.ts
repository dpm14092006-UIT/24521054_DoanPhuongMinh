import { readdir } from 'node:fs/promises';
import path from 'node:path';

/** Thư mục gốc mà MCP server được phép đọc. Mặc định là gốc monorepo. */
export const PROJECT_ROOT = path.resolve(process.env.AUDIT_ROOT ?? path.join(import.meta.dirname, '../../..'));

const SKIP = new Set(['node_modules', 'dist', '.git', 'playwright-report', 'test-results', 'lighthouse-report', 'bang-chung', '.patches']);

/** Liệt kê file (đệ quy) bên trong root, bỏ qua thư mục build/vendor. */
export async function listFiles(root: string, exts: readonly string[]): Promise<string[]> {
  const out: string[] = [];
  async function walk(dir: string): Promise<void> {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (SKIP.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (exts.some((e) => entry.name.endsWith(e))) out.push(full);
    }
  }
  await walk(root);
  return out.sort();
}

/** Chặn path traversal: đường dẫn phải nằm trong root. */
export function resolveInside(root: string, rel: string): string {
  const full = path.resolve(root, rel);
  if (full !== root && !full.startsWith(root + path.sep)) {
    throw new Error(`Đường dẫn nằm ngoài thư mục được phép: ${rel}`);
  }
  return full;
}

export function toolError(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return { content: [{ type: 'text' as const, text: `Lỗi: ${message}` }], isError: true };
}

export function toolOk<T extends Record<string, unknown>>(result: T) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(result) }], structuredContent: result };
}
