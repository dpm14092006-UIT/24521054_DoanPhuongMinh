import { expect, test } from '@playwright/test';
import { readFile, stat } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { startHttpServer } from '../../packages/mcp-audit-server/src/http';
import { connectHttp } from '../../packages/mcp-audit-server/src/httpClient';
import { BrowserFindings } from '../../packages/mcp-audit-server/src/report';

test('MCP HTTP audits the real preview and saves a11y, Chrome and Playwright traces', async ({ baseURL }, testInfo) => {
  const previous = process.env.AUDIT_ARTIFACT_DIR;
  const artifacts = testInfo.outputPath('mcp-audit');
  process.env.AUDIT_ARTIFACT_DIR = artifacts;
  const server = await startHttpServer(0);
  const client = await connectHttp((server.address() as AddressInfo).port);
  try {
    const wcag = await client.callTool({ name: 'audit_wcag_route', arguments: { url: baseURL! } });
    const vitals = await client.callTool({ name: 'measure_web_vitals', arguments: { url: baseURL!, selector: 'button[type=submit]' } });
    expect(wcag.isError).not.toBe(true);
    expect(vitals.isError).not.toBe(true);
    const findings = BrowserFindings.parse({ wcag: wcag.structuredContent?.violations, ...vitals.structuredContent });
    expect(findings.wcag).toEqual([]);
    expect(findings.lcp).toEqual(expect.any(Number));
    expect(findings.inp).toEqual(expect.any(Number));
    expect(await readFile(path.join(artifacts, 'accessibility.yml'), 'utf8')).toContain('heading');
    const trace = JSON.parse(await readFile(path.join(artifacts, 'performance-trace.json'), 'utf8')) as { traceEvents: unknown[] };
    expect(trace.traceEvents.length).toBeGreaterThan(0);
    expect((await stat(path.join(artifacts, 'playwright-trace.zip'))).size).toBeGreaterThan(100);
  } finally {
    await client.close();
    await new Promise<void>(resolve => server.close(() => resolve()));
    if (previous === undefined) delete process.env.AUDIT_ARTIFACT_DIR;
    else process.env.AUDIT_ARTIFACT_DIR = previous;
  }
});
