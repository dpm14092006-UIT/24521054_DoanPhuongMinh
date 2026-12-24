import AxeBuilder from '@axe-core/playwright';
import type { McpServer } from '@modelcontextprotocol/server';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { z } from 'zod';
import { PROJECT_ROOT, toolError } from '../shared';

const Violation = z.object({ rule: z.string(), detail: z.string() });
type Violation = z.infer<typeof Violation>;

// Đọc cây accessibility dạng chữ: dòng '- button "Đăng bài"' có tên, dòng '- button' thì không.
export function parseAriaSnapshot(snapshot: string): Violation[] {
  const out: Violation[] = [];
  let lastLevel = 0;
  for (const raw of snapshot.split('\n')) {
    const line = raw.trim();
    const nameless = line.match(/^- (button|link|textbox|combobox|checkbox|img)(?! ")/);
    if (nameless) out.push({ rule: 'missing-name', detail: `Phần tử ${nameless[1]} không có tên đọc được` });
    const level = Number(line.match(/^- heading .*\[level=(\d)\]/)?.[1] ?? 0);
    if (level) {
      if (level > lastLevel + 1) out.push({ rule: 'heading-order', detail: `Nhảy từ h${lastLevel} xuống h${level}` });
      lastLevel = level;
    }
  }
  return out;
}

export const LocalUrl = z.url().refine((u) => ['localhost', '127.0.0.1'].includes(new URL(u).hostname), 'Chỉ audit trang chạy trên máy bạn (localhost)');

export function registerWcagTool(server: McpServer) {
  server.registerTool(
    'audit_wcag_route',
    {
      description: 'Read-only: mở trang bằng Playwright, đọc cây accessibility và báo vi phạm WCAG 2.2 AA',
      inputSchema: z.object({ url: LocalUrl }),
      outputSchema: z.object({ violationCount: z.number(), violations: z.array(Violation) }),
      annotations: { readOnlyHint: true },
    },
    async ({ url }) => {
      console.error(`[audit_wcag_route] ${url}`);
      const browser = await chromium.launch().catch((e: Error) => e);
      if (browser instanceof Error) return toolError(browser);
      try {
        const page = await (await browser.newContext()).newPage();
        await page.goto(url, { waitUntil: 'load', timeout: 15_000 });
        const snapshot = await page.locator('body').ariaSnapshot();
        const violations = parseAriaSnapshot(snapshot);
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
        for (const v of axe.violations) {
          for (const node of v.nodes) violations.push({ rule: v.id, detail: `${v.help}: ${node.html.slice(0, 160)}` });
        }
        const result = { violationCount: violations.length, violations };
        const artifacts = path.resolve(process.env.AUDIT_ARTIFACT_DIR ?? path.join(PROJECT_ROOT, 'audit-artifacts'));
        await mkdir(artifacts, { recursive: true });
        await writeFile(path.join(artifacts, 'accessibility.yml'), snapshot);
        await writeFile(path.join(artifacts, 'wcag.json'), JSON.stringify(result, null, 2));
        await page.screenshot({ path: path.join(artifacts, 'wcag-page.png') });
        return {
          isError: violations.length > 0,
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: result,
        };
      } catch (err) {
        return toolError(err);
      } finally {
        await browser.close();
      }
    },
  );
}
