import { expect, test } from '@playwright/test';

test('disguised executable is rejected before requesting an upload signature', async ({ page }) => {
  const signing: string[] = [];
  await page.route('**/api/v2/posts', route => route.fulfill({ json: [] }));
  await page.route('**/api/v2/media/sign', route => {
    signing.push(route.request().url());
    return route.fulfill({ status: 500 });
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Đăng xuất (Minh (demo))', exact: true })).toBeVisible();
  await page.getByLabel('Mô tả', { exact: true }).fill('A renamed executable should not upload');
  await page.getByLabel(/^Ảnh/).setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('MZ executable masquerading as PNG') });
  await page.getByRole('button', { name: 'Đăng bài', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('File không phải ảnh JPEG/PNG/WebP thật');
  expect(signing).toEqual([]);
  await expect(page.getByText('Pending Sync', { exact: true })).toHaveCount(0);
});
