import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { loadConfig } from './config.js';
import { log } from './lib/log.js';
import { createDevServer } from './mcpServer.js';

// stdio entry. stdout is reserved for JSON-RPC frames: every diagnostic goes through log() to stderr.
const config = loadConfig();
const server = createDevServer(config);
await server.connect(new StdioServerTransport());
log(`stdio ready | scan root: ${config.scanRoot} | patch root: ${config.patchRoot} | audit origins: ${config.auditAllowedOrigins.join(', ')}`);

const shutdown = () => {
  void server.close().finally(() => process.exit(0));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
