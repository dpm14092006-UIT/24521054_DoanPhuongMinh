import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig, PACKAGE_ROOT } from '../../src/config.js';

describe('loadConfig', () => {
  it('uses safe defaults relative to the package root', () => {
    const c = loadConfig({}, PACKAGE_ROOT);
    expect(c.scanRoot).toBe(path.resolve(PACKAGE_ROOT, '../../homework-1'));
    expect(c.patchRoot).toBe(path.resolve(PACKAGE_ROOT, '.sandbox/broken-page'));
    expect(c.auditAllowedOrigins).toEqual(['http://127.0.0.1:5180', 'http://localhost:5173']);
    expect(c.httpPort).toBe(3333);
    expect(c.chromePath).toBeUndefined();
    expect(c.allowlist).toEqual([]);
  });
  it('treats empty strings as unset', () => {
    const c = loadConfig({ SCAN_ROOT: '', CHROME_PATH: '  ', AUDIT_ALLOWED_ORIGINS: '' }, PACKAGE_ROOT);
    expect(c.scanRoot).toBe(path.resolve(PACKAGE_ROOT, '../../homework-1'));
    expect(c.chromePath).toBeUndefined();
  });
  it('normalises origins and drops paths and duplicates', () => {
    const c = loadConfig({ AUDIT_ALLOWED_ORIGINS: 'http://127.0.0.1:5180/app, http://127.0.0.1:5180 ,https://example.test' }, PACKAGE_ROOT);
    expect(c.auditAllowedOrigins).toEqual(['http://127.0.0.1:5180', 'https://example.test']);
  });
  it('fails fast on a bad origin or port', () => {
    expect(() => loadConfig({ AUDIT_ALLOWED_ORIGINS: 'not a url' }, PACKAGE_ROOT)).toThrow(/Invalid environment/);
    expect(() => loadConfig({ AUDIT_ALLOWED_ORIGINS: 'ftp://x.test' }, PACKAGE_ROOT)).toThrow(/Invalid environment/);
    expect(() => loadConfig({ MCP_HTTP_PORT: '70000' }, PACKAGE_ROOT)).toThrow(/Invalid environment/);
  });
  it('validates the allow-list file', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'hw2-cfg-'));
    await writeFile(path.join(dir, 'ok.json'), JSON.stringify([{ fingerprint: 'abcdef012345', reason: 'Firebase web key is public' }]));
    await writeFile(path.join(dir, 'bad.json'), JSON.stringify([{ fingerprint: 'nope', reason: '' }]));
    expect(loadConfig({ SECRET_ALLOWLIST: 'ok.json' }, dir).allowlist).toHaveLength(1);
    expect(() => loadConfig({ SECRET_ALLOWLIST: 'bad.json' }, dir)).toThrow(/fingerprint/);
  });
});
