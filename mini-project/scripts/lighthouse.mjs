// Chạy Lighthouse (chỉ hạng mục Accessibility + Performance) cho từng route và chặn nếu a11y < 95.
// Cần: Chrome/Chromium trên máy, web đang chạy ở BASE_URL (mặc định http://localhost:4173).
// Dùng: npm run lighthouse   hoặc   BASE_URL=https://staging.example.com npm run lighthouse
import { mkdir, writeFile } from 'node:fs/promises';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';

const BASE = process.env.BASE_URL ?? 'http://localhost:4173';
const ROUTES = ['/', '/dossier', '/dossier/ho-so-mau-1', '/man-dan', '/reels', '/agent'];
const MIN_A11Y = 95;

await mkdir('lighthouse-report', { recursive: true });
const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-sandbox'] });
let failed = 0;
try {
  for (const route of ROUTES) {
    const result = await lighthouse(`${BASE}${route}`, { port: chrome.port, output: 'html', onlyCategories: ['accessibility', 'performance'], logLevel: 'error' });
    if (!result) throw new Error(`Lighthouse không trả kết quả cho ${route}`);
    const a11y = Math.round((result.lhr.categories.accessibility?.score ?? 0) * 100);
    const perf = Math.round((result.lhr.categories.performance?.score ?? 0) * 100);
    const name = route === '/' ? 'home' : route.slice(1).replaceAll('/', '_');
    await writeFile(`lighthouse-report/${name}.html`, String(result.report));
    const ok = a11y >= MIN_A11Y;
    if (!ok) failed++;
    console.log(`${ok ? '✅' : '❌'} ${route.padEnd(22)} Accessibility ${a11y}  Performance ${perf}`);
  }
} finally {
  await chrome.kill();
}
console.log(failed ? `\n${failed} route có Accessibility < ${MIN_A11Y}` : `\nMọi route đạt Accessibility ≥ ${MIN_A11Y}. Báo cáo HTML trong lighthouse-report/`);
process.exit(failed ? 1 : 0);
