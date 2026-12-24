// Playwright E2E: boots the real API (in-memory store, seeded demo season, dev tokens) and the
// production client build, then drives them in Chromium on desktop and mobile viewports.
import { defineConfig, devices } from '@playwright/test';

const API_PORT = 5103;
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 4173);
// Local override for machines where `npx playwright install` cannot download browsers.
const executablePath = process.env.PW_CHROMIUM_PATH;
const launchOptions = executablePath ? { executablePath, args: ['--no-sandbox'] } : {};

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1, // the specs share one seeded API and restore it after each write
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    launchOptions,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], launchOptions } },
    { name: 'mobile', use: { ...devices['Pixel 7'], launchOptions } },
  ],
  webServer: [
    {
      command: 'npm --prefix ../server run build && node ../server/dist/server.js',
      url: `http://localhost:${API_PORT}/healthz`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        PORT: String(API_PORT),
        NODE_ENV: 'test',
        DATA_STORE: 'memory',
        SEED_DEMO: 'true',
        AUTH_MODE: 'dev',
        ADMIN_UIDS: 'coach',
        CLIENT_ORIGIN: `http://localhost:${WEB_PORT}`,
        WRITE_RATE_LIMIT_PER_MIN: '1000',
      },
    },
    {
      command: `npx vite build --mode e2e --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      // No .env file in the repository: the E2E build gets its non-secret settings from here.
      env: {
        VITE_API_BASE_URL: `http://localhost:${API_PORT}`,
        VITE_PUSHER_KEY: '',
        VITE_POLL_MS: '1000',
        VITE_FIREBASE_API_KEY: '',
        VITE_FIREBASE_AUTH_DOMAIN: '',
        VITE_FIREBASE_PROJECT_ID: '',
        VITE_FIREBASE_APP_ID: '',
        VITE_SENTRY_DSN: '',
        VITE_DEV_AUTH: 'true',
      },
    },
  ],
});
