// WCAG 2.2 AA checks with axe-core, plus keyboard-only navigation.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test('the public dashboard has no WCAG 2.2 AA violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('streak-headline')).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('the admin and reaction forms have no WCAG 2.2 AA violations', async ({ page }) => {
  await page.goto('/');
  await signIn(page, 'coach');
  await expect(page.getByRole('form', { name: 'Enter a result (admin)' })).toBeVisible();
  await page.getByRole('form', { name: 'Post your reaction' }).getByRole('button', { name: 'Post story' }).click();
  await expect(page.getByText('Write your reaction')).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('keyboard users can skip to the dashboard and reach the scrollable table', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium');
  await page.goto('/');
  await expect(page.getByTestId('streak-headline')).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to dashboard' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  const region = page.getByRole('region', { name: 'League table, scrollable' });
  for (let i = 0; i < 10 && !(await region.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(region).toBeFocused();
});
