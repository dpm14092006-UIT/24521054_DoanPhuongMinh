# Exercise 2.2 – ToolLoopAgent có giới hạn bước + Playwright MCP

- `agent/src/qaAgent.ts`: agent với `stopWhen: isStepCount(20)` và `toolApproval: { applyPatch: 'user-approval' }` cho tool ghi file.
- `mcp.json`: cấu hình Playwright MCP + chrome-devtools MCP (dán vào cấu hình MCP của Claude Code/Cursor/VS Code,
  hoặc `claude mcp add playwright npx @playwright/mcp@latest`).

## Đối chiếu slide với thư viện thật (`ai@7.1.15`, kiểm bằng `tsc`)

| Slide | Thực tế | Kết quả |
|---|---|---|
| `isStepCount` | `isStepCount` export được; `stepCountIs` vẫn còn (tên cũ) | Cả hai biên dịch được, dùng `isStepCount` |
| `toolApproval` | Có trong `ai@7.1.15` (bản 7.1.4 cài trước đó báo TS2769) | Dùng `toolApproval` như slide |

Kết quả này được ghi vào `AI_FAILURE_AUDIT.md` ở gốc lab6.

## Prompt cho AI sau khi bật Playwright MCP
> Mở http://localhost:5173, chụp browser_snapshot và liệt kê nút nào thiếu aria-label.
