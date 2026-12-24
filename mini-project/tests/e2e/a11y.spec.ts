import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { ROUTES } from './helpers';

for (const r of ROUTES) {
  test(`axe WCAG 2.2 AA: ${r.path}`, async ({ page }) => {
    await page.goto(r.path);
    await expect(page.getByRole('heading', { level: 1, name: r.h1 })).toBeVisible();
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(res.violations.map((v) => `${v.id} (${v.nodes.length})`)).toEqual([]);
  });

  test(`vùng chạm ≥ 44×44 px: ${r.path}`, async ({ page }) => {
    await page.goto(r.path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // Nút, link điều hướng, ô nhập. (Link nằm giữa câu văn được WCAG 2.5.8 miễn trừ.)
    const targets = page.locator('button:visible, .site-header a:visible, input:visible, textarea:visible, select:visible');
    const small: string[] = [];
    for (const el of await targets.all()) {
      const box = await el.boundingBox();
      const type = await el.getAttribute('type');
      const min = type === 'radio' || type === 'checkbox' ? 24 : 44;
      if (box && (box.height < min || box.width < min)) small.push(`${await el.evaluate((n) => n.outerHTML.slice(0, 80))} ${Math.round(box.width)}×${Math.round(box.height)}`);
    }
    expect(small).toEqual([]);
  });
}

test('bàn phím: Tab đầu tiên tới skip link, Enter đưa focus vào nội dung chính', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Bỏ qua tới nội dung chính' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('có /llms.txt mô tả công cụ WebMCP', async ({ request }) => {
  const res = await request.get('/llms.txt');
  expect(res.ok()).toBe(true);
  expect(await res.text()).toContain('sign_petition');
});
