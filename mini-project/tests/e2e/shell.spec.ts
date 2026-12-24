import { expect, test } from '@playwright/test';

test('màn hẹp: drawer trượt ra, Esc đóng và trả focus, không tràn ngang', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Menu' });
  const link = page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Reels' });
  await expect(link).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(link).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(link).toBeHidden();
  await expect(toggle).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('reels: phím M và K điều khiển video đang focus, HUD độ giật chạy theo video', async ({ page }) => {
  await page.goto('/reels');
  const video = page.locator('video');
  await video.focus();
  await page.keyboard.press('m');
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(false);
  await page.keyboard.press('m');
  await page.keyboard.press('k');
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
  await expect(page.locator('.recoil-read')).not.toContainText('Viên 1/30', { timeout: 5_000 });
  await expect(page.getByRole('img', { name: /đường giật/ })).toBeVisible();
});
