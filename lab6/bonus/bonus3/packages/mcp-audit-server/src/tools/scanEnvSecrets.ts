import type { McpServer } from '@modelcontextprotocol/server';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import ts from 'typescript';
import { z } from 'zod';
import { PROJECT_ROOT, listFiles, resolveInside, toolError } from '../shared';

const PATTERNS: [string, RegExp][] = [
  ['Google/Gemini API key', /AIza[0-9A-Za-z_-]{35}/],
  ['OpenAI/Anthropic key', /sk-[A-Za-z0-9_-]{20,}/],
  ['AWS access key', /AKIA[0-9A-Z]{16}/],
  ['GitHub token', /gh[pousr]_[A-Za-z0-9]{36}/],
  ['Private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['Mongo URI có mật khẩu', /mongodb(\+srv)?:\/\/[^:\s/]+:[^@\s]+@/],
  ['Heroku URL đã chết', /https?:\/\/[\w-]+\.herokuapp\.com/],
];
const SECRET_NAME = /(secret|password|token|api_?key)$/i;

const Finding = z.object({ file: z.string(), line: z.number(), kind: z.string(), preview: z.string() });
type Finding = z.infer<typeof Finding>;

const mask = (s: string) => `${s.slice(0, 4)}…(${s.length} ký tự)`;

export function scanText(file: string, text: string): Finding[] {
  const out: Finding[] = [];
  // Lớp 1: regex, bắt các khóa có hình dạng quen thuộc
  text.split('\n').forEach((lineText, i) => {
    for (const [kind, re] of PATTERNS) {
      const hit = lineText.match(re);
      if (hit) out.push({ file, line: i + 1, kind, preview: mask(hit[0]) });
    }
  });
  // Lớp 2: AST, bắt biến tên kiểu apiSecret được gán thẳng một chuỗi
  if (/\.(ts|tsx|js|jsx|mjs)$/.test(file)) {
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : undefined);
    const visit = (node: ts.Node) => {
      if ((ts.isVariableDeclaration(node) || ts.isPropertyAssignment(node)) && node.initializer
        && ts.isStringLiteralLike(node.initializer) && node.initializer.text.length >= 12
        && SECRET_NAME.test(node.name.getText(source))) {
        const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
        if (!out.some((f) => f.line === line)) {
          out.push({ file, line, kind: `Chuỗi bí mật gán cứng (${node.name.getText(source)})`, preview: mask(node.initializer.text) });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return out;
}

export function registerScanTool(server: McpServer) {
  server.registerTool(
    'scan_env_secrets',
    {
      description: 'Read-only: quét mã nguồn tìm API key, token, URL Heroku và file .env chưa được gitignore',
      inputSchema: z.object({ dir: z.string().default('.') }),
      outputSchema: z.object({ count: z.number(), findings: z.array(Finding) }),
      annotations: { readOnlyHint: true },
    },
    async ({ dir }) => {
      try {
        const root = resolveInside(dir);
        console.error(`[scan_env_secrets] ${root}`);
        const findings: Finding[] = [];
        for (const file of await listFiles(root)) {
          const name = path.basename(file);
          if (/^\.env(\.|$)/.test(name) && name !== '.env.example') {
            // git check-ignore trả mã lỗi khi file KHÔNG bị ignore
            const ignored = await promisify(execFile)('git', ['check-ignore', '-q', file], { cwd: root }).then(() => true, () => false);
            if (!ignored) findings.push({ file: path.relative(PROJECT_ROOT, file), line: 1, kind: '.env chưa được gitignore', preview: name });
            continue;
          }
          findings.push(...scanText(path.relative(PROJECT_ROOT, file), await readFile(file, 'utf8')));
        }
        const result = { count: findings.length, findings };
        return {
          isError: findings.length > 0,
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: result,
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
