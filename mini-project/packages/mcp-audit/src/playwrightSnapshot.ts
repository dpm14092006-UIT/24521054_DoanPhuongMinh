// Slide 17: kiểm chứng Social Feed bằng Playwright MCP (@playwright/mcp) qua cây trợ năng (browser_snapshot).
// Dùng: chạy web (npm run dev:local), rồi  npm run snapshot -w packages/mcp-audit -- http://localhost:5173/
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { chromium } from 'playwright';
import { z } from 'zod';
import { LocalUrl } from './tools/auditWcagRoute';

const url = LocalUrl.parse(process.argv[2] ?? 'http://localhost:4173/');
const cli = path.join(path.dirname(createRequire(import.meta.url).resolve('@playwright/mcp/package.json')), 'cli.js');

const client = new Client({ name: 's3t-snapshot', version: '1.0.0' });
await client.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [cli, '--headless', '--isolated', '--executable-path', chromium.executablePath()],
  }),
);

const Content = z.array(z.object({ type: z.string(), text: z.string().optional() }));
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const res = await client.callTool({ name, arguments: args });
  const text = Content.parse(res.content).map((c) => c.text ?? '').join('\n');
  if (res.isError) throw new Error(`${name}: ${text}`);
  return text;
};

try {
  await call('browser_navigate', { url });
  await call('browser_wait_for', { text: 'Bảng tin' });
  const snapshot = await call('browser_snapshot');
  // Mọi nút trong cây trợ năng phải có tên đọc được.
  const buttons = snapshot.split('\n').filter((l) => /^\s*- button\b/.test(l));
  const unnamed = buttons.filter((l) => !/- button "[^"]+"/.test(l));
  const report = `# Playwright MCP browser_snapshot: ${url}\n\nNút: ${buttons.length}, không có tên: ${unnamed.length}\n\n${snapshot}\n`;
  const out = path.resolve(import.meta.dirname, '../../../docs/playwright-mcp-snapshot.md');
  await writeFile(out, report);
  console.info(report);
  process.exitCode = buttons.length > 0 && unnamed.length === 0 ? 0 : 1;
} finally {
  await client.close();
}
