import { expect, test } from '@playwright/test';
import { resetToSeed } from './helpers';

test.beforeEach(async ({ request }) => {
  await resetToSeed(request);
});

test('shows the losing streak, table position and 2nd-from-bottom status', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Man Dan FC Crisis Tracker' })).toBeVisible();
  await expect(page.getByTestId('streak-headline')).toHaveText('4 defeats in a row');
  await expect(page.getByTestId('position-text')).toHaveText('Man Dan FC is 9th of 10');
  await expect(page.getByTestId('sfb-text')).toHaveText('Man Dan FC is 2nd from bottom');
  await expect(page.getByText('4 points clear of the bottom club')).toBeVisible();
});

test('renders the full league table with the tracked club marked', async ({ page }) => {
  await page.goto('/');
  const table = page.getByRole('table');
  await expect(table.getByRole('row')).toHaveCount(11);
  const tracked = table.locator('tr[aria-current="true"]');
  await expect(tracked).toContainText('Man Dan FC');
  await expect(tracked.locator('td').first()).toHaveText('9');
  await expect(table.getByRole('row').nth(1)).toContainText('Saigon Rivers');
});

test('lists recent results newest first', async ({ page }) => {
  await page.goto('/');
  const results = page.getByRole('region', { name: 'Recent results' }).getByRole('listitem');
  await expect(results).toHaveCount(5);
  await expect(results.first()).toContainText('Defeat');
  await expect(results.first()).toContainText('MD8 · at Hanoi Comets');
  await expect(results.first()).toContainText('0–3');
});

test('shows a clear error and recovers when the API comes back', async ({ page }) => {
  let fail = true;
  await page.route('**/api/v1/tracker', async (route) => {
    if (fail) await route.abort('connectionrefused');
    else await route.continue();
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Cannot reach the tracker API');
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('streak-headline')).toHaveText('4 defeats in a row');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('rejects a response that breaks the Zod contract', async ({ page }) => {
  await page.route('**/api/v1/tracker', (route) => route.fulfill({ json: { losingStreak: 'four' } }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('unexpected shape');
});
