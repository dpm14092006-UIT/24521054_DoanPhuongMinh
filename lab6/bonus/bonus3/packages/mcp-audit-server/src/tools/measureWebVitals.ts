import type { McpServer } from '@modelcontextprotocol/server';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { chromium } from 'playwright';
import { z } from 'zod';
import { PROJECT_ROOT, toolError } from '../shared';
import { LocalUrl } from './auditWcagRoute';

const libPath = path.join(path.dirname(createRequire(import.meta.url).resolve('web-vitals')), 'web-vitals.iife.js');

export function registerVitalsTool(server: McpServer) {
  server.registerTool(
    'measure_web_vitals',
    {
      description: 'Read-only: mở trang bằng Playwright, bấm thử một phần tử rồi đo LCP và INP (mili giây)',
      inputSchema: z.object({ url: LocalUrl, selector: z.string().default('h1') }),
      outputSchema: z.object({ lcp: z.number().nullable(), inp: z.number().nullable() }),
      annotations: { readOnlyHint: true },
    },
    async ({ url, selector }) => {
      const browser = await chromium.launch().catch((e: Error) => e);
      if (browser instanceof Error) return toolError(browser);
      try {
        const artifacts = path.resolve(process.env.AUDIT_ARTIFACT_DIR ?? path.join(PROJECT_ROOT, 'audit-artifacts'));
        await mkdir(artifacts, { recursive: true });
        const context = await browser.newContext();
        await context.tracing.start({ screenshots: true, snapshots: true });
        const page = await context.newPage();
        const cdp = await context.newCDPSession(page);
        await cdp.send('Tracing.start', {
          categories: 'devtools.timeline,loading,blink.user_timing,latencyInfo',
          transferMode: 'ReturnAsStream',
        });
        // Thư viện và đoạn đo phải nằm chung một script thì mới thấy biến webVitals
        await page.addInitScript(`${await readFile(libPath, 'utf8')}
          window.__vitals = { lcp: null, inp: null };
          webVitals.onLCP((m) => { window.__vitals.lcp = Math.round(m.value); }, { reportAllChanges: true });
          webVitals.onINP((m) => { window.__vitals.inp = Math.round(m.value); }, { reportAllChanges: true, durationThreshold: 16 });
        `);
        await page.goto(url, { waitUntil: 'load', timeout: 15_000 });
        await page.waitForTimeout(500);
        await page.locator(selector).first().click({ timeout: 5_000 });
        await page.waitForTimeout(1500);
        const result = z.object({ lcp: z.number().nullable(), inp: z.number().nullable() }).parse(await page.evaluate('window.__vitals'));
        await page.screenshot({ path: path.join(artifacts, 'vitals-page.png') });
        const traceDone = new Promise<string>(resolve => cdp.once('Tracing.tracingComplete', event => resolve(event.stream!)));
        await cdp.send('Tracing.end');
        const handle = await traceDone;
        const chunks: Buffer[] = [];
        for (;;) {
          const part = await cdp.send('IO.read', { handle });
          chunks.push(Buffer.from(part.data, part.base64Encoded ? 'base64' : 'utf8'));
          if (part.eof) break;
        }
        await cdp.send('IO.close', { handle });
        await writeFile(path.join(artifacts, 'performance-trace.json'), Buffer.concat(chunks));
        await writeFile(path.join(artifacts, 'vitals.json'), JSON.stringify(result, null, 2));
        await context.tracing.stop({ path: path.join(artifacts, 'playwright-trace.zip') });
        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result };
      } catch (err) {
        return toolError(err);
      } finally {
        await browser.close();
      }
    },
  );
}
