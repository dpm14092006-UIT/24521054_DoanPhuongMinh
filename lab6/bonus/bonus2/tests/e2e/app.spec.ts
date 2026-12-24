import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const posts = [
  { _id: 'p1', authorUid: 'u1', username: 'Minh', caption: 'Bài thử nghiệm', mediaUrl: PIXEL, createdAt: '2026-12-24T10:00:00.000Z', clientRequestId: 'r1' },
];

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v2/posts', (route) => route.fulfill({ json: posts }));
});

test('feed hiện bài, nút Xác minh đổi trạng thái, console sạch', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/');
  await expect(page.getByText('Bài thử nghiệm')).toBeVisible();
  const verify = page.getByRole('button', { name: /xác minh/i });
  await expect(verify).toHaveAttribute('aria-pressed', 'false');
  await verify.click();
  await expect(verify).toHaveAttribute('aria-pressed', 'true');
  expect(problems).toEqual([]);
});

test('Man Dan FC: chuỗi thua 4, hạng 6/7, cách an toàn 8 điểm', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('streak')).toHaveText('4');
  await expect(page.getByTestId('rank')).toHaveText('6/7');
  await expect(page.getByTestId('gap')).toHaveText('8');
  await expect(page.getByText('Đang đứng áp chót bảng')).toBeVisible();
});

test('một trận hòa mới nhất cắt chuỗi thua về 0', async ({ page }) => {
  await page.route('**/mandan.json', async (route) => {
    const json = await (await route.fetch()).json();
    json.matches.push({ date: '2026-12-26', opponent: 'X', goalsFor: 1, goalsAgainst: 1 });
    await route.fulfill({ json });
  });
  await page.goto('/');
  await expect(page.getByTestId('streak')).toHaveText('0');
});

test('form báo lỗi khi file sai định dạng', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Mô tả').fill('thử');
  await page.getByLabel(/^Ảnh/).setInputFiles({ name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
  await page.getByRole('button', { name: 'Đăng bài' }).click();
  await expect(page.getByRole('alert')).toHaveText('Chỉ nhận JPEG, PNG, WebP');
});

test('API lỗi 500 thì hiện thông báo', async ({ page }) => {
  await page.route('**/api/v2/posts', (route) => route.fulfill({ status: 500, body: '{}' }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('500');
});

test('không vi phạm WCAG 2.2 AA (axe)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('streak')).toBeVisible();
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(result.violations).toEqual([]);
});

test('bài đã xác minh hiện nhãn của kiểm duyệt viên', async ({ page }) => {
  await page.route('**/api/v2/posts', (route) => route.fulfill({ json: [{ ...posts[0], moderation: 'verify' }] }));
  await page.goto('/');
  await expect(page.getByText('Kiểm duyệt viên đã xác minh')).toBeVisible();
});
