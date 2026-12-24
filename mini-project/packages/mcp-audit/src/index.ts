#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { createAuditServer } from './server';

// stdio: stdout là kênh JSON-RPC, nên mọi log phải ra stderr.
const server = createAuditServer({ readOnly: false });
await server.connect(new StdioServerTransport());
console.error('s3t-mcp-audit đang chạy qua stdio');
