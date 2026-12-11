# Exercise 2.2 – ToolLoopAgent có giới hạn bước + Playwright MCP

- `agent/src/qaAgent.ts`: agent với `stopWhen: isStepCount(20)` và tool ghi file `needsApproval: true`.
- `mcp.json`: cấu hình Playwright MCP + chrome-devtools MCP (dán vào cấu hình MCP của Claude Code/Cursor/VS Code,
  hoặc `claude mcp add playwright npx @playwright/mcp@latest`).

## Đối chiếu slide với thư viện thật (`ai@7.1.4`, kiểm bằng `tsc`)

| Slide | Thực tế | Kết quả |
|---|---|---|
| `isStepCount` | `isStepCount` export được; `stepCountIs` vẫn còn (tên cũ) | Cả hai biên dịch được, dùng `isStepCount` |
| `toolApproval` | KHÔNG hợp lệ: `tsc` báo TS2769 | Dùng `needsApproval: true` |

Mục này được ghi vào `AI_FAILURE_AUDIT.md` ở gốc lab6.

## Prompt cho AI sau khi bật Playwright MCP
> Mở http://localhost:5173, chụp browser_snapshot và liệt kê nút nào thiếu aria-label.
