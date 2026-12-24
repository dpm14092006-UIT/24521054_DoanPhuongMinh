import { McpServer } from '@modelcontextprotocol/server';
import type { DevAgentConfig } from './config.js';
import { registerAuditWcagRoute, type AuditEngine } from './tools/auditWcag.js';
import { registerProposeA11yPatch } from './tools/proposeA11yPatch.js';
import { registerScanEnvSecrets } from './tools/scanEnvSecrets.js';

export const SERVER_INFO = { name: 'lab06-hw2-mcp-dev-agent', version: '1.0.0' } as const;

export interface ServerOptions {
  auditEngine?: AuditEngine; // tests inject a fake browser
}

// Builds the MCP v2 server (registerTool only; the v1 server.tool() API is gone) without a transport,
// so the stdio entry, the HTTP entry and the tests can each connect it their own way.
export function createDevServer(config: DevAgentConfig, options: ServerOptions = {}): McpServer {
  const server = new McpServer(SERVER_INFO, {
    instructions:
      'Web-dev QA tools. scan_env_secrets and audit_wcag_route are read-only. ' +
      'propose_a11y_patch writes files and must only run after a human approves the call.',
  });
  registerScanEnvSecrets(server, config);
  if (options.auditEngine) registerAuditWcagRoute(server, config, options.auditEngine);
  else registerAuditWcagRoute(server, config);
  registerProposeA11yPatch(server, config);
  return server;
}
