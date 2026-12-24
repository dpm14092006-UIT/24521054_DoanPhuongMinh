# Lab 6 – Bonus 1: Optimistic UI, chống trùng, hàng đợi offline

Đang mất mạng vẫn bấm Đăng được: bài hiện nhãn **Pending Sync**, nằm trong IndexedDB, có mạng lại thì tự gửi và không bị trùng.

## Checklist
- [x] Phân biệt mất mạng (`NetworkError`, gồm cả HTTP 502–504) với bị từ chối: `apps/web/src/lib/api.ts`
- [x] Thẻ tạm bằng `useOptimistic`: `App.tsx`, `types/post.ts`
- [x] Kho bài chưa gửi trong IndexedDB: `lib/offlineQueue.ts`
- [x] Tự gửi lại khi có sự kiện `online` hoặc khi mở trang, nút Gửi lại / Bỏ bài: `hooks/useOfflineQueue.ts`
- [x] Gửi lại không trùng nhờ `clientRequestId` (server đã có từ trước)
- [x] MongoDB (local) có đúng 1 bản ghi cho bài gửi lại
- [ ] Lặp lại ảnh 4 trên MongoDB Atlas nếu giảng viên yêu cầu đúng Atlas

## Ảnh
Chụp trên app thật: đăng nhập Google, Cloudinary thật, MongoDB 8 chạy trong Docker trên máy (không phải Atlas). Mất mạng được giả lập bằng chế độ Offline của Chrome.

**1. Mất mạng: bài có nhãn Pending Sync**

![Pending Sync](screenshots/01-pending-sync.png)

**2. Bài nằm trong IndexedDB** (DevTools → Application → IndexedDB → lab6-offline → drafts)

![IndexedDB](screenshots/02-indexeddb.png)

**3. Có mạng lại, bài tự gửi: nhãn mất** (chụp sau khi mở lại trang, dữ liệu đọc từ server)

![Đã gửi lại](screenshots/03-da-gui-lai.png)

**4. MongoDB: đúng 1 bản ghi, `clientRequestId` trùng với ảnh 2**

![MongoDB](screenshots/04-mongodb.png)

## Kiểm tra
```
npm install
npm run typecheck && npm run lint && npm run test && npx playwright test
```
Cổng 4173/4174 đang bận thì đặt `E2E_PORT`, `E2E_AUTH_PORT`. Đặt `SHOTS=1` để chụp ảnh từ môi trường giả lập (`screenshots/mock-*.png`).

Test offline dùng `apps/web/vite.e2e.config.ts` để thay Firebase bằng người dùng giả; bản build thật không chứa nó.

## Giới hạn
- Server báo 502–504 trong khi máy vẫn có mạng thì không có sự kiện `online`; bài chờ tới khi bấm **Gửi lại** hoặc mở lại trang.
- Chưa có service worker: đang mất mạng mà tải lại trang thì trang không mở được. Bài trong hàng đợi vẫn còn và được gửi ở lần mở sau.

## Dự án nền (homework)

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

## Kiểm chứng bổ sung ngày 24/12/2026

- Typecheck, lint, 43 unit test và 10 Playwright đều qua.
- `npm run test:integration`: chạy Express + MongoDB 8 thật; 4 request đồng thời trả 201/200/200/200, gửi lại trả cùng ID và database còn đúng 1 document. Firebase identity được giả lập, URL Cloudinary là dữ liệu test; không thực hiện upload cloud.
- Ảnh `screenshots/04-mongo8-idempotency-local.png` là ảnh chụp nguyên văn kết quả test trong trình duyệt. Đây là bằng chứng MongoDB local, **không phải MongoDB Atlas**.
- Ảnh 01/03 đã chụp lại từ giao diện, ảnh 02 là DevTools IndexedDB có sẵn. Tất cả ảnh ở máy và bị gitignore theo yêu cầu người dùng; các link ảnh chỉ mở được trong bản local, không hiển thị trên GitHub.
- MongoDB local dùng service `mongo` ở `../bonus2/compose.yaml`; chạy `docker compose up -d --wait` từ bonus2 và initiate replica set theo README Bonus 2 trước khi chạy test tích hợp.
