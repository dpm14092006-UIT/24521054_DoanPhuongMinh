// Job 1 (KHÔNG có secret): audit bản preview của PR, ghi kết quả ra findings.json
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { startHttpServer } from './http';
import { connectHttp } from './httpClient';
import { BrowserFindings } from './report';

const url = process.argv[2] ?? 'http://localhost:4173';
const http = await startHttpServer();
const client = await connectHttp();
try {
  const wcag = await client.callTool({ name: 'audit_wcag_route', arguments: { url } });
  const vitals = await client.callTool({ name: 'measure_web_vitals', arguments: { url, selector: 'button[type=submit]' } });
  for (const r of [wcag, vitals]) if (!r.structuredContent) throw new Error(JSON.stringify(r.content));
  const findings = BrowserFindings.parse({
    wcag: (wcag.structuredContent as { violations: unknown }).violations,
    ...(vitals.structuredContent as object),
  });
  const output = process.env.FINDINGS_FILE ?? 'findings.json';
  await mkdir(path.dirname(path.resolve(output)), { recursive: true });
  await writeFile(output, JSON.stringify(findings, null, 2));
  console.log(findings);
} finally {
  await client.close();
  http.close();
}
