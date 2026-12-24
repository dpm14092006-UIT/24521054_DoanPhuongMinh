import { defineConfig, devices } from '@playwright/test';

/**
 * E2E + a11y. Tự bật API (MongoDB trong bộ nhớ, đăng nhập giả lập) và web build chế độ stub.
 * Cloudinary được giả lập bằng page.route trong test upload, nên không cần mạng.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /a11y\.spec\.ts/ },
  ],
  webServer: [
    { command: 'npm run dev:local -w apps/api', url: 'http://localhost:8080/api/v2/health', reuseExistingServer: !process.env.CI, timeout: 180_000 },
    { command: 'npm run preview:stub -w apps/web', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI, timeout: 120_000 },
  ],
});
