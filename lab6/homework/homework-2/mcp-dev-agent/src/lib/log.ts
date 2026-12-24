// Diagnostics go to stderr only: on a stdio MCP server, stdout carries JSON-RPC frames and nothing else.
export function log(message: string): void {
  process.stderr.write(`[mcp-dev-agent] ${message}\n`);
}
