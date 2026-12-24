import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

test('a signed-in fan posts a story and another viewer sees it live', async ({ page, browser }, testInfo) => {
  const fan = `fan_${testInfo.project.name}_${Date.now()}`;
  const text = `Fourth defeat in a row, still singing (${testInfo.project.name})`;
  const viewer = await browser.newPage();
  await viewer.goto('/');
  await expect(viewer.getByTestId('streak-headline')).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('form', { name: 'Post your reaction' })).toHaveCount(0);
  await signIn(page, fan);
  const form = page.getByRole('form', { name: 'Post your reaction' });
  await form.getByRole('radio', { name: /Heartbroken/ }).check();
  await form.getByLabel('Your story').fill(text);
  await form.getByRole('button', { name: 'Post story' }).click();
  await expect(form.getByRole('status')).toHaveText('Your story is live.');
  await expect(page.getByText(text)).toBeVisible();

  await expect(viewer.getByText(text)).toBeVisible({ timeout: 10_000 });
  await expect(viewer.getByRole('region', { name: 'Fan reaction stories' })).toContainText(`Fan ${fan}`);

  // One story per fan per match.
  await form.getByLabel('Your story').fill('Trying twice');
  await form.getByRole('button', { name: 'Post story' }).click();
  await expect(form.getByRole('status')).toHaveText('You already posted a reaction story for this match');
  await viewer.close();
});

test('form validation is announced before anything is sent', async ({ page }, testInfo) => {
  await page.goto('/');
  await signIn(page, `fan_validate_${testInfo.project.name}`);
  const form = page.getByRole('form', { name: 'Post your reaction' });
  await form.getByRole('button', { name: 'Post story' }).click();
  await expect(form.getByText('Write your reaction')).toBeVisible();
  await expect(form.getByLabel('Your story')).toHaveAttribute('aria-invalid', 'true');
});
