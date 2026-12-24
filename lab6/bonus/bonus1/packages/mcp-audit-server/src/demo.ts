// Gọi thử 3 công cụ qua MCP mà không cần AI: npm run demo -w packages/mcp-audit-server [url]
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const pkg = path.join(import.meta.dirname, '..');
const badPage = await readFile(path.join(pkg, 'test/fixtures/bad-page.html'));
const http = createServer((_req, res) => res.setHeader('content-type', 'text/html; charset=utf-8').end(badPage)).listen(4999, '127.0.0.1');

const client = new Client({ name: 'demo', version: '1.0.0' });
await client.connect(new StdioClientTransport({
  command: process.execPath,
  args: ['--import', 'tsx', path.join(pkg, 'src/index.ts')],
  cwd: pkg,
  env: Object.fromEntries(Object.entries(process.env).filter((e): e is [string, string] => e[1] !== undefined)),
}));

async function show(title: string, name: string, args: Record<string, unknown>) {
  const res = await client.callTool({ name, arguments: args });
  console.log(`\n=== ${title}\nisError: ${res.isError ?? false}`);
  console.log(res.content.map((c) => (c.type === 'text' ? c.text : '')).join('\n'));
}

console.log('Công cụ:', (await client.listTools()).tools.map((t) => t.name).join(', '));
await show('1. Quét secret toàn dự án', 'scan_env_secrets', { dir: '.' });
await show('1b. Quét chỗ cố tình cài lỗi', 'scan_env_secrets', { dir: 'packages/mcp-audit-server/test/fixtures' });
await show('2. Audit trang lỗi', 'audit_wcag_route', { url: process.argv[2] ?? 'http://127.0.0.1:4999' });
await show('3. Đề xuất diff (không ghi)', 'propose_a11y_patch', { file: 'packages/mcp-audit-server/test/fixtures/BadCard.tsx' });
await show('3b. Thử ghi không qua duyệt', 'propose_a11y_patch', { file: 'packages/mcp-audit-server/test/fixtures/BadCard.tsx', apply: true });
await client.close();
http.close();
