import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import { readFile, readdir } from 'fs/promises';
import path from 'path';

const server = new McpServer({ name: 'mcp-audit-server', version: '2.0.0' });

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (/\.(ts|tsx|js)$/.test(p)) out.push(p);
  }
  return out;
}

server.registerTool(
  'check_env_leaks',
  {
    description: 'Tìm secret hardcode và URL herokuapp.com trong source',
    inputSchema: z.object({ dir: z.string() }),
  },
  async ({ dir }) => {
    console.error(`[INFO] scanning ${dir}`); // log ra stderr, KHÔNG dùng console.log
    try {
      const rules = [/AKIA[0-9A-Z]{16}/, /secret\s*[:=]\s*['"][^'"]+['"]/i, /herokuapp\.com/];
      const hits: string[] = [];
      for (const f of await walk(dir)) {
        (await readFile(f, 'utf8')).split('\n').forEach((line, i) => {
          if (rules.some(r => r.test(line))) hits.push(`${f}:${i + 1}`);
        });
      }
      return hits.length
        ? { isError: true, content: [{ type: 'text' as const, text: `Phát hiện:\n${hits.join('\n')}` }] }
        : { content: [{ type: 'text' as const, text: 'Clean' }] };
    } catch (err) {
      return { isError: true, content: [{ type: 'text' as const, text: `Scan failed: ${(err as Error).message}` }] };
    }
  },
);

await server.connect(new StdioServerTransport());
