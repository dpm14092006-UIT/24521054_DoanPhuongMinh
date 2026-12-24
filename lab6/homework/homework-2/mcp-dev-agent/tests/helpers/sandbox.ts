import { cp, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadConfig, PACKAGE_ROOT, type DevAgentConfig } from '../../src/config.js';

// A private copy of the broken-page fixture per test, so tests can patch files without touching the repo.
export async function makeSandbox(): Promise<{ dir: string; file: string; config: DevAgentConfig }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'hw2-sandbox-'));
  await cp(path.join(PACKAGE_ROOT, 'fixtures', 'broken-page'), dir, { recursive: true });
  const config = { ...loadConfig({}, PACKAGE_ROOT), patchRoot: dir, scanRoot: dir };
  return { dir, file: path.join(dir, 'index.html'), config };
}
