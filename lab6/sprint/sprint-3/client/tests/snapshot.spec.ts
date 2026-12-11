import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

// Thay thế cục bộ cho browser_snapshot của Playwright MCP: xuất cây accessibility và kiểm mọi nút có tên truy cập.
test('mọi nút trên feed có accessible name', async ({ page }) => {
  await page.route('**/api/v2/posts', route =>
    route.fulfill({
      json: [{ _id: 'p1', authorUid: 'u1', username: 'tester', caption: 'bằng chứng',
        mediaUrl: 'https://example.com/a.jpg', createdAt: new Date().toISOString() }],
    }),
  );
  await page.goto('/');
  const tree = await page.locator('body').ariaSnapshot();
  mkdirSync('../docs', { recursive: true });
  writeFileSync('../docs/aria-snapshot.yml', tree);

  const buttons = page.getByRole('button');
  const n = await buttons.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    await expect(buttons.nth(i), `nút #${i} thiếu accessible name`).toHaveAccessibleName(/\S/);
  }
});
