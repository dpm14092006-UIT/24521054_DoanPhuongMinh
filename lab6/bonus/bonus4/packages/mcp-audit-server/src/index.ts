import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { registerWcagTool } from './tools/auditWcagRoute';
import { registerPatchTool } from './tools/proposeA11yPatch';
import { registerScanTool } from './tools/scanEnvSecrets';

const server = new McpServer({ name: 'mcp-audit-server', version: '2.0.0' });
registerScanTool(server);
registerWcagTool(server);
registerPatchTool(server);

await server.connect(new StdioServerTransport());
console.error('[mcp-audit-server] sẵn sàng (stdio)'); // stdout chỉ dành cho JSON-RPC
