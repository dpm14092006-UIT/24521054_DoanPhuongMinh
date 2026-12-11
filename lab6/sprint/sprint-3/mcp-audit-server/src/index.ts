import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import { readFile, readdir } from 'fs/promises';
import path from 'path';

const server = new McpServer({ name: 'mcp-audit-server', version: '2.0.0' });

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (/\.(ts|tsx|js)$/.test(p)) out.push(p);
  }
  return out;
}

const Finding = z.object({ file: z.string(), line: z.number(), issue: z.string() });
const ResultSchema = z.object({ clean: z.boolean(), findings: z.array(Finding) });
type Finding = z.infer<typeof Finding>;

function report(findings: Finding[]) {
  const result = { clean: findings.length === 0, findings };
  return {
    isError: !result.clean,
    content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
    structuredContent: result,
  };
}

function failure(message: string) {
  return { isError: true, content: [{ type: 'text' as const, text: message }] };
}

server.registerTool(
  'check_env_leaks',
  {
    description: 'Tìm secret hardcode, URL herokuapp và file .env chưa gitignore',
    inputSchema: z.object({ dir: z.string() }),
    outputSchema: ResultSchema,
  },
  async ({ dir }) => {
    console.error(`[INFO] check_env_leaks ${dir}`);
    try {
      const rules: [RegExp, string][] = [
        [/AKIA[0-9A-Z]{16}/, 'AWS key'],
        [/secret\s*[:=]\s*['"][^'"]+['"]/i, 'Secret hardcode'],
        [/herokuapp\.com/, 'URL Heroku chết'],
      ];
      const findings: Finding[] = [];
      for (const f of await walk(dir)) {
        (await readFile(f, 'utf8')).split('\n').forEach((line, i) => {
          for (const [re, issue] of rules) if (re.test(line)) findings.push({ file: f, line: i + 1, issue });
        });
      }
      // kiểm tra .env có trong .gitignore chưa
      const gitignore = await readFile(path.join(dir, '.gitignore'), 'utf8').catch(() => '');
      if (!/^\.env/m.test(gitignore)) findings.push({ file: '.gitignore', line: 0, issue: '.env chưa được gitignore' });
      return report(findings);
    } catch (err) {
      return failure(`Scan failed: ${(err as Error).message}`);
    }
  },
);

server.registerTool(
  'audit_wcag_buttons',
  {
    description: 'Tìm <div onClick> và <button> thiếu nhãn trong file .tsx',
    inputSchema: z.object({ dir: z.string() }),
    outputSchema: ResultSchema,
  },
  async ({ dir }) => {
    console.error(`[INFO] audit_wcag_buttons ${dir}`);
    try {
      const findings: Finding[] = [];
      for (const f of (await walk(dir)).filter(p => p.endsWith('.tsx'))) {
        (await readFile(f, 'utf8')).split('\n').forEach((line, i) => {
          if (/<(div|span)[^>]*onClick/.test(line))
            findings.push({ file: f, line: i + 1, issue: 'Phần tử bấm được phải là <button>' });
          if (/<button(?![^>]*aria-label)[^>]*>\s*[^\w\s]{1,2}\s*<\/button>/.test(line))
            findings.push({ file: f, line: i + 1, issue: 'Nút chỉ có icon, thiếu aria-label' });
        });
      }
      return report(findings);
    } catch (err) {
      return failure(`Audit failed: ${(err as Error).message}`);
    }
  },
);

await server.connect(new StdioServerTransport());
