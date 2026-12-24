import { McpServer } from '@modelcontextprotocol/server';
import { registerWcagTool } from './tools/auditWcagRoute';
import { registerForbiddenTool } from './tools/checkForbiddenPatterns';
import { registerVitalsTool } from './tools/measureWebVitals';
import { registerPatchTool } from './tools/proposeA11yPatch';
import { registerScanTool } from './tools/scanEnvSecrets';

export const READ_ONLY_TOOLS = ['scan_env_secrets', 'check_forbidden_patterns', 'audit_wcag_route', 'measure_web_vitals'] as const;

/** Tạo MCP Server v2. readOnly=true thì không đăng ký công cụ ghi (dùng cho HTTP/CI). */
export function createAuditServer({ readOnly }: { readOnly: boolean }) {
  const server = new McpServer({ name: 's3t-mcp-audit', version: '2.0.0' });
  registerScanTool(server);
  registerForbiddenTool(server);
  registerWcagTool(server);
  registerVitalsTool(server);
  if (!readOnly) registerPatchTool(server);
  return server;
}
