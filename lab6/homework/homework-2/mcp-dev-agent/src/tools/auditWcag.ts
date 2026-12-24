import AxeBuilder from '@axe-core/playwright';
import type { McpServer } from '@modelcontextprotocol/server';
import { chromium } from 'playwright';
import { z } from 'zod';
import type { DevAgentConfig } from '../config.js';
import { log } from '../lib/log.js';
import { fail, ok } from '../lib/toolResult.js';
import { checkAriaTree, parseAriaSnapshot } from './ariaSnapshot.js';

export const TOOL_AUDIT = 'audit_wcag_route';

// axe-core tags for WCAG 2.0/2.1/2.2 levels A and AA.
export const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

export interface AxeViolationLike {
  id: string;
  impact?: string | null | undefined;
  tags: string[];
  help: string;
  nodes: { target: unknown[] }[];
}

export interface PageCapture {
  finalUrl: string;
  title: string;
  ariaSnapshot: string;
  axeViolations: AxeViolationLike[];
}

// Browser access is behind an interface so tests can swap in a fake page without launching Chromium.
export type AuditEngine = (url: string, allowedOrigins: string[]) => Promise<PageCapture>;

export const ViolationSchema = z.object({
  id: z.string(),
  source: z.enum(['axe', 'aria-tree']),
  impact: z.enum(['critical', 'serious', 'moderate', 'minor']),
  wcag: z.array(z.string()),
  description: z.string(),
  targets: z.array(z.string()),
});
export type Violation = z.infer<typeof ViolationSchema>;

export const AuditInput = z.object({
  url: z.url({ protocol: /^https?$/ }).describe('Page to audit. Its origin must be in AUDIT_ALLOWED_ORIGINS.'),
  includeSnapshot: z.boolean().optional().describe('Also return the ARIA snapshot text (truncated to 4000 chars).'),
});

export const AuditOutput = z.object({
  url: z.string(),
  finalUrl: z.string(),
  title: z.string(),
  standard: z.literal('WCAG 2.2 AA'),
  violationCount: z.number().int(),
  violations: z.array(ViolationSchema),
  ariaSnapshot: z.string().optional(),
});
export type AuditResult = z.infer<typeof AuditOutput>;

// Rules already reported by axe; the matching tree check is dropped so one flaw is not counted twice.
const AXE_EQUIVALENT: Record<string, string[]> = {
  'unlabeled-control': ['button-name', 'link-name'],
  'missing-form-label': ['label', 'select-name', 'aria-input-field-name', 'aria-toggle-field-name'],
  'image-missing-alt': ['image-alt', 'role-img-alt', 'input-image-alt'],
};

const IMPACTS = ['critical', 'serious', 'moderate', 'minor'] as const;
const toImpact = (v: string | null | undefined): Violation['impact'] =>
  (IMPACTS as readonly string[]).includes(v ?? '') ? (v as Violation['impact']) : 'moderate';

// "wcag143" -> "1.4.3"
const wcagFromTags = (tags: string[]) =>
  tags.filter((t) => /^wcag\d{3,4}$/.test(t)).map((t) => t.slice(4).split('').join('.').replace(/^(\d)\.(\d)\.(\d)\.(\d)$/, '$1.$2.$3$4'));

export function assertAllowedOrigin(url: string, allowedOrigins: string[]): void {
  const origin = new URL(url).origin;
  if (!allowedOrigins.includes(origin)) {
    throw new Error(`Origin ${origin} is not allowed. Allowed origins: ${allowedOrigins.join(', ')} (AUDIT_ALLOWED_ORIGINS)`);
  }
}

export function buildReport(url: string, capture: PageCapture, includeSnapshot = false): AuditResult {
  const axe: Violation[] = capture.axeViolations.map((v) => ({
    id: v.id,
    source: 'axe',
    impact: toImpact(v.impact),
    wcag: wcagFromTags(v.tags),
    description: v.help,
    targets: v.nodes.map((n) => n.target.map(String).join(' ')),
  }));
  const axeIds = new Set(axe.map((v) => v.id));
  const tree: Violation[] = checkAriaTree(parseAriaSnapshot(capture.ariaSnapshot))
    .filter((v) => !(AXE_EQUIVALENT[v.id] ?? []).some((id) => axeIds.has(id)))
    .map((v) => ({ ...v, source: 'aria-tree' }));
  const violations = [...axe, ...tree];
  const report: AuditResult = {
    url,
    finalUrl: capture.finalUrl,
    title: capture.title,
    standard: 'WCAG 2.2 AA',
    violationCount: violations.length,
    violations,
  };
  if (includeSnapshot) report.ariaSnapshot = capture.ariaSnapshot.slice(0, 4000);
  return report;
}

// Real engine: headless Chromium, read-only (it never clicks or types). Requests to other origins are blocked,
// so a page cannot use the audit browser to reach internal hosts.
export function playwrightEngine(chromePath?: string): AuditEngine {
  return async (url, allowedOrigins) => {
    let browser;
    try {
      browser = await chromium.launch(chromePath ? { headless: true, executablePath: chromePath } : { headless: true });
    } catch (err) {
      const reason = err instanceof Error ? err.message.split('\n')[0] : String(err);
      throw new Error(`Could not start Chromium (${reason}). Run "npx playwright install chromium" or set CHROME_PATH.`, { cause: err });
    }
    try {
      const context = await browser.newContext({ serviceWorkers: 'block' });
      await context.route('**/*', async (route) => {
        const target = route.request().url();
        const allowed = target.startsWith('data:') || target.startsWith('blob:') || allowedOrigins.includes(new URL(target).origin);
        await (allowed ? route.continue() : route.abort('blockedbyclient'));
      });
      const page = await context.newPage();
      const response = await page.goto(url, { waitUntil: 'load', timeout: 20_000 });
      if (response && !response.ok()) throw new Error(`GET ${url} returned HTTP ${response.status()}`);
      assertAllowedOrigin(page.url(), allowedOrigins); // a redirect must not leave the allow-list
      const ariaSnapshot = await page.locator('body').ariaSnapshot();
      const axe = await new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS).analyze();
      return { finalUrl: page.url(), title: await page.title(), ariaSnapshot, axeViolations: axe.violations };
    } finally {
      await browser.close();
    }
  };
}

export async function auditRoute(
  config: Pick<DevAgentConfig, 'auditAllowedOrigins'>,
  engine: AuditEngine,
  input: z.infer<typeof AuditInput>,
): Promise<AuditResult> {
  assertAllowedOrigin(input.url, config.auditAllowedOrigins);
  const capture = await engine(input.url, config.auditAllowedOrigins);
  return buildReport(input.url, capture, input.includeSnapshot ?? false);
}

// MCP registration (Tool 2). readOnlyHint: it only reads the page, so autonomous calls are allowed.
export function registerAuditWcagRoute(server: McpServer, config: DevAgentConfig, engine: AuditEngine = playwrightEngine(config.chromePath)): void {
  server.registerTool(
    TOOL_AUDIT,
    {
      title: 'Audit a route for WCAG 2.2 AA',
      description:
        'Opens the URL in headless Chromium, inspects the Playwright accessibility tree (ARIA snapshot) for unlabeled buttons, ' +
        'missing labels and broken headings, and runs axe-core with WCAG 2.2 A/AA rules. Only allow-listed origins.',
      inputSchema: AuditInput,
      outputSchema: AuditOutput,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async (input) => {
      log(`${TOOL_AUDIT}: ${input.url}`);
      try {
        const report = await auditRoute(config, engine, input);
        return ok(`${report.violationCount} WCAG 2.2 AA violation(s) on ${report.finalUrl}.`, report);
      } catch (err) {
        return fail(err);
      }
    },
  );
}
