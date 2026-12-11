import { test, expect } from '@playwright/test';

test('trang có tiêu đề và thanh stories', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '#JusticeForHimassTanVuu' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Nhật ký sự cố người chơi' })).toBeVisible();
});

test('nút Like có aria-pressed và đổi trạng thái', async ({ page }) => {
  await page.route('**/api/v2/posts', route =>
    route.fulfill({
      json: [{
        _id: 'p1', authorUid: 'u1', username: 'tester', caption: 'bằng chứng',
        mediaUrl: 'https://example.com/a.jpg', createdAt: new Date().toISOString(),
      }],
    }),
  );
  await page.goto('/');
  const like = page.getByRole('button', { name: 'Thích', exact: true });
  await expect(like).toHaveAttribute('aria-pressed', 'false');
  await like.click();
  await expect(page.getByRole('button', { name: 'Bỏ thích' })).toHaveAttribute('aria-pressed', 'true');
});
