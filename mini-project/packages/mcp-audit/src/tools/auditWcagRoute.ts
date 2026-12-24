import AxeBuilder from '@axe-core/playwright';
import type { McpServer } from '@modelcontextprotocol/server';
import { chromium } from 'playwright';
import { z } from 'zod';
import { toolError, toolOk } from '../shared';

/** Chỉ cho phép quét trang chạy trên máy (chống SSRF). */
export const LocalUrl = z
  .url()
  .refine((u) => ['localhost', '127.0.0.1'].includes(new URL(u).hostname), 'Chỉ được quét localhost hoặc 127.0.0.1');

const Violation = z.object({ id: z.string(), impact: z.string().nullable(), nodes: z.number().int(), help: z.string() });
const Output = z.object({ url: z.string(), violations: z.array(Violation) });

export function registerWcagTool(server: McpServer) {
  server.registerTool(
    'audit_wcag_route',
    {
      description: 'Read-only: mở một route bằng Playwright và chạy axe với thẻ WCAG 2.2 A/AA',
      inputSchema: z.object({ url: LocalUrl }),
      outputSchema: Output,
      annotations: { readOnlyHint: true },
    },
    async ({ url }) => {
      const browser = await chromium.launch().catch((e: Error) => e);
      if (browser instanceof Error) return toolError(browser);
      try {
        // AxeBuilder yêu cầu trang tạo từ context, browser.newPage() sẽ bị từ chối.
        const context = await browser.newContext();
        const page = await context.newPage();
        await page.goto(url, { waitUntil: 'networkidle', timeout: 15_000 });
        const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
        return toolOk(
          Output.parse({
            url,
            violations: res.violations.map((v) => ({ id: v.id, impact: v.impact ?? null, nodes: v.nodes.length, help: v.help })),
          }),
        );
      } catch (err) {
        return toolError(err);
      } finally {
        await browser.close();
      }
    },
  );
}
