import { loadConfig } from '../src/config.js';
import { auditRoute, playwrightEngine } from '../src/tools/auditWcag.js';

// Same audit as the MCP tool, without MCP. Usage: npm run audit:route -- [url]
const config = loadConfig();
const url = process.argv[2] ?? 'http://127.0.0.1:5180/';
try {
  const report = await auditRoute(config, playwrightEngine(config.chromePath), { url });
  for (const v of report.violations) {
    console.log(`${v.impact.padEnd(9)} ${v.id.padEnd(22)} [${v.source}] WCAG ${v.wcag.join(', ') || '-'}: ${v.description}`);
    for (const t of v.targets) console.log(`           -> ${t}`);
  }
  console.log(`\n${report.violationCount} WCAG 2.2 AA violation(s) on ${report.finalUrl}`);
  process.exit(report.violationCount > 0 ? 1 : 0);
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(2);
}
