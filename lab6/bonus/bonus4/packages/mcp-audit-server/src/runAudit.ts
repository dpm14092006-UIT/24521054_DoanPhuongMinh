// Job 1 (KHÔNG có secret): audit bản preview của PR, ghi kết quả ra findings.json
import { mkdir, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { startHttpServer } from './http';
import { connectHttp } from './httpClient';
import { BrowserFindings, hasProblem } from './report';

export async function runAudit(url: string, output: string, port = 8787): Promise<0 | 1> {
  const http = await startHttpServer(port);
  let client: Awaited<ReturnType<typeof connectHttp>> | undefined;
  try {
    client = await connectHttp((http.address() as AddressInfo).port);
    const wcag = await client.callTool({ name: 'audit_wcag_route', arguments: { url } });
    const vitals = await client.callTool({ name: 'measure_web_vitals', arguments: { url, selector: 'button[type=submit]' } });
    for (const result of [wcag, vitals]) if (!result.structuredContent) throw new Error(JSON.stringify(result.content));
    const findings = BrowserFindings.parse({
      wcag: (wcag.structuredContent as { violations: unknown }).violations,
      ...(vitals.structuredContent as object),
    });
    await mkdir(path.dirname(path.resolve(output)), { recursive: true });
    await writeFile(output, JSON.stringify(findings, null, 2));
    console.log(findings);
    // Forks and manual runs have no privileged review job: the audit itself must gate regressions.
    return hasProblem({ ...findings, secrets: [] }) ? 1 : 0;
  } finally {
    await client?.close();
    await new Promise<void>(resolve => http.close(() => resolve()));
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await runAudit(
    process.argv[2] ?? 'http://localhost:4173',
    process.env.FINDINGS_FILE ?? 'findings.json',
    Number(process.env.MCP_PORT ?? 8787),
  );
}
