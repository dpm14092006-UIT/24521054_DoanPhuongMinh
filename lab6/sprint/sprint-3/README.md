# Sprint 3 – Agent tự kiểm tra code web

- `mcp-audit-server/`: 2 tool `check_env_leaks`, `audit_wcag_buttons` (structuredContent, `isError` khi có lỗi).
- `client/tests/`: Playwright (`feed.spec.ts`, `snapshot.spec.ts` xuất `docs/aria-snapshot.yml`).
- `AGENTS.md`, `.github/workflows/ci.yml`.

## Chạy kiểm tra cục bộ
```powershell
cd client; npm run typecheck; npm test; npx playwright test
cd ../mcp-audit-server; npm run typecheck; npm run inspect
```

## Kết quả đã chạy
- Cài lỗi cố ý `client/src/Planted.tsx`: cả 2 tool trả `isError: true` và chỉ đúng `Planted.tsx:1` (secret), `Planted.tsx:2` (div onClick). Xoá file → cả 2 `clean: true`.
- Không còn `console.log` trong `mcp-audit-server/src`.
- Typecheck 0 lỗi, Vitest 2 xanh, Playwright 3 xanh.
- `browser_snapshot` của Playwright MCP cần chạy trong công cụ AI (Claude Code: `claude mcp add playwright npx @playwright/mcp@latest`); bản thay thế cục bộ nằm ở `docs/aria-snapshot.yml`.
