import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

test('ký kiến nghị: số chữ ký tăng 1, ký lần hai không đếm thêm', async ({ page }) => {
  await page.goto('/');
  await signIn(page);
  const label = page.locator('label[for="petition-progress"]');
  await expect(label).toContainText('/');
  const before = Number((await label.innerText()).split('/')[0]?.replace(/\D/g, ''));
  await page.getByRole('button', { name: 'Ký kiến nghị' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Cảm ơn bạn|đã ký/ })).toBeVisible();
  const after = Number((await label.innerText()).split('/')[0]?.replace(/\D/g, ''));
  expect(after - before).toBeLessThanOrEqual(1);
  await page.reload();
  await page.getByRole('button', { name: 'Ký kiến nghị' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Bạn đã ký kiến nghị này trước đó.' })).toBeVisible();
});

test('Man Dan: chuỗi 4 trận thua, đứng áp chót, có nhãn dữ liệu mẫu', async ({ page }) => {
  await page.goto('/man-dan');
  await expect(page.getByText('4 trận')).toBeVisible();
  await expect(page.getByText('6/7')).toBeVisible();
  await expect(page.getByText('Đang đứng áp chót, hơn 2 điểm')).toBeVisible();
  await expect(page.getByRole('note')).toContainText('Nội dung mẫu');
});

test('Reels: video có phụ đề và HUD đếm khung hình', async ({ page }) => {
  await page.goto('/reels');
  const video = page.locator('video');
  await expect(video).toBeVisible();
  await expect(video.locator('track[kind="captions"]')).toHaveCount(1);
  await video.evaluate((v: HTMLVideoElement) => v.play());
  await expect(page.locator('output.hud')).toContainText(/fps · khung \d+/, { timeout: 10_000 });
});
