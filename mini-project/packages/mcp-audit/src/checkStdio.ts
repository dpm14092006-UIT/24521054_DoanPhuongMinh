// Client MCP v2 nối tới server qua stdio, liệt kê công cụ và thử 3 lệnh gọi (1 hợp lệ, 2 bị chặn).
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
const client = new Client({ name: 'kiem-tra-bang-chung', version: '1.0.0' });
await client.connect(new StdioClientTransport({ command: 'npx', args: ['tsx', 'src/index.ts'], cwd: import.meta.dirname + '/..' }));
const { tools } = await client.listTools();
console.info(`Kết nối MCP Server qua stdio. Có ${tools.length} công cụ:\n`);
for (const t of tools) console.info(`- ${t.name.padEnd(26)} ${t.annotations?.readOnlyHint ? 'ĐỌC' : 'GHI (cần người duyệt)'}  input: ${Object.keys((t.inputSchema as { properties?: object }).properties ?? {}).join(', ')}`);
const res = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: '.' } });
console.info('\ncallTool scan_env_secrets {dir:"."} →', JSON.stringify(res.structuredContent));
const bad = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: '../../etc' } });
console.info('callTool scan_env_secrets {dir:"../../etc"} → isError:', bad.isError, JSON.stringify(bad.content));
const ssrf = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://169.254.169.254/latest/meta-data' } });
console.info('callTool audit_wcag_route {url: 169.254.169.254} → isError:', ssrf.isError);
await client.close();
