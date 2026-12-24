import { existsSync } from 'node:fs';
import path from 'node:path';
import { createMCPClient, type MCPClient } from '@ai-sdk/mcp';
import { StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio';
import { PACKAGE_ROOT } from '../config.js';

// Spawns our MCP server over stdio with the same Node binary. Uses the compiled build when present,
// otherwise runs the TypeScript entry through tsx. Server logs (stderr) are shown in this terminal.
export async function connectDevServer(
  env: NodeJS.ProcessEnv = process.env,
  entry: 'auto' | 'source' | 'build' = 'auto',
): Promise<MCPClient> {
  const built = path.join(PACKAGE_ROOT, 'dist', 'src', 'server.js');
  const useBuild = entry === 'build' || (entry === 'auto' && existsSync(built));
  const args = useBuild ? [built] : ['--import', 'tsx', path.join(PACKAGE_ROOT, 'src', 'server.ts')];
  const childEnv = Object.fromEntries(Object.entries(env).filter((e): e is [string, string] => typeof e[1] === 'string'));
  return createMCPClient({
    transport: new StdioMCPTransport({ command: process.execPath, args, cwd: PACKAGE_ROOT, env: childEnv, stderr: 'inherit' }),
    clientName: 'lab06-hw2-qa-agent',
  });
}
