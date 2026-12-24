import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

const jpg = path.join(import.meta.dirname, 'anh-mau.jpg');

test('đăng ảnh: chữ ký từ API, file đi thẳng lên Cloudinary (giả lập), API không nhận byte ảnh', async ({ page }) => {
  const apiMultipart: string[] = [];
  let cloudinaryForm = '';
  page.on('request', (req) => {
    if (req.url().startsWith('http://localhost:8080') && (req.headers()['content-type'] ?? '').includes('multipart')) apiMultipart.push(req.url());
  });
  // Giả lập Cloudinary: nhận FormData, trả secure_url thuộc cloud "demo-stub" của API chạy thử
  await page.route('https://api.cloudinary.com/**', async (route) => {
    cloudinaryForm = route.request().postData() ?? '';
    await route.fulfill({
      json: { secure_url: 'https://res.cloudinary.com/demo-stub/image/upload/v1/s3t-pulse/sv-uit-01/anh-mau.jpg', public_id: 's3t-pulse/sv-uit-01/anh-mau', bytes: 27871, format: 'jpg' },
    });
  });
  await page.route('https://res.cloudinary.com/**', async (route) => route.fulfill({ body: await readFile(jpg), contentType: 'image/jpeg' }));

  await page.goto('/');
  await signIn(page);
  await page.getByLabel('Ảnh (JPG, PNG hoặc WebP, tối đa 5 MB)').setInputFiles(jpg);
  const caption = `Ảnh thử e2e ${Date.now()}`;
  await page.getByLabel('Chú thích').fill(caption);
  await page.getByRole('button', { name: 'Đăng bài' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã đăng bài.' })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: caption })).toBeVisible();

  // CRUD: tác giả sửa chú thích rồi xoá chính bài vừa đăng.
  const card = page.getByRole('article').filter({ hasText: caption });
  await card.getByRole('button', { name: 'Sửa' }).click();
  await page.getByLabel('Sửa chú thích').fill(`${caption} đã sửa`);
  await page.getByRole('button', { name: 'Lưu' }).click();
  const edited = page.getByRole('article').filter({ hasText: `${caption} đã sửa` });
  await edited.getByRole('button', { name: 'Xoá' }).click();
  await edited.getByRole('button', { name: 'Xác nhận xoá' }).click();
  await expect(edited).toHaveCount(0);

  expect(apiMultipart).toEqual([]);
  expect(cloudinaryForm).toContain('name="signature"');
  expect(cloudinaryForm).not.toContain('stub-secret-not-real');
});

test('file .exe đổi tên thành .jpg bị chặn ngay trên trình duyệt', async ({ page }) => {
  await page.goto('/');
  await signIn(page);
  await page.getByLabel('Ảnh (JPG, PNG hoặc WebP, tối đa 5 MB)').setInputFiles({ name: 'meo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('MZ\x90\x00 day la file exe gia') });
  await expect(page.getByRole('alert')).toHaveText('File này không phải ảnh JPG, PNG hoặc WebP.');
});

test('API trả 401 khi gọi không có Bearer token', async ({ request }) => {
  const res = await request.post('http://localhost:8080/api/v2/media/sign', { data: { mimeType: 'image/jpeg', size: 100 } });
  expect(res.status()).toBe(401);
});
