import { z } from 'zod';

export const BrowserFindings = z.object({
  wcag: z.array(z.object({ rule: z.string().max(100), detail: z.string().max(500) })).max(100),
  lcp: z.number().nonnegative().nullable(),
  inp: z.number().nonnegative().nullable(),
});
export const SecretFindings = z.object({
  findings: z.array(z.object({ file: z.string(), line: z.number(), kind: z.string(), preview: z.string() })),
});
export type Report = z.infer<typeof BrowserFindings> & { secrets: z.infer<typeof SecretFindings>['findings'] };

export const MARKER = '<!-- lab6-mcp-reviewer -->';

// Vô hiệu hóa HTML, @tag, link và ký tự làm vỡ bảng.
export const clean = (s: string) =>
  s.replace(/[<>]/g, '').replace(/@/g, '(at)').replace(/https?:\/\//gi, '').replace(/\]\(/g, '] (').replace(/[|`]/g, "'");
const cell = (s: string) => clean(s).replace(/\s+/g, ' ').slice(0, 200);

const vital = (v: number | null, limit: number) => (v === null ? '⚠️ không đo được' : v <= limit ? '✅' : '❌');

export const hasProblem = (r: Report) =>
  r.secrets.length > 0 || r.wcag.length > 0 || r.lcp === null || r.lcp > 2500 || r.inp === null || r.inp > 200;

export function toMarkdown(r: Report, aiSummary: string): string {
  const rows = [
    `| Secret bị lộ | ${r.secrets.length} | 0 | ${r.secrets.length ? '❌' : '✅'} |`,
    `| Vi phạm WCAG 2.2 AA | ${r.wcag.length} | 0 | ${r.wcag.length ? '❌' : '✅'} |`,
    `| LCP | ${r.lcp ?? '-'} ms | ≤ 2500 | ${vital(r.lcp, 2500)} |`,
    `| INP | ${r.inp ?? '-'} ms | ≤ 200 | ${vital(r.inp, 200)} |`,
  ];
  const details = [
    ...r.secrets.map((s) => `- **${cell(s.kind)}** tại ${cell(s.file)}:${s.line}`),
    ...r.wcag.map((w) => `- **${cell(w.rule)}**: ${cell(w.detail)}`),
  ];
  return [
    MARKER, '## MCP PR Reviewer', '', '| Hạng mục | Kết quả | Ngưỡng | Đạt |', '|---|---|---|---|', ...rows, '',
    ...(details.length ? ['### Chi tiết', ...details, ''] : []),
    ...(aiSummary ? ['### Nhận xét của Gemini', clean(aiSummary), ''] : []),
    '> Bot chỉ đọc và nhận xét. **Bắt buộc có người duyệt trước khi merge.**',
  ].join('\n');
}
