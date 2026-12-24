import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// 1x1 transparent PNG served for every CDN image.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const posts = [
  {
    _id: '6763c0de0000000000000002',
    authorUid: 'uid-bob',
    username: 'bob',
    caption: 'Broken barrier at gate 3',
    mediaUrl: 'https://res.cloudinary.com/demo/image/upload/v1/lab6-hw1/uid-bob/posts/b.jpg',
    createdAt: '2026-12-19T09:00:00.000Z',
    verifyCount: 2,
    verifiedByMe: false,
  },
  {
    _id: '6763c0de0000000000000001',
    authorUid: 'uid-carol',
    username: 'carol',
    caption: 'CCTV still from 21:40',
    mediaUrl: 'https://res.cloudinary.com/demo/image/upload/v1/lab6-hw1/uid-carol/posts/a.jpg',
    createdAt: '2026-12-18T21:40:00.000Z',
    verifyCount: 0,
    verifiedByMe: false,
  },
];

const stories = [
  {
    _id: '6763c0de00000000000000a1',
    username: 'bob',
    label: 'Gate 3 tonight',
    mediaUrl: 'https://res.cloudinary.com/demo/image/upload/v1/lab6-hw1/uid-bob/stories/s.jpg',
    createdAt: new Date(Date.now() - 3_600_000).toISOString(),
    expiresAt: new Date(Date.now() + 20 * 3_600_000).toISOString(),
  },
];

async function mockBackend(page: Page) {
  await page.route('**/api/v2/posts', (route) => route.fulfill({ json: posts }));
  await page.route('**/api/v2/stories', (route) => route.fulfill({ json: stories }));
  await page.route('https://res.cloudinary.com/**', (route) => route.fulfill({ body: PIXEL, contentType: 'image/png' }));
}

test.describe('HW1 evidence feed', () => {
  test.beforeEach(async ({ page }) => mockBackend(page));

  test('renders stories and posts with stable cards and lazy images', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('#JusticeForHimassTanVuu');
    await expect(page.getByRole('article')).toHaveCount(2);
    await expect(page.getByRole('img', { name: 'Gate 3 tonight' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Broken barrier at gate 3' })).toHaveAttribute('loading', 'lazy');
    await expect(page.getByText('2 verifications')).toBeVisible();
    // Signed out: verify buttons are disabled and say why.
    const verify = page.getByRole('button', { name: 'Verify Evidence' }).first();
    await expect(verify).toBeDisabled();
    await expect(verify).toHaveAttribute('aria-pressed', 'false');
  });

  test('has zero axe WCAG 2.2 AA violations (including colour contrast)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('article')).toHaveCount(2);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
  });

  test('logs no console warnings or errors', async ({ page }) => {
    const messages: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'warning' || msg.type() === 'error') messages.push(msg.text());
    });
    page.on('pageerror', (err) => messages.push(err.message));
    await page.goto('/');
    await expect(page.getByRole('article')).toHaveCount(2);
    expect(messages).toEqual([]);
  });

  test('is keyboard usable: skip link and story controls', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    await page.getByRole('button', { name: 'Next stories' }).focus();
    await expect(page.getByRole('button', { name: 'Next stories' })).toBeFocused();
  });

  test('shows an alert when the API fails', async ({ page }) => {
    await page.unroute('**/api/v2/posts');
    await page.route('**/api/v2/posts', (route) => route.fulfill({ status: 500, json: { error: 'Internal Server Error' } }));
    await page.goto('/');
    await expect(page.getByRole('alert')).toContainText('Internal Server Error');
  });
});
