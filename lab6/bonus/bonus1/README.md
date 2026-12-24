# UIT S3T Lab 6 – Agentic Web Dev

Live URL: _điền sau khi deploy_

## Kiến trúc
```
Trình duyệt (React 19) --1. xin chữ ký + Bearer token--> Express 5 --verify--> Firebase
        |  <------------- chữ ký Cloudinary ------------------|
        |--2. gửi ảnh thẳng--> Cloudinary
        |--3. gửi caption + URL ảnh--> Express 5 --lưu--> MongoDB
        |  <-- 4. Pusher báo đúng 1 bài mới --------------|
```
- `apps/web`: feed, form upload, tracker Man Dan FC, Sentry
- `apps/api`: ký upload, bài đăng, kiểm tra token
- `packages/mcp-audit-server`: MCP server 3 công cụ và QA agent
- `tests/e2e`: Playwright

## Chạy
```
npm install
npx playwright install chromium
npm run dev
```
Cần điền `.env` theo `.env.example` trong `apps/api` và `apps/web`.

## Kiểm tra
`npm run typecheck && npm run lint && npm run test && npm run e2e`

Dữ liệu Man Dan FC trong `apps/web/public/mandan.json` là dữ liệu minh họa.
