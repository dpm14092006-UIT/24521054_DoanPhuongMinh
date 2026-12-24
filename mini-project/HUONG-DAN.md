# Hướng dẫn chạy và kiểm tra S3T Pulse

Làm lần lượt từ trên xuống. Lệnh viết cho PowerShell, chạy trong thư mục `mini-project`.

## 1. Cài đặt (một lần)

Cần Node.js 22 trở lên, Git và Google Chrome.

```powershell
npm ci
```

```powershell
npx playwright install chromium
```

Lần chạy đầu, `mongodb-memory-server` tự tải MongoDB (vài trăm MB).

## 2. Chạy thử không cần tài khoản

```powershell
npm run dev:local
```

Web ở <http://localhost:5173>, API ở <http://localhost:8080>. MongoDB nằm trong bộ nhớ, đăng nhập và Cloudinary là giả
lập nên ảnh đăng lên không hiển thị. Dừng bằng `Ctrl + C`.

## 3. Chạy với dịch vụ thật

### 3.1 File `.env`

Nếu chưa có `apps/api/.env` và `apps/web/.env`, chép từ file mẫu rồi điền giá trị:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
```

```powershell
Copy-Item apps/web/.env.example apps/web/.env
```

Trên máy đã làm Bonus 2, hai file này đã có sẵn Firebase, Cloudinary (tên cloud, API key) và Pusher (app id, key,
cluster). Chỉ còn thiếu hai secret.

| Dịch vụ | Biến | Lấy ở đâu |
|---|---|---|
| Firebase (bật đăng nhập Google) | `FIREBASE_PROJECT_ID`, `VITE_FIREBASE_*` | Project settings |
| Cloudinary | `CLOUDINARY_*` | Dashboard, mục API Keys |
| Pusher Channels | `PUSHER_*`, `VITE_PUSHER_*` | App Keys |
| MongoDB | `MONGODB_URI` | Atlas, hoặc bỏ qua nếu dùng `dev:memory` |
| Sentry (tuỳ chọn) | `VITE_SENTRY_DSN` | Project settings, mục Client Keys |

`FIREBASE_CLIENT_EMAIL` và `FIREBASE_PRIVATE_KEY` không bắt buộc. Có đủ cả hai thì API kiểm thêm token đã bị thu hồi.

### 3.2 Điền hai secret

Chạy lệnh dưới, rồi bấm nút Copy của API secret trên Cloudinary và của secret trên Pusher. Script tự nhận ra từng giá
trị, ghi vào `apps/api/.env` và không in ra màn hình.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\dien-secret.ps1
```

### 3.3 Chạy

Không có Atlas (MongoDB trong bộ nhớ, tắt là mất dữ liệu):

```powershell
npm run dev:memory
```

Có Atlas hoặc MongoDB replica set đúng theo `MONGODB_URI`:

```powershell
npm run dev
```

Không commit file `.env`, không dán secret vào chat.

## 4. Lệnh kiểm tra

| Lệnh | Làm gì | Kết quả đúng |
|---|---|---|
| `npm run typecheck` | TypeScript strict | không có lỗi |
| `npm run lint` | ESLint | không có lỗi, không có cảnh báo |
| `npm test` | Vitest | 93 test đạt |
| `npm run e2e` | Playwright và axe | 40 test đạt |
| `npm run contrast` | tương phản màu | mọi cặp đạt |
| `npm run verify` | bảy cổng trên cùng quét secret và `npm audit` | `7 cổng đạt, 0 cổng chưa đạt` |
| `npm run check:stdio -w packages/mcp-audit` | thử MCP Server qua stdio | liệt kê công cụ, chặn lệnh sai |
| `npm run snapshot -w packages/mcp-audit` | snapshot Playwright MCP của bảng tin (cần web và API đang chạy) | không có nút thiếu tên |

Lighthouse cần ba cửa sổ terminal:

```powershell
npm run dev:local -w apps/api
```

```powershell
npm run preview:stub -w apps/web
```

```powershell
npm run lighthouse
```

## 5. Ảnh cần chụp để nộp

Ảnh chụp chỉ để trên máy, vì `.gitignore` ở gốc repo chặn thư mục `screenshots/`.

| # | Làm | Kết quả đúng |
|---|---|---|
| 1 | `npm run verify` | 7 cổng đạt |
| 2 | `npm run lighthouse` | Accessibility từ 95 trở lên ở mọi trang |
| 3 | Mở trang chủ, bấm Tab một lần | hiện link "Bỏ qua tới nội dung chính" |
| 4 | Đăng nhập Google, đăng một ảnh JPG | ảnh hiện trên bảng tin |
| 5 | F12, tab Network khi đăng ảnh | ảnh đi thẳng tới `api.cloudinary.com`, API chỉ nhận JSON nhỏ |
| 6 | Đổi tên một file `.exe` thành `.jpg` rồi chọn | báo không phải ảnh |
| 7 | Sửa rồi xoá bài của mình | bảng tin cập nhật |
| 8 | Mở hai tab, đăng bài ở tab một | tab hai tự hiện bài (Pusher) |
| 9 | Ký kiến nghị ở `/dossier` hai lần | lần hai báo đã ký |
| 10 | Trang Man Dan FC | chuỗi thua và khoảng cách tới đội áp chót |
| 11 | Trang Reels, bấm K, J, L, M | dừng/phát, tua, tắt tiếng; có phụ đề |
| 12 | Trang AI agent | liệt kê công cụ WebMCP, báo trình duyệt có hỗ trợ hay không |
| 13 | Tab Actions trên GitHub | workflow "mini-project" xanh |

## 6. Lỗi thường gặp

| Lỗi | Cách sửa |
|---|---|
| `ZodError` khi khởi động API | một biến trong `apps/api/.env` còn trống, thường là hai secret ở mục 3.2 |
| `ECONNREFUSED 127.0.0.1:57017` khi `npm run dev` | MongoDB chưa chạy; dùng `npm run dev:memory` |
| `WaitForPrimaryTimeoutError` | máy thiếu bộ nhớ; đóng bớt chương trình (WSL, Docker) rồi chạy lại |
| `auth/operation-not-allowed` khi đăng nhập | bật Google trong Firebase Authentication, mục Sign-in method |
| Cổng 8080, 4173 hoặc 5173 đang dùng | tắt chương trình cũ đang giữ cổng |
| Test hoặc build chết vì hết bộ nhớ | `npx vitest run --maxWorkers=2` |

## 7. Đối chiếu rubric (slide 44)

| Tiêu chí | File chính |
|---|---|
| React 19 `createRoot`, TS strict, không `any` | `apps/web/src/main.tsx`, `tsconfig.base.json`, `eslint.config.js` |
| Zod ở mọi API và form | `packages/contracts/src/index.ts`, `apps/api/src/env.ts`, `apps/web/src/lib/api.ts` |
| WCAG 2.2 AA, vùng chạm 44 px, Lighthouse | `apps/web/src/styles.css`, `tests/e2e/a11y.spec.ts`, `scripts/lighthouse.mjs` |
| Media không đi qua API, signed upload | `apps/api/src/routes/media.ts`, `apps/web/src/lib/upload.ts` |
| Express 5, Mongoose 8 | `apps/api/src/app.ts`, `apps/api/src/models/index.ts` |
| Firebase Bearer, thiếu thì 401 | `apps/api/src/middleware/auth.ts` |
| WebMCP, `requestUserInteraction`, `/llms.txt` | `apps/web/src/webmcp/registerTools.ts`, `apps/web/public/llms.txt` |
| MCP Server v2, `ToolLoopAgent` | `packages/mcp-audit/src/server.ts`, `src/agent/qaAgent.ts` |
| CI | `.github/workflows/mini-project.yml` (ở gốc repo) |
| Sentry, Core Web Vitals | `apps/web/src/observability/sentry.ts` |
| AI_FAILURE_AUDIT.md | `AI_FAILURE_AUDIT.md` |

## 8. Dữ liệu mẫu

Toàn bộ hồ sơ Track A, bảng xếp hạng Man Dan FC, reels và telemetry là dữ liệu mẫu có nhãn (`apps/api/src/data/sample.ts`).
Dự án không đưa ra khẳng định hay cáo buộc nào về người thật. Khi thay bằng nội dung thật, chỉ dùng thông tin có nguồn
công khai đáng tin, ghi nguồn và tránh thông tin cá nhân.
