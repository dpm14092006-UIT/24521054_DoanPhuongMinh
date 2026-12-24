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

- [x] `audit_wcag_route` tìm 7 lỗi WCAG trên trang cố tình làm hỏng
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/01-ba-tool-scan-audit.png`

- [x] 3 tool (`readOnlyHint` true/true/false), diff, dừng chờ duyệt, tối đa 15 bước, audit lại còn 0 lỗi (trường hợp từ chối được kiểm trong test)
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/02-duyet-truoc-khi-ghi.png`

- [x] typecheck, lint, build, Vitest, Playwright
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/03-typecheck-lint-test-e2e.png`

- [ ] Chưa chạy agent với Gemini thật