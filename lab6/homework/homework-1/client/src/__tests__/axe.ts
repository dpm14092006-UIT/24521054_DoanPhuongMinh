import axe from 'axe-core';
import { expect } from 'vitest';

// axe-core WCAG 2.2 A/AA rules inside jsdom. color-contrast needs real layout, so it runs in the
// Playwright e2e suite instead.
export async function expectNoA11yViolations(container: Element) {
  const result = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}
