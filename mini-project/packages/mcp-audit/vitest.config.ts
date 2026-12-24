import { defineProject } from 'vitest/config';

export default defineProject({ test: { name: 'mcp-audit', testTimeout: 60_000 } });
