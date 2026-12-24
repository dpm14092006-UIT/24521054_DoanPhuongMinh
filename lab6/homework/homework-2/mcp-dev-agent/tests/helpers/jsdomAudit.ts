import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import type { AuditEngine, AxeViolationLike, PageCapture } from '../../src/tools/auditWcag.js';
import { WCAG_22_AA_TAGS } from '../../src/tools/auditWcag.js';

// Test-only stand-in for the Playwright engine: loads HTML into jsdom and runs the real axe-core with the same
// WCAG 2.2 A/AA tags. jsdom has no layout, so axe cannot judge colour contrast here (the browser E2E does).
const require = createRequire(import.meta.url);
const AXE_SOURCE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

interface AxeWindow {
  axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: AxeViolationLike[] }> };
}

export async function axeInJsdom(html: string): Promise<AxeViolationLike[]> {
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true });
  dom.window.eval(AXE_SOURCE);
  const axe = (dom.window as unknown as AxeWindow).axe;
  const result = await axe.run(dom.window.document, { runOnly: { type: 'tag', values: WCAG_22_AA_TAGS }, rules: { 'color-contrast': { enabled: false } } });
  dom.window.close();
  return result.violations;
}

// Minimal ARIA snapshot in Playwright's format for the roles the tree checks look at.
export function ariaSnapshotFromHtml(html: string): string {
  const { document } = new JSDOM(html).window;
  const lines: string[] = [];
  const nameOf = (el: Element): string => {
    const label = el.getAttribute('aria-label');
    if (label) return label;
    const id = el.getAttribute('id');
    if (id) {
      const forLabel = document.querySelector(`label[for="${id}"]`);
      if (forLabel?.textContent) return forLabel.textContent.trim();
    }
    if (el.tagName === 'IMG') return el.getAttribute('alt') ?? '';
    // Browsers fall back to the placeholder when a field has no label (accessible name computation).
    if (el.tagName === 'INPUT') return el.closest('label')?.textContent.trim() || (el.getAttribute('placeholder') ?? '');
    return el.textContent.trim();
  };
  for (const el of document.body.querySelectorAll('h1,h2,h3,h4,h5,h6,button,a[href],input,img')) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'img' && el.getAttribute('alt') === '') continue;
    const role = tag.startsWith('h') && tag.length === 2 ? 'heading' : tag === 'a' ? 'link' : tag === 'input' ? 'textbox' : tag === 'img' ? 'img' : 'button';
    const name = nameOf(el);
    const level = role === 'heading' ? ` [level=${tag.slice(1)}]` : '';
    lines.push(`- ${role}${name ? ` "${name.replace(/"/g, '\\"')}"` : ''}${level}`);
  }
  return lines.join('\n');
}

export function capture(html: string, url = 'http://127.0.0.1:5180/'): Promise<PageCapture> {
  return axeInJsdom(html).then((axeViolations) => ({
    finalUrl: url,
    title: new JSDOM(html).window.document.title,
    ariaSnapshot: ariaSnapshotFromHtml(html),
    axeViolations,
  }));
}

// AuditEngine that reads the page from a callback instead of a browser.
export function jsdomEngine(readHtml: () => string): AuditEngine {
  return (url) => capture(readHtml(), url);
}
