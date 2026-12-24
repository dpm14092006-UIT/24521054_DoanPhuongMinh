// Bonus 4: kiểm WCAG 2.2 AA trên trình duyệt thật (cần `npx playwright install chromium`).
// Chạy: npm run build -w apps/web && npm run preview -w apps/web, rồi ở cửa sổ khác:
//   BONUS4_URL=http://localhost:4173 npx playwright test e2e/bonus4-a11y.spec.ts
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const URL = process.env.BONUS4_URL ?? '/';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`axe không có lỗi WCAG 2.2 AA (giao diện ${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto(URL);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    console.log(`[axe ${colorScheme}] vi phạm:`, result.violations.map((v) => `${v.id} (${v.nodes.length})`));
    expect(result.violations).toEqual([]);
  });
}

test('mọi nút và link đứng riêng có vùng bấm >= 44x44', async ({ page }) => {
  await page.goto(URL);
  const small = await page.$$eval('button, a, [role=button], select', (els) =>
    els
      .filter((el) => !el.closest('p') && (el as HTMLElement).offsetParent !== null)
      .map((el) => ({ text: (el.textContent ?? '').trim().slice(0, 30), ...el.getBoundingClientRect().toJSON() }))
      .filter((r) => r.width < 44 || r.height < 44),
  );
  expect(small).toEqual([]);
});

test('Tab đi hết trang rồi quay lại đầu, không kẹt; vòng focus dày >= 2px', async ({ page }) => {
  await page.goto(URL);
  const seen: string[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      return { key: `${el.tagName}#${el.id}.${el.textContent?.trim().slice(0, 20)}`, outline: Number.parseFloat(s.outlineWidth), style: s.outlineStyle };
    });
    if (!info) continue;
    expect(info.style, `${info.key} thiếu vòng focus`).not.toBe('none');
    expect(info.outline).toBeGreaterThanOrEqual(2);
    if (seen.includes(info.key) && seen[0] === info.key) break; // đã vòng lại phần tử đầu tiên
    seen.push(info.key);
  }
  expect(new Set(seen).size).toBeGreaterThan(2); // focus có di chuyển qua nhiều phần tử, không bị nhốt
});
