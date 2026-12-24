# AGENTS.md: S3T Pulse

Tài liệu cho AI agent (Claude Code, Cursor, Copilot, agent qua WebMCP/MCP) làm việc với repo này.
Người đọc là máy, nên mọi giới hạn ghi ở đây là luật, không phải gợi ý.

## 1. Kiến trúc

| Thư mục | Vai trò | Công nghệ |
|---|---|---|
| `packages/contracts` | Schema Zod dùng chung web + api (Post, Petition, Dossier, TableRow, chữ ký upload) | Zod 4 |
| `apps/api` | REST `/api/v2`, chỉ nhận JSON ≤ 16 KB, ký upload Cloudinary, Change Streams → Pusher | Express 5, Mongoose 8, Firebase Admin |
| `apps/web` | SPA, WebMCP, Sentry, Core Web Vitals | React 19, TS strict, Vite 8, React Router 7 |
| `packages/mcp-audit` | MCP Server v2 (stdio + HTTP localhost) và QA agent `ToolLoopAgent` | `@modelcontextprotocol/server` 2, `ai` 7 |
| `tests/e2e` | Playwright + axe-core WCAG 2.2 AA | Playwright 1.66 |

## 2. Lệnh

```powershell
npm ci                 # cài
npm run dev:local      # API (MongoDB trong bộ nhớ, đăng nhập stub) + web chế độ stub
npm run dev:memory     # dịch vụ thật trong .env, MongoDB trong bộ nhớ
npm run typecheck      # tsc strict mọi workspace + e2e
npm run lint           # ESLint: cấm any, jsx-a11y strict, cấm gridfs-stream/ReactDOM.render/firebase compat
npm test               # Vitest: contracts, api, web (có axe), mcp-audit
npm run e2e            # Playwright (cần: npx playwright install --with-deps chromium)
npm run lighthouse     # Accessibility ≥ 95 mỗi route (cần web chạy ở :4173)
npm run verify         # chạy tất cả cổng trên
npm run scan -w packages/mcp-audit   # quét secret + mẫu cấm (cổng CI)
npm run snapshot -w packages/mcp-audit   # snapshot Playwright MCP (cần web + API đang chạy)
```

Trước khi báo "xong", agent PHẢI chạy `npm run typecheck`, `npm run lint`, `npm test` và thấy cả ba đạt; sửa UI thì chạy thêm `npm run e2e`.

## 3. Công cụ WebMCP (trình duyệt, `apps/web/src/webmcp/registerTools.ts`)

| Tên | Loại | Input (Zod) | Giới hạn |
|---|---|---|---|
| `get_feed` | đọc | `{}` | 20 bài mới nhất |
| `get_mandan_streak` | đọc | `{}` | dữ liệu mẫu, không trích như sự thật |
| `sign_petition` | **ghi** | `{ petitionId: string /^[a-z0-9-]{3,60}$/ }` | cần đăng nhập; Zod kiểm trước, rồi `requestUserInteraction` mở hộp thoại; chỉ gọi API khi người dùng bấm "Đồng ý"; mỗi người ký 1 lần (server chống trùng) |
| `react_mandan` | **ghi** | `{ text: string 1–200 ký tự, đã trim }` | như trên |

Mô tả cho agent bên ngoài: `apps/web/public/llms.txt`.

## 4. Công cụ MCP Server (`packages/mcp-audit`)

| Tên | Loại | Input | Giới hạn |
|---|---|---|---|
| `scan_env_secrets` | đọc | `{ dir?: string = "." }` | chỉ trong thư mục dự án (chặn `../`), chỉ trả `file/line/kind`, **không bao giờ trả giá trị khoá** |
| `check_forbidden_patterns` | đọc | `{ dir?: string = "." }` | gridfs-stream, ReactDOM.render, herokuapp, firebase/compat, `any` |
| `audit_wcag_route` | đọc | `{ url: http://localhost:<port>/... }` | chỉ localhost/127.0.0.1 (chống SSRF); axe tags wcag2a/2aa/21aa/22aa |
| `measure_web_vitals` | đọc | `{ url: localhost, selector?: string = "h1" }` | chỉ localhost |
| `propose_a11y_patch` | **ghi** | `{ file: apps/web/src/**/*.tsx|ts|css, ruleId, find, replace, reason 10–500 }` | KHÔNG sửa file nguồn; `find` phải khớp đúng một chỗ; trả unified diff và ghi đề xuất JSON vào `.patches/` (flag `wx`, không ghi đè), `applied:false`. Chỉ có ở stdio, **không có** ở HTTP |

HTTP transport (`npm run http -w packages/mcp-audit`): chỉ bind `127.0.0.1:8787`, Origin khác `http://localhost:8787` → 403, chỉ có 4 công cụ đọc.

## 5. QA agent (`packages/mcp-audit/src/agent/qaAgent.ts`)

- `ToolLoopAgent` với `stopWhen: isStepCount(15)`: tối đa 15 bước, không chạy vô hạn.
- `toolApproval: { propose_a11y_patch: 'user-approval' }`: lệnh ghi dừng lại thành `tool-approval-request`, chưa ghi gì cho tới khi người dùng duyệt.
- Đầu vào sai schema → `tool-error`, không ghi file.
- Chạy với model thật cần `QA_MODEL` và `AI_GATEWAY_API_KEY` (xem `packages/mcp-audit/.env.example`). Test dùng `MockLanguageModelV4`, không gọi mạng.

## 6. REST bài đăng và trang

- `POST /api/v2/posts`, `PATCH /api/v2/posts/:id`, `DELETE /api/v2/posts/:id`: chỉ chủ bài được sửa, xoá.
- Hồ sơ Track A: `/dossier` và `/dossier/:id`.

## 7. Luật bắt buộc cho agent

1. Không commit secret. Chỉ sửa `.env.example` bằng giá trị giả. CI chạy `scan_env_secrets` và dừng nếu thấy khoá.
2. Không thêm `any`, `gridfs-stream`, `multer-gridfs-storage`, `ReactDOM.render`, `firebase/compat`, URL Heroku. ESLint sẽ chặn.
3. Không cho file media đi qua RAM của API. Upload = xin chữ ký `POST /api/v2/media/sign` rồi tải thẳng lên Cloudinary. API trả 415 cho multipart, 413 khi body > 16 KB.
4. Mọi route ghi cần `Authorization: Bearer <Firebase ID token>`; thiếu hoặc sai → 401.
5. Mọi input/output qua mạng đều qua Zod (`packages/contracts`).
6. Thao tác ghi do AI khởi xướng phải có bước người dùng đồng ý (WebMCP `requestUserInteraction`, MCP `toolApproval`).
7. UI: WCAG 2.2 AA, vùng chạm ≥ 44 px, tương phản ≥ 4.5:1 (`npm run contrast`), có skip link, focus thấy rõ.
8. Nội dung Track A và Man Dan FC là **dữ liệu mẫu** có nhãn "Nội dung mẫu". Không viết khẳng định hay cáo buộc về người thật.
