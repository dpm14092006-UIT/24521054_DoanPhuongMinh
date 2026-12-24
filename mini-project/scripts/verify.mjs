// Chạy mọi cổng chất lượng (slide 45). Viết bằng Node để chạy được cả trên Windows lẫn Linux.
// Bỏ qua Playwright: SKIP_E2E=1
import { spawnSync } from 'node:child_process';

const gates = [
  ['TypeScript strict (mọi workspace + e2e)', 'npm run typecheck'],
  ['ESLint: không any, jsx-a11y strict, cấm gridfs-stream', 'npm run lint'],
  ['Vitest: contracts + api + web + mcp-audit', 'npm test'],
  ['Tương phản màu WCAG 2.2 AA', 'npm run contrast'],
  ['Không có secret, Heroku, gridfs-stream', 'npm run scan -w packages/mcp-audit'],
  ['npm audit (mức high trở lên)', 'npm audit --audit-level=high'],
  ...(process.env.SKIP_E2E === '1' ? [] : [['Playwright: a11y axe + luồng chính', 'npx playwright test']]),
];

let failed = 0;
for (const [i, [name, command]] of gates.entries()) {
  const r = spawnSync(command, { shell: true, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const ok = r.status === 0;
  console.log(`[${i + 1}] ${name} → ${ok ? '[ĐẠT]' : '[CHƯA ĐẠT]'}`);
  if (!ok) {
    failed++;
    console.log(`${r.stdout}${r.stderr}`.split('\n').slice(-25).join('\n'));
  }
}
console.log(`\nKết quả: ${gates.length - failed} cổng đạt, ${failed} cổng chưa đạt`);
process.exit(failed ? 1 : 0);
