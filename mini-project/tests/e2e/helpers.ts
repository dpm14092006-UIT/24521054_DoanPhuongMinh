import type { Page } from '@playwright/test';

export const ROUTES = [
  { path: '/', h1: 'S3T Pulse' },
  { path: '/dossier', h1: 'Hồ sơ cộng đồng' },
  { path: '/dossier/ho-so-mau-1', h1: 'Hồ sơ mẫu 1: Kiến nghị cải thiện an toàn hẻm' },
  { path: '/man-dan', h1: 'Man Dan Crisis Tracker' },
  { path: '/reels', h1: 'Reels' },
  { path: '/agent', h1: 'AI agent và WebMCP' },
] as const;

/** Đăng nhập giả lập (VITE_AUTH_MODE=stub). */
export async function signIn(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: 'Đăng nhập' }).click();
  await page.getByText('Xin chào, Sinh viên thử').waitFor();
}
