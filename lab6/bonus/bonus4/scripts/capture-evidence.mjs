import { mkdir } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = path.join(root, 'screenshots');
await mkdir(shots, { recursive: true });
// Terminal output (tests, headers) is captured from a real terminal window; this script covers the UI only.
const previews = [];

process.env.WEB_ORIGINS = 'http://localhost:4573,http://localhost:4574';
process.env.FIREBASE_PROJECT_ID = 'lab6-local-evidence';
delete process.env.REDIS_URL;
delete process.env.GEMINI_API_KEY;
const fixtureIdentity = 'local-evidence-u1';
// This loader exists only inside the evidence CLI process, never the production API.
// It replaces the unavailable identity provider while retaining the actual Express routes.
const fixtureAuthModule = 'data:text/javascript,' + encodeURIComponent(`export function getAuth() { return { async verifyIdToken(value) {
  if (value !== ${JSON.stringify(fixtureIdentity)}) throw new Error('Invalid local test identity');
  return { uid: 'u1', name: 'Local test identity' };
} }; }`);
const authHook = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'firebase-admin/auth') return { url: fixtureAuthModule, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
const { app } = await import('../apps/api/src/app.ts');
const api = await new Promise(resolve => { const server = app.listen(4600, '127.0.0.1', () => resolve(server)); });
const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
const page = await context.newPage();

try {
  const { preview: vitePreview } = await import('vite');
  previews.push(await vitePreview({
    configFile: path.join(root, 'apps/web/vite.e2e.config.ts'),
    preview: { host: '127.0.0.1', port: 4574, strictPort: true },
    plugins: [{
      name: 'local-evidence-identity-bridge',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.method !== 'POST' || req.url !== '/api/v2/ai/caption') return next();
          // Evidence harness only: bridge the test-only web identity to the fixture provider above.
          // Production auth middleware and the actual AI stream route execute unchanged.
          if (req.headers.authorization !== 'Bearer fake-token-u1') { res.writeHead(401).end(); return; }
          req.headers.authorization = `Bearer ${fixtureIdentity}`;
          app(req, res, next);
        });
      },
    }],
  }));
  // Test-only identity and an empty feed isolate UI behavior from unavailable cloud accounts.
  await page.route('**/api/v2/posts', route => route.fulfill({ json: [] }));
  let signingRequests = 0;
  await page.route('**/api/v2/media/sign', route => { signingRequests++; return route.abort(); });
  const cspErrors = [];
  page.on('console', message => { if (/Content Security Policy|Refused to/i.test(message.text())) cspErrors.push(message.text()); });
  await page.goto('http://localhost:4574');
  await page.getByLabel('Mô tả', { exact: true }).fill('File giả được đổi đuôi thành PNG');
  await page.getByLabel(/^Ảnh/).setInputFiles({ name: 'gia-mao.png', mimeType: 'image/png', buffer: Buffer.from('MZ executable test fixture') });
  await page.getByRole('button', { name: 'Đăng bài', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'File không phải ảnh' }).waitFor();
  if (signingRequests !== 0) throw new Error('Spoofed file requested an upload signature');
  await page.getByRole('alert').filter({ hasText: 'File không phải ảnh' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(shots, '04-browser-rejects-spoof.png') });

  await page.goto('http://localhost:4574');
  const helper = page.locator('.ai-helper');
  await page.getByLabel('Ghi chú ngắn về ảnh').fill('Ảnh hiện trường lúc 9 giờ sáng');
  await helper.getByRole('button', { name: 'Gợi ý', exact: true }).click();
  await helper.getByText('Chế độ demo: API chưa có GEMINI_API_KEY', { exact: true }).waitFor();
  await helper.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(shots, '05-ai-demo-streaming.png') });
  await page.getByLabel('Ghi chú ngắn về ảnh').click();
  await page.keyboard.press('Tab');
  const focus = await page.evaluate(() => {
    const element = document.activeElement;
    const style = getComputedStyle(element);
    return { text: element.textContent, width: style.outlineWidth, style: style.outlineStyle };
  });
  if (Number.parseFloat(focus.width) < 2) throw new Error('Keyboard focus ring is not visible');
  await page.screenshot({ path: path.join(shots, '06-keyboard-focus.png') });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.screenshot({ path: path.join(shots, '07-dark-theme.png') });

  const cdp = await context.newCDPSession(page);
  const benchmark = [];
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  try {
    for (const [mode, label] of [['naive', /Không gộp/], ['batched', /Gộp theo khung hình/]]) {
      await page.goto('http://localhost:4574/?inp-lab');
      await page.getByLabel(label).check();
      await page.getByRole('button', { name: 'Bắt đầu stream', exact: true }).click();
      for (let i = 0; i < 10; i++) {
        await page.getByRole('button', { name: /^Bấm thử/ }).click();
        await delay(100);
      }
      await page.getByTestId('inp-status').filter({ hasText: 'Xong' }).waitFor({ timeout: 90000 });
      const result = { mode, cpuSlowdown: 4, worst: await page.getByTestId('inp-worst').innerText(), renders: await page.getByTestId('inp-renders').innerText() };
      benchmark.push(result);
      await page.locator('.inp-lab').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(shots, `${mode === 'naive' ? '08' : '09'}-inp-${mode}-cpu4x.png`) });
      console.log(JSON.stringify(result));
    }
  } finally { await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); }
  if (cspErrors.length) console.log('CSP violations:', cspErrors);
} finally {
  await browser.close();
  for (const preview of previews) await new Promise(resolve => preview.httpServer.close(resolve));
  await new Promise(resolve => api.close(resolve));
  authHook.deregister();
}
