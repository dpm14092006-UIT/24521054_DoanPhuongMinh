// Job 2 (có secret, chỉ chạy code của nhánh gốc): hỏi Gemini rồi đăng bảng lên PR
import { GoogleGenAI } from '@google/genai';
import { readFile, writeFile } from 'node:fs/promises';
import { askGemini } from './gemini';
import { startHttpServer } from './http';
import { connectHttp } from './httpClient';
import { BrowserFindings, MARKER, type Report, SecretFindings, hasProblem, toMarkdown } from './report';

const browser = BrowserFindings.parse(JSON.parse(await readFile(process.env.FINDINGS_FILE ?? 'findings.json', 'utf8')));
const http = await startHttpServer();
const client = await connectHttp();
let report: Report;
let summary = '';
let geminiFailed = false;
try {
  // Tự quét lại secret ở job này, không tin kết quả do code của PR tạo ra.
  const scan = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: '.' } });
  report = { ...browser, secrets: SecretFindings.parse(scan.structuredContent).findings };
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    summary = await askGemini(new GoogleGenAI({ apiKey, apiVersion: 'v1beta' }), client, `Kết quả kiểm tra PR:\n${JSON.stringify(report)}`)
      .catch((e: Error) => {
        geminiFailed = true;
        return `Không gọi được Gemini (${e.name}). Cần kiểm tra lại trước khi merge.`;
      });
  } else {
    summary = 'Chưa cấu hình GEMINI_API_KEY: chỉ có kết quả kiểm tra tự động, chưa có nhận xét từ Gemini.';
    geminiFailed = process.env.GEMINI_REQUIRED === '1';
  }
} finally {
  await client.close();
  http.close();
}

const body = toMarkdown(report, summary);
await writeFile(process.env.REVIEW_FILE ?? 'review.md', body);
const { GITHUB_TOKEN, GITHUB_REPOSITORY, PR_NUMBER } = process.env;
if (GITHUB_TOKEN && GITHUB_REPOSITORY && PR_NUMBER) {
  const github = async (path: string, method = 'GET', payload?: unknown) => {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}${path}`, {
      method, body: payload ? JSON.stringify(payload) : undefined,
      headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    });
    if (!res.ok) throw new Error(`GitHub trả về ${res.status}`);
    return res.json();
  };
  const comments = (await github(`/issues/${PR_NUMBER}/comments?per_page=100`)) as { id: number; body: string; user: { type: string } }[];
  const old = comments.find((c) => c.user.type === 'Bot' && c.body.startsWith(MARKER));
  await (old ? github(`/issues/comments/${old.id}`, 'PATCH', { body }) : github(`/issues/${PR_NUMBER}/comments`, 'POST', { body }));
} else {
  console.log(body);
}
if (hasProblem(report) || geminiFailed) process.exitCode = 1;
