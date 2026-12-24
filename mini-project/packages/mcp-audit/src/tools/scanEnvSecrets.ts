import type { McpServer } from '@modelcontextprotocol/server';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { PROJECT_ROOT, listFiles, resolveInside, toolError, toolOk } from '../shared';

/** Mẫu khoá thật hay gặp. Chỉ báo vị trí, KHÔNG in giá trị khoá ra kết quả. */
export const SECRET_PATTERNS: ReadonlyArray<{ kind: string; re: RegExp }> = [
  { kind: 'google-api-key', re: /AIza[0-9A-Za-z_-]{35}/ },
  { kind: 'mongodb-uri-with-password', re: /mongodb(\+srv)?:\/\/[^:\s/]+:[^@\s]+@/ },
  { kind: 'private-key', re: /-----BEGIN (RSA |EC )?PRIVATE KEY-----/ },
  { kind: 'cloudinary-url', re: /cloudinary:\/\/\d+:[A-Za-z0-9_-]+@/ },
  { kind: 'github-token', re: /gh[pousr]_[A-Za-z0-9]{36}/ },
];

const Finding = z.object({ file: z.string(), line: z.number().int(), kind: z.string() });
const Output = z.object({ scanned: z.number().int(), findings: z.array(Finding) });

const ENV_FILE = /^\.env(\..+)?$/;
const SAFE_ENV = /\.(example|stub|e2e)$/;
const TEXT_EXTS = ['.ts', '.tsx', '.js', '.mjs', '.json', '.env', '.yml', '.yaml', '.md', '.example', '.pem', '.txt'];

/** File mà git sẽ bỏ qua (đã nằm trong .gitignore). Ngoài repo git thì coi như không có. */
function gitIgnored(dir: string, files: readonly string[]): Promise<Set<string>> {
  const rel = files.map((f) => path.relative(dir, f).split(path.sep).join('/'));
  return new Promise((resolve) => {
    const child = execFile('git', ['check-ignore', '--stdin', '-z'], { cwd: dir }, (_err, stdout) => {
      resolve(new Set(stdout.split('\0').filter(Boolean).map((r) => path.resolve(dir, r))));
    });
    child.stdin?.end(rel.join('\0'));
  });
}

export async function scanSecrets(dir: string) {
  const all = await listFiles(dir, ['']);
  const candidates = all.filter((f) => ENV_FILE.test(path.basename(f)) || TEXT_EXTS.some((e) => f.endsWith(e)));
  // .env thật đã được .gitignore chặn là đúng cách dùng; chỉ báo thứ CÓ THỂ bị commit.
  const ignored = await gitIgnored(dir, candidates);
  const files = candidates.filter((f) => !ignored.has(path.resolve(f)));
  const findings: z.infer<typeof Finding>[] = [];
  for (const file of files) {
    const name = path.basename(file);
    if (ENV_FILE.test(name) && !SAFE_ENV.test(name)) {
      findings.push({ file: path.relative(dir, file), line: 1, kind: 'env-file-not-ignored' });
    }
    const lines = (await readFile(file, 'utf8')).split('\n');
    lines.forEach((text, i) => {
      for (const p of SECRET_PATTERNS) {
        if (p.re.test(text)) findings.push({ file: path.relative(dir, file), line: i + 1, kind: p.kind });
      }
    });
  }
  return Output.parse({ scanned: files.length, findings });
}

export function registerScanTool(server: McpServer) {
  server.registerTool(
    'scan_env_secrets',
    {
      description: 'Read-only: quét mã nguồn tìm khoá bí mật bị lộ (chỉ trả vị trí, không trả giá trị)',
      inputSchema: z.object({ dir: z.string().default('.') }),
      outputSchema: Output,
      annotations: { readOnlyHint: true },
    },
    async ({ dir }) => {
      try {
        return toolOk(await scanSecrets(resolveInside(PROJECT_ROOT, dir)));
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
