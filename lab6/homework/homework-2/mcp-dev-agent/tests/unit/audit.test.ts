import { describe, expect, it, vi } from 'vitest';
import { checkAriaTree, parseAriaSnapshot } from '../../src/tools/ariaSnapshot.js';
import { assertAllowedOrigin, auditRoute, buildReport, playwrightEngine, type PageCapture } from '../../src/tools/auditWcag.js';

// Shape copied from Playwright's locator.ariaSnapshot() output.
const SNAPSHOT = `- banner:
  - heading "Man Dan FC fan feed" [level=1]
  - button
- main:
  - heading "Latest posts" [level=3]
  - img
  - paragraph: Posted 2 hours ago
  - textbox
  - button "Subscribe"
  - link "Say \\"hi\\"":
    - /url: /hi`;

describe('parseAriaSnapshot', () => {
  it('reads role, quoted name, attributes and depth', () => {
    const nodes = parseAriaSnapshot(SNAPSHOT);
    expect(nodes.map((n) => n.role)).toEqual(['banner', 'heading', 'button', 'main', 'heading', 'img', 'paragraph', 'textbox', 'button', 'link']);
    expect(nodes[1]).toMatchObject({ name: 'Man Dan FC fan feed', attrs: { level: '1' }, depth: 2 });
    expect(nodes[2]?.name).toBe('');
    expect(nodes[9]?.name).toBe('Say "hi"');
  });
});

describe('checkAriaTree', () => {
  it('finds unlabeled controls, missing labels, missing alt and skipped headings', () => {
    const ids = checkAriaTree(parseAriaSnapshot(SNAPSHOT)).map((v) => v.id);
    expect(ids).toEqual(['unlabeled-control', 'missing-form-label', 'image-missing-alt', 'heading-level-skip']);
  });
  it('reports a page without an h1 and empty headings', () => {
    const v = checkAriaTree(parseAriaSnapshot('- heading "Intro" [level=2]\n- heading [level=3]'));
    expect(v.map((x) => x.id)).toEqual(['empty-heading', 'missing-h1']);
  });
  it('passes a well-structured tree', () => {
    const ok = '- heading "Home" [level=1]\n- heading "News" [level=2]\n- button "Search"\n- textbox "Email"\n- img "Stadium"\n- heading "Older" [level=2]';
    expect(checkAriaTree(parseAriaSnapshot(ok))).toEqual([]);
  });
});

const capture = (over: Partial<PageCapture> = {}): PageCapture => ({
  finalUrl: 'http://127.0.0.1:5180/',
  title: 'T',
  ariaSnapshot: SNAPSHOT,
  axeViolations: [
    { id: 'button-name', impact: 'critical', tags: ['wcag2a', 'wcag412'], help: 'Buttons must have discernible text', nodes: [{ target: ['header > button'] }] },
    { id: 'color-contrast', impact: 'serious', tags: ['wcag2aa', 'wcag143'], help: 'Contrast', nodes: [{ target: ['.hint'] }, { target: ['p'] }] },
    { id: 'target-size', impact: null, tags: ['wcag22aa', 'wcag258'], help: 'Target size', nodes: [] },
    { id: 'reflow', impact: 'minor', tags: ['wcag21aa', 'wcag1410'], help: 'Reflow', nodes: [] },
  ],
  ...over,
});

describe('buildReport', () => {
  it('merges axe and tree results without double-counting the same flaw', () => {
    const r = buildReport('http://127.0.0.1:5180/', capture());
    expect(r.standard).toBe('WCAG 2.2 AA');
    // unlabeled-control is covered by axe button-name, so it is dropped.
    expect(r.violations.map((v) => `${v.source}:${v.id}`)).toEqual([
      'axe:button-name',
      'axe:color-contrast',
      'axe:target-size',
      'axe:reflow',
      'aria-tree:missing-form-label',
      'aria-tree:image-missing-alt',
      'aria-tree:heading-level-skip',
    ]);
    expect(r.violationCount).toBe(7);
    expect(r.violations[1]).toMatchObject({ wcag: ['1.4.3'], targets: ['.hint', 'p'], impact: 'serious' });
    expect(r.violations[2]).toMatchObject({ wcag: ['2.5.8'], impact: 'moderate' });
    expect(r.violations[3]?.wcag).toEqual(['1.4.10']);
    expect(r.ariaSnapshot).toBeUndefined();
  });
  it('can include the (truncated) snapshot', () => {
    const r = buildReport('u', capture({ ariaSnapshot: 'x'.repeat(5000) }), true);
    expect(r.ariaSnapshot).toHaveLength(4000);
  });
});

describe('origin allow-list', () => {
  const config = { auditAllowedOrigins: ['http://127.0.0.1:5180'] };
  it('accepts allowed origins and rejects others', () => {
    expect(() => { assertAllowedOrigin('http://127.0.0.1:5180/x?y=1', config.auditAllowedOrigins); }).not.toThrow();
    expect(() => { assertAllowedOrigin('http://127.0.0.1:5181/', config.auditAllowedOrigins); }).toThrow(/not allowed/);
    expect(() => { assertAllowedOrigin('http://169.254.169.254/latest', config.auditAllowedOrigins); }).toThrow(/not allowed/);
  });
  it('never starts the browser for a refused origin', async () => {
    const engine = vi.fn(() => Promise.resolve(capture()));
    await expect(auditRoute(config, engine, { url: 'http://evil.test/' })).rejects.toThrow(/not allowed/);
    expect(engine).not.toHaveBeenCalled();
    await auditRoute(config, engine, { url: 'http://127.0.0.1:5180/' });
    expect(engine).toHaveBeenCalledWith('http://127.0.0.1:5180/', config.auditAllowedOrigins);
  });
});

describe('playwrightEngine', () => {
  it('turns a missing browser into a clear, recoverable error', async () => {
    const engine = playwrightEngine('/definitely/not/a/chrome');
    await expect(engine('http://127.0.0.1:5180/', ['http://127.0.0.1:5180'])).rejects.toThrow(/Could not start Chromium.*npx playwright install chromium/);
  });
});
