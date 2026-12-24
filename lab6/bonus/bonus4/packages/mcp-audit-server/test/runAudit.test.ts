import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { BrowserFindings } from '../src/report';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('../../..', import.meta.url));
const cli = fileURLToPath(new URL('../src/runAudit.ts', import.meta.url));

async function runCli(url: string, dir: string) {
  return exec(process.execPath, ['--import', 'tsx', cli, url], {
    cwd: root,
    env: { ...process.env, MCP_PORT: '0', FINDINGS_FILE: path.join(dir, 'findings.json'), AUDIT_ARTIFACT_DIR: path.join(dir, 'artifacts') },
    timeout: 30000,
  }).then(() => 0, (error: { code: number }) => error.code);
}

it('the audit CLI fails a real WCAG regression while retaining valid findings for the PR comment', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'bonus3-audit-regression-'));
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><html lang="en"><head><title>Audit regression</title></head><body><main><h1>Preview</h1><form><input><button type="submit">Check</button></form></main></body></html>');
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    expect(await runCli(`http://127.0.0.1:${(server.address() as AddressInfo).port}`, dir)).toBe(1);
    const findings = BrowserFindings.parse(JSON.parse(await readFile(path.join(dir, 'findings.json'), 'utf8')));
    expect(findings.wcag.some(item => item.rule === 'label')).toBe(true);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    await rm(dir, { recursive: true, force: true });
  }
});

it('a failed preview connection fails the CLI without publishing an incomplete findings report', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'bonus3-audit-unavailable-'));
  try {
    expect(await runCli('http://127.0.0.1:1', dir)).toBe(1);
    await expect(readFile(path.join(dir, 'findings.json'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
