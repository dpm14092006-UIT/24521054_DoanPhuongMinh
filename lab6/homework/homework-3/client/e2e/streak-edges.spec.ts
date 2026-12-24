// Streak-edge regression through the real UI and API: a draw resets the streak live in another
// browser, a correction to a defeat extends it, and deleting the result restores it.
import { expect, test } from '@playwright/test';
import { ADMIN, API, resetToSeed, signIn } from './helpers';

test.beforeEach(async ({ request }) => {
  await resetToSeed(request);
});
test.afterEach(async ({ request }) => {
  await resetToSeed(request);
});

test('an admin enters a 0-0 draw and a second viewer sees the streak reset without reloading', async ({ page, browser }) => {
  const viewer = await browser.newPage();
  await viewer.goto('/');
  await expect(viewer.getByTestId('streak-headline')).toHaveText('4 defeats in a row');

  await page.goto('/');
  await signIn(page, 'coach');
  const form = page.getByRole('form', { name: 'Enter a result (admin)' });
  await expect(form).toBeVisible();
  await expect(form.getByLabel('Matchday')).toHaveValue('9');
  await form.getByLabel('Home team').selectOption('Man Dan FC');
  await form.getByLabel('Away team').selectOption('Quy Nhon Kites');
  await form.getByLabel('Kick-off').fill('2026-10-03T19:00');
  await form.getByLabel('Home goals').fill('0');
  await form.getByLabel('Away goals').fill('0');
  await form.getByRole('button', { name: 'Save result' }).click();
  await expect(form.getByRole('status')).toContainText('Saved: MD9 Man Dan FC 0–0 Quy Nhon Kites');
  await expect(page.getByTestId('streak-headline')).toHaveText('No current losing streak');

  // The viewer never reloads: polling (or Pusher in production) brings the new summary.
  await expect(viewer.getByTestId('streak-headline')).toHaveText('No current losing streak', { timeout: 10_000 });
  await expect(viewer.getByRole('region', { name: 'Recent results' }).getByRole('listitem').first()).toContainText('Draw');
  await viewer.close();
});

test('a corrected score extends the streak and deleting the result restores it', async ({ page, request }) => {
  await page.goto('/');
  const created = await request.post(`${API}/api/v1/matches`, {
    headers: ADMIN,
    data: { matchday: 9, homeTeam: 'Man Dan FC', awayTeam: 'Quy Nhon Kites', homeGoals: 0, awayGoals: 0, playedAt: '2026-10-03T19:00:00+07:00' },
  });
  expect(created.status()).toBe(201);
  const { match } = (await created.json()) as { match: { id: string } };
  await expect(page.getByTestId('streak-headline')).toHaveText('No current losing streak', { timeout: 10_000 });

  const patched = await request.patch(`${API}/api/v1/matches/${match.id}`, { headers: ADMIN, data: { awayGoals: 1 } });
  expect(patched.status()).toBe(200);
  await expect(page.getByTestId('streak-headline')).toHaveText('5 defeats in a row', { timeout: 10_000 });
  await expect(page.getByText('Longest this season: 5 defeats')).toBeVisible();

  const deleted = await request.delete(`${API}/api/v1/matches/${match.id}`, { headers: ADMIN });
  expect(deleted.status()).toBe(204);
  await expect(page.getByTestId('streak-headline')).toHaveText('4 defeats in a row', { timeout: 10_000 });
});

test('a double-submitted result with one Idempotency-Key is stored once', async ({ request }) => {
  const body = { matchday: 9, homeTeam: 'Man Dan FC', awayTeam: 'Quy Nhon Kites', homeGoals: 1, awayGoals: 2, playedAt: '2026-10-03T19:00:00+07:00' };
  const headers = { ...ADMIN, 'Idempotency-Key': 'e2e-double-submit-0001' };
  const [a, b] = await Promise.all([
    request.post(`${API}/api/v1/matches`, { headers, data: body }),
    request.post(`${API}/api/v1/matches`, { headers, data: body }),
  ]);
  expect([a.status(), b.status()].sort()).toEqual([200, 201]);
  const list = (await (await request.get(`${API}/api/v1/matches`)).json()) as { matches: { matchday: number }[] };
  expect(list.matches.filter((m) => m.matchday === 9)).toHaveLength(1);
});

test('writes without a valid token are refused', async ({ request }) => {
  const body = { matchday: 9, homeTeam: 'Man Dan FC', awayTeam: 'Quy Nhon Kites', homeGoals: 0, awayGoals: 0, playedAt: '2026-10-03T19:00:00+07:00' };
  expect((await request.post(`${API}/api/v1/matches`, { data: body })).status()).toBe(401);
  expect((await request.post(`${API}/api/v1/matches`, { headers: { Authorization: 'Bearer dev:fan' }, data: body })).status()).toBe(403);
});
