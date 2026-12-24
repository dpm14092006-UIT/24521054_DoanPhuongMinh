import { execFile } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { PACKAGE_ROOT } from '../../src/config.js';
import { FAKE } from '../helpers/fakeSecrets.js';

const run = promisify(execFile);
const tsx = (script: string, args: string[], env: NodeJS.ProcessEnv) =>
  run(process.execPath, ['--import', 'tsx', path.join(PACKAGE_ROOT, script), ...args], { cwd: PACKAGE_ROOT, env: { ...process.env, ...env }, timeout: 30_000 }).then(
    (r) => ({ code: 0, ...r }),
    (e: unknown) => {
      const err = e as { code: number; stdout: string; stderr: string };
      return { code: err.code, stdout: err.stdout, stderr: err.stderr };
    },
  );

describe('command-line entry points', () => {
  it('agent runner refuses to start without a Gemini key', async () => {
    const r = await tsx('src/agent/run.ts', [], { GOOGLE_GENERATIVE_AI_API_KEY: '' });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain('GOOGLE_GENERATIVE_AI_API_KEY is not set');
  });

  it('scan script exits 1 on a critical finding and 0 on a clean folder', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'hw2-cli-'));
    await writeFile(path.join(dir, 'clean.ts'), 'export const x = 1;');
    const clean = await tsx('scripts/scan.ts', [], { SCAN_ROOT: dir });
    expect(clean.code).toBe(0);
    expect(clean.stdout).toContain('0 critical');
    await writeFile(path.join(dir, 'leak.ts'), `export const k = "${FAKE.aws}";`);
    const leak = await tsx('scripts/scan.ts', [], { SCAN_ROOT: dir });
    expect(leak.code).toBe(1);
    expect(leak.stdout).toContain('aws-access-key');
    expect(leak.stdout).not.toContain(FAKE.aws);
  });

  it('audit script refuses an origin that is not allow-listed', async () => {
    const r = await tsx('scripts/audit-route.ts', ['http://example.com/'], {});
    expect(r.code).toBe(2);
    expect(r.stderr).toContain('not allowed');
  });
});
