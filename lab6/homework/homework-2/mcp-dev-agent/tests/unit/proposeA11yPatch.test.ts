import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { proposePatch } from '../../src/tools/proposeA11yPatch.js';
import { makeSandbox } from '../helpers/sandbox.js';

describe('propose_a11y_patch core', () => {
  it('applies the fixes, writes the file and returns a unified diff', async () => {
    const { config, file } = await makeSandbox();
    const before = await readFile(file, 'utf8');
    const r = await proposePatch(config, { file: 'index.html' });
    const after = await readFile(file, 'utf8');
    expect(r.applied).toBe(true);
    expect(after).not.toBe(before);
    expect(r.diff).toMatch(/^={0,67}\n?--- a\/index\.html\n\+\+\+ b\/index\.html\n@@ /m);
    expect(r.diff).toContain('+<html lang="en">');
    expect(r.changes.map((c) => c.rule)).toEqual(['html-has-lang', 'document-title', 'image-alt', 'button-name', 'label', 'heading-order', 'color-contrast']);
    expect(r.bytesAfter).toBe(Buffer.byteLength(after));
  });

  it('dry run returns the same diff and leaves the file alone', async () => {
    const { config, file } = await makeSandbox();
    const before = await readFile(file, 'utf8');
    const dry = await proposePatch(config, { file: 'index.html', dryRun: true });
    expect(dry).toMatchObject({ applied: false, dryRun: true });
    expect(await readFile(file, 'utf8')).toBe(before);
    const real = await proposePatch(config, { file: 'index.html' });
    expect(real.diff).toBe(dry.diff);
  });

  it('runs only the requested rules and reports "no change" when the file is already fine', async () => {
    const { config } = await makeSandbox();
    const r = await proposePatch(config, { file: 'index.html', rules: ['html-has-lang'] });
    expect(r.changes).toHaveLength(1);
    const again = await proposePatch(config, { file: 'index.html', rules: ['html-has-lang'] });
    expect(again).toMatchObject({ applied: false, diff: '', changes: [] });
  });

  it('applies model-authored exact edits first, and refuses ambiguous ones', async () => {
    const { config, file } = await makeSandbox();
    const r = await proposePatch(config, { file: 'index.html', rules: ['html-has-lang'], edits: [{ find: 'Latest posts', replace: 'Newest posts' }] });
    expect(r.changes[0]).toMatchObject({ rule: 'custom-edit' });
    expect(await readFile(file, 'utf8')).toContain('Newest posts');
    await expect(proposePatch(config, { file: 'index.html', edits: [{ find: 'card', replace: 'x' }] })).rejects.toThrow(/occurs \d+ times/);
    await expect(proposePatch(config, { file: 'index.html', edits: [{ find: 'not in file', replace: 'x' }] })).rejects.toThrow(/occurs 0 times/);
  });

  it('keeps "$" sequences in replacement text literal', async () => {
    const { config, file } = await makeSandbox();
    await proposePatch(config, { file: 'index.html', rules: ['html-has-lang'], edits: [{ find: 'Posted 2 hours ago', replace: 'Costs $& or $1' }] });
    expect(await readFile(file, 'utf8')).toContain('Costs $& or $1');
  });

  it('only writes inside the patch root and only to markup files', async () => {
    const { config, dir } = await makeSandbox();
    await writeFile(path.join(dir, 'notes.txt'), 'hello');
    await expect(proposePatch(config, { file: '../outside.html' })).rejects.toThrow(/outside the allowed folder/);
    await expect(proposePatch(config, { file: 'notes.txt' })).rejects.toThrow(/Only .html/);
    await expect(proposePatch(config, { file: 'missing.html' })).rejects.toThrow(/does not exist/);
  });

  it('serialises concurrent calls on the same file', async () => {
    const { config, file } = await makeSandbox();
    const results = await Promise.all([
      proposePatch(config, { file: 'index.html', rules: ['html-has-lang'] }),
      proposePatch(config, { file: 'index.html', rules: ['image-alt'] }),
      proposePatch(config, { file: 'index.html', rules: ['label'] }),
    ]);
    expect(results.every((r) => r.applied)).toBe(true);
    const final = await readFile(file, 'utf8');
    expect(final).toContain('lang="en"');
    expect(final).toContain('alt="Stadium night"');
    expect(final).toContain('aria-label="Email"');
  });
});
