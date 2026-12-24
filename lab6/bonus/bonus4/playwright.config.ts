import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 4573);
const authPort = Number(process.env.E2E_AUTH_PORT ?? 4574);
const chrome = devices['Desktop Chrome'];

export default defineConfig({
  testDir: '.',
  testMatch: ['tests/e2e/**/*.spec.ts', 'e2e/**/*.spec.ts'],
  timeout: 120000,
  workers: 2,
  projects: [
    { name: 'chromium', testIgnore: ['**/offline.spec.ts', '**/bonus4-flow.spec.ts'], use: { ...chrome, baseURL: `http://localhost:${port}` } },
    { name: 'offline', testMatch: ['**/offline.spec.ts', '**/bonus4-flow.spec.ts'], use: { ...chrome, baseURL: `http://localhost:${authPort}` } },
  ],
  webServer: [
    {
      command: `npm run build && npx vite preview apps/web --port ${port} --strictPort`,
      url: `http://localhost:${port}`,
      reuseExistingServer: false,
    },
    {
      command: 'npx vite build --config apps/web/vite.e2e.config.ts && npx vite preview --config apps/web/vite.e2e.config.ts',
      url: `http://localhost:${authPort}`,
      reuseExistingServer: false,
    },
  ],
});
