import { mkdir, mkdtemp, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fingerprint, maskSecret } from '../../src/lib/mask.js';
import { resolveInside, toPosix, walkFiles } from '../../src/lib/paths.js';
import { fail, ok } from '../../src/lib/toolResult.js';

describe('maskSecret / fingerprint', () => {
  it('keeps only 4 characters and the length', () => {
    const masked = maskSecret('abcdefghijklmnop');
    expect(masked).toBe('abcd****** (16 chars)');
    expect(masked).not.toContain('efgh');
  });
  it('fully masks short values', () => {
    expect(maskSecret('short')).toBe('***** (5 chars)');
  });
  it('gives a stable 12-hex fingerprint that does not contain the value', () => {
    expect(fingerprint('secret-value')).toMatch(/^[0-9a-f]{12}$/);
    expect(fingerprint('secret-value')).toBe(fingerprint('  secret-value  '));
    expect(fingerprint('a')).not.toBe(fingerprint('b'));
  });
});

describe('resolveInside', () => {
  it('accepts paths inside the root', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'hw2-paths-'));
    await expect(resolveInside(root, 'a/b.txt')).resolves.toBe(path.join(root, 'a', 'b.txt'));
    await expect(resolveInside(root, '.')).resolves.toBe(root);
  });
  it('refuses ../ and absolute escapes', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'hw2-paths-'));
    await expect(resolveInside(root, '../outside.txt')).rejects.toThrow(/outside the allowed folder/);
    await expect(resolveInside(root, path.resolve(root, '..', 'x'))).rejects.toThrow(/outside the allowed folder/);
    await expect(resolveInside(root, 'a\0b')).rejects.toThrow(/NUL/);
  });
  it('refuses a directory link that points outside the root', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'hw2-paths-'));
    const outside = await mkdtemp(path.join(tmpdir(), 'hw2-outside-'));
    await writeFile(path.join(outside, 'secret.txt'), 'x');
    // Windows directory junctions work without the symlink privilege.
    await symlink(outside, path.join(root, 'link'), process.platform === 'win32' ? 'junction' : 'dir');
    await expect(resolveInside(root, path.join('link', 'secret.txt'))).rejects.toThrow(/outside the allowed folder/);
  });
});

describe('walkFiles', () => {
  it('skips node_modules and .git and sorts entries', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'hw2-walk-'));
    await mkdir(path.join(root, 'node_modules', 'pkg'), { recursive: true });
    await mkdir(path.join(root, '.git'), { recursive: true });
    await mkdir(path.join(root, 'src'), { recursive: true });
    await writeFile(path.join(root, 'node_modules', 'pkg', 'index.js'), '');
    await writeFile(path.join(root, '.git', 'config.js'), '');
    await writeFile(path.join(root, 'src', 'b.ts'), '');
    await writeFile(path.join(root, 'src', 'a.ts'), '');
    const found: string[] = [];
    for await (const f of walkFiles(root, (n) => n.endsWith('.ts') || n.endsWith('.js'))) found.push(toPosix(path.relative(root, f)));
    expect(found).toEqual(['src/a.ts', 'src/b.ts']);
  });
});

describe('tool result helpers', () => {
  it('ok() returns text and structuredContent', () => {
    const r = ok('summary', { n: 1 });
    expect(r.structuredContent).toEqual({ n: 1 });
    expect(r.content[0]?.text).toContain('summary');
  });
  it('fail() returns a recoverable isError result', () => {
    const r = fail(new Error('nope'));
    expect(r.isError).toBe(true);
    expect(r.content[0]?.text).toBe('nope');
  });
});
