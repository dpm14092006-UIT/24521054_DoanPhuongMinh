# AGENTS.md
## Stack
- Frontend: React 19, TypeScript strict, Zod
- Backend: Express 5, Mongoose 8, R2/S3 presigner
## Lệnh kiểm tra bắt buộc
1. `npm run typecheck` (tsc --noEmit) — 0 lỗi
2. `npm run test` (Vitest)
3. `npx playwright test`
## Cấm
- KHÔNG dùng gridfs-stream / multer-gridfs-storage
- KHÔNG dùng ReactDOM.render, Firebase v8
- KHÔNG commit secret hay URL herokuapp.com
## Quy tắc PR
- Mỗi PR phải pass: typecheck, vitest, playwright
- Sửa bug thì phải kèm 1 test tái hiện bug đó
- Chạy MCP tool `check_env_leaks` và `audit_wcag_buttons` → phải `clean: true`
