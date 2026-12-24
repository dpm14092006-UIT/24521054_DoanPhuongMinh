import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const API = 'http://localhost:5103';
export const ADMIN = { Authorization: 'Bearer dev:coach' };

/** Removes every result after matchday 8 so each spec starts from the seeded crisis state. */
export async function resetToSeed(request: APIRequestContext) {
  const res = await request.get(`${API}/api/v1/matches`);
  expect(res.ok()).toBeTruthy();
  const { matches } = (await res.json()) as { matches: { id: string; matchday: number }[] };
  for (const m of matches.filter((x) => x.matchday > 8)) {
    const del = await request.delete(`${API}/api/v1/matches/${m.id}`, { headers: ADMIN });
    expect([204, 404]).toContain(del.status());
  }
}

export async function signIn(page: Page, uid: string) {
  await page.getByLabel('Test user id').fill(uid);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}
