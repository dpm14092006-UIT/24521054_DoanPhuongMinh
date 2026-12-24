# Lab 06 — Homework 2

Custom Web-Dev MCP Server & Self-Healing QA Agent (slides 20 and 31).

The project is in [`mcp-dev-agent/`](mcp-dev-agent/README.md). Start with its README; `DONE.md` lists the checks
that were run and their results.

```bash
cd mcp-dev-agent
npm ci
npm run verify          # typecheck + lint + 82 tests + build
```

## Checklist và hình (slide 20, 31)
MCP server và Chromium chạy thật. Model là kịch bản cố định (chưa có khóa Gemini), câu trả lời duyệt do script đưa vào.

- [x] 3 tool, `readOnlyHint` true/true/false, `structuredContent`
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/01-ba-tool-scan-audit.png`

- [x] Unified diff, dừng chờ duyệt, từ chối thì file giữ nguyên, tối đa 15 bước, audit lại còn 0 lỗi
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/02-duyet-truoc-khi-ghi.png`

- [x] typecheck, lint, build, Vitest, Playwright; log ra stderr, kiểm tra Origin
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/03-typecheck-lint-test-e2e.png`

- [ ] Chưa chạy agent với Gemini thật