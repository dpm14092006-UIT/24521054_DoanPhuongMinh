// Bonus 4: đo độ trễ bấm nút khi chữ đang stream, so sánh 2 cách (cần trình duyệt Chromium).
//   BONUS4_URL=http://localhost:4173 npx playwright test e2e/bonus4-inp.spec.ts
import { expect, test } from '@playwright/test';

const URL = (process.env.BONUS4_URL ?? '') + '/?inp-lab';

async function measure(page: import('@playwright/test').Page, label: RegExp) {
  await page.goto(URL);
  await page.getByLabel(label).check();
  await page.getByRole('button', { name: 'Bắt đầu stream' }).click();
  const tap = page.getByRole('button', { name: /Bấm thử/ });
  for (let i = 0; i < 10; i++) {
    await tap.click();
    await page.waitForTimeout(100);
  }
  await expect(page.getByTestId('inp-status')).toHaveText('Xong', { timeout: 60_000 });
  return {
    worst: (await page.getByTestId('inp-worst').textContent())?.startsWith('<16') ? 16 : Number.parseInt((await page.getByTestId('inp-worst').textContent()) ?? 'NaN', 10),
    renders: Number.parseInt((await page.getByTestId('inp-renders').textContent()) ?? '0', 10),
  };
}

test('gộp theo khung hình: độ trễ bấm <= 200ms và vẽ lại ít hơn hẳn', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const naive = await measure(page, /Không gộp/);
  const batched = await measure(page, /Gộp theo khung hình/);
  console.log(`[Event Timing, CPU 4x; 16ms là cận trên khi không có mẫu vượt ngưỡng] không gộp: ${naive.worst} ms, ${naive.renders} lần vẽ | gộp: ${batched.worst} ms, ${batched.renders} lần vẽ`);
  expect(batched.worst).toBeLessThanOrEqual(200);
  expect(batched.renders).toBeLessThan(naive.renders);
});
