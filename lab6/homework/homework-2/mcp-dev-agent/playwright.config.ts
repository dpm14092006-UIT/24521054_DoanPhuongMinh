import { defineConfig, devices } from '@playwright/test';

// Browser E2E: serves the sandbox copy of the broken page on 127.0.0.1:5180 and checks it with axe.
// Needs a browser: run `npx playwright install chromium` once.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:5180', ...devices['Desktop Chrome'] },
  webServer: {
    command: 'npx tsx scripts/sandbox.ts && npx tsx scripts/serve.ts',
    url: 'http://127.0.0.1:5180/',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
