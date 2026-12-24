import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { loadConfig, PACKAGE_ROOT } from '../../src/config.js';
import { auditRoute, playwrightEngine, WCAG_22_AA_TAGS } from '../../src/tools/auditWcag.js';
import { proposePatch } from '../../src/tools/proposeA11yPatch.js';

// Real-browser check of the whole loop on the sandbox page served at 127.0.0.1:5180 (see playwright.config.ts).
const config = loadConfig({}, PACKAGE_ROOT);
const sandboxFile = path.join(config.patchRoot, 'index.html');

test.describe.configure({ mode: 'serial' });

test('the broken page fails WCAG 2.2 AA, including colour contrast', async ({ page }) => {
  await page.goto('/');
  const axe = await new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS).analyze();
  const ids = axe.violations.map((v) => v.id);
  expect(ids).toEqual(expect.arrayContaining(['button-name', 'html-has-lang', 'image-alt', 'label', 'color-contrast', 'document-title']));
});

test('audit_wcag_route (real Chromium) -> propose_a11y_patch -> audit again = 0', async ({ page }) => {
  const original = await readFile(sandboxFile, 'utf8');
  try {
    const before = await auditRoute(config, playwrightEngine(config.chromePath), { url: 'http://127.0.0.1:5180/' });
    expect(before.violationCount).toBeGreaterThanOrEqual(7);
    expect(before.violations.some((v) => v.source === 'aria-tree' && v.id === 'heading-level-skip')).toBe(true);

    const patch = await proposePatch(config, { file: 'index.html' });
    expect(patch.applied).toBe(true);

    const after = await auditRoute(config, playwrightEngine(config.chromePath), { url: 'http://127.0.0.1:5180/' });
    expect(after.violations).toEqual([]);

    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Search' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Latest posts' })).toBeVisible();
  } finally {
    await writeFile(sandboxFile, original); // leave the sandbox broken for the next run
  }
});
