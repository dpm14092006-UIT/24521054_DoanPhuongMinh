import { defineConfig } from 'vitest/config';

// Một lệnh `npm run test` chạy unit test của cả 3 gói.
export default defineConfig({
  test: {
    projects: ['apps/api', 'apps/web', 'packages/mcp-audit', 'packages/contracts'],
  },
});
