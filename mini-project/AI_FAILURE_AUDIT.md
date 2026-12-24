# AI_FAILURE_AUDIT.md

Nhật ký các lỗi thật do AI gây ra khi dựng S3T Pulse, ngày 24/12 và 25/12/2026. Mỗi lỗi ghi theo bốn phần của
slide 18: (1) prompt hoặc ngữ cảnh, (2) đoạn AI làm sai, (3) nguyên nhân gốc, (4) bản sửa, commit và test.

Mục 1–14 xảy ra ở phiên AI dựng bản nháp. Phiên đó không lưu nguyên văn prompt, nên phần (1) của các mục này chỉ là
việc AI đang làm lúc đó. Mục 15–23 tìm ra khi rà soát bản nháp, với yêu cầu: "hoàn thiện mini project cho tôi, làm
đúng theo các yêu cầu".

## Tóm tắt

| # | Lỗi | Nhóm | Mức | Chứng minh đã sửa |
|---|---|---|---|---|
| 1 | Dùng API Sentry cũ (`sendDefaultPii`) không còn ở v11 | API cũ trong trí nhớ | Vừa | `npm run typecheck` |
| 2 | Mongoose 8 kéo theo driver `mongodb` 6.20 có lỗ hổng mức critical | Phụ thuộc | Cao | `npm audit` = 0 lỗ hổng |
| 3 | `import rateLimit from 'express-rate-limit'` (default import đã bỏ) | API cũ | Thấp | `npm run typecheck`, test API |
| 4 | MCP client HTTP gửi phiên bản giao thức `2025-11-25`, server v2 từ chối | Giao thức | Cao | test `400 khi client cũ (legacy)...` |
| 5 | Regex Bearer token từ chối token có dấu `:` | Bảo mật/xác thực | Cao | test `header sai định dạng`, e2e upload |
| 6 | `setState` trong `useEffect` ở 3 component | React 19 | Vừa | `npm run lint` (react-hooks) |
| 7 | Hằng `MAX_CAPTION` dùng trước khi khai báo (TDZ) | Thứ tự code | Vừa | test contracts |
| 8 | Màn Man Dan hiện "kém đội áp chót 0 điểm" khi chính Man Dan đứng áp chót | Logic hiển thị | Vừa | test `đội đứng áp chót có delta 0`, test a11y Man Dan |
| 9 | Công cụ quét mẫu cấm tự báo lỗi trên file khai báo luật | Dương tính giả | Thấp | test `repo S3T Pulse không vi phạm mẫu cấm` |
| 10 | Khoá giả trong test và trong `.env.example` làm máy quét secret báo động | Dương tính giả | Vừa | `npm run scan -w packages/mcp-audit` |
| 11 | Đặt mode Vite tên `local` (trùng hậu tố `.env.local`) | Cấu hình | Thấp | `npm run build:stub -w apps/web` |
| 12 | `npm i -w <gói mới>` không ghi dependency vào package.json | Công cụ | Vừa | `npm ci` sạch trên máy mới |
| 13 | Vùng cuộn bảng xếp hạng: luật a11y xung đột nhau | WCAG 2.1.1 | Thấp | test axe + skip link, lint jsx-a11y |
| 14 | Không chạy được Playwright và Lighthouse ở phiên nháp | Giới hạn môi trường | Cao (rủi ro báo cáo sai) | đã chạy ở phiên sau |
| 15 | Đề xuất patch không kiểm đoạn cần sửa, đường dẫn hỏng trên Windows | Công cụ ghi | Cao | `bce044d` |
| 16 | Multipart gửi chunked lọt qua kiểm tra 415 | Bảo mật upload | Cao | `ac0f2e9` |
| 17 | Lần tải bảng tin đầu ghi đè bài realtime | Race condition | Vừa | `cf04c07` |
| 18 | Máy quét secret sai với `.env` thật và `.env.local` | Bảo mật | Cao | `86f16a5` |
| 19 | Token đăng nhập thử chứa tên tiếng Việt làm mọi thao tác ghi thất bại | Mã hoá HTTP | Cao | `e319573` |
| 20 | `audit_wcag_route` không chạy được lần nào | API hiểu sai | Cao | `b19d988` |
| 21 | `toolApproval` và phản hồi thả cảm xúc không đúng hợp đồng | Hợp đồng | Vừa | `252c65c`, `cf032e3` |
| 22 | Bắt buộc service account dù chỉ cần project id | Cấu hình | Vừa | `93ce1d1` |
| 23 | README và hướng dẫn nói đã có bằng chứng cho thứ chưa chạy | Báo cáo sai | Cao | `docs/KIEM-CHUNG.md` |

---

## 1. Sentry v11: tuỳ chọn không còn tồn tại

- **Ngữ cảnh:** gắn Sentry vào web. **Commit đưa bản đã sửa vào repo:** `876eaf6`.
- **AI làm sai:** viết `Sentry.init({ sendDefaultPii: false, ... })` theo trí nhớ từ các bản Sentry cũ.
- **Hậu quả:** `tsc` báo `TS2353: Object literal may only specify known properties`. Nếu không bật TS strict thì lỗi này lọt qua.
- **Sửa:** bỏ tuỳ chọn, chỉ dùng `dsn`, `browserTracingIntegration()`, `tracesSampleRate`. Error boundary dùng `Sentry.ErrorBoundary` chính thức (`apps/web/src/components/AppErrorBoundary.tsx`).
- **Bài học:** với thư viện ra bản mới liên tục, kiểm tra kiểu (types) của bản đã cài, không tin trí nhớ của AI.

## 2. Lỗ hổng critical đi theo Mongoose 8

- **Ngữ cảnh:** cài Mongoose cho API. **Commit đưa bản đã sửa vào repo:** `3288eb0`.
- **AI làm sai:** cài `mongoose@8` mà không chạy `npm audit`. Mongoose 8 kéo driver `mongodb@6.20` có cảnh báo mức critical.
- **Sửa:** thêm `"overrides": { "mongoose": { "mongodb": "^7.10.1" } }` ở `package.json` gốc, cài lại, chạy lại 26 test API.
- **Chứng minh:** `npm audit` → `found 0 vulnerabilities` . CI chạy `npm audit --audit-level=high`.

## 3. express-rate-limit: default import

- **Ngữ cảnh:** thêm giới hạn tần suất cho API. **Commit đưa bản đã sửa vào repo:** `3288eb0`.
- **AI làm sai:** `import rateLimit from 'express-rate-limit'`, kiểu viết của bản cũ.
- **Sửa:** `import { rateLimit } from 'express-rate-limit'` (`apps/api/src/middleware/security.ts`).

## 4. MCP Server v2 từ chối client HTTP

- **Ngữ cảnh:** viết MCP client HTTP. **Commit đưa bản đã sửa vào repo:** `8200032`.
- **AI làm sai:** client HTTP dùng mặc định của SDK, gửi phiên bản giao thức `2025-11-25`. Server được cấu hình `legacy: 'reject'` nên trả lỗi `Unsupported protocol version`.
- **Sửa:** client ghim `versionNegotiation: { mode: { pin: '2026-07-28' } }` (`packages/mcp-audit/src/httpClient.ts`). Giữ server ở chế độ từ chối client cũ vì đó là hành vi đúng.
- **Chứng minh:** test `400 khi client cũ (legacy) gửi phiên bản giao thức không hỗ trợ` và `qua HTTP chỉ có công cụ đọc`.

## 5. Regex Bearer token quá chặt

- **Ngữ cảnh:** viết kiểm tra Bearer token. **Commit đưa bản đã sửa vào repo:** `3288eb0`.
- **AI làm sai:** regex kiểm định dạng header ban đầu không cho phép dấu `:` (và còn ký tự escape thừa bị ESLint `no-useless-escape` bắt). Token chạy thử `stub:<uid>:<tên>` có dấu `:` nên bị 401 dù hợp lệ; khi bật Firebase thật thì không lộ lỗi, nên dễ bỏ sót.
- **Sửa:** `/^Bearer [A-Za-z0-9._:-]{10,4096}$/` (`apps/api/src/middleware/auth.ts`). Có giới hạn độ dài để chặn header khổng lồ.
- **Chứng minh:** test 401 (`header sai định dạng (Basic)`, `token hỏng`) vẫn đạt; luồng đăng bài với token stub chạy được.

## 6. setState trong useEffect

- **Ngữ cảnh:** viết các component React. **Commit đưa bản đã sửa vào repo:** `876eaf6`.
- **AI làm sai:** ở `Layout` (đóng menu khi đổi route), `ManDanPage` (đặt lại trạng thái tải) và `WebMcpBridge` (đặt trạng thái hỗ trợ), AI gọi `setState` ngay trong `useEffect`. React 19 cảnh báo vì gây render thừa.
- **Sửa:** đóng menu trong `onClick` của link; trạng thái WebMCP tính bằng initializer của `useState`; Man Dan dùng biến `version` để tải lại.
- **Chứng minh:** `npm run lint` (luật `react-hooks/set-state-in-effect`) sạch, 0 cảnh báo.

## 7. Dùng hằng trước khi khai báo

- **Ngữ cảnh:** viết schema Zod dùng chung. **Commit đưa bản đã sửa vào repo:** `2f4c9e9`.
- **AI làm sai:** `MAX_CAPTION` được dùng trong `PostSchema` nhưng khai báo ở dưới file, gây lỗi `Cannot access before initialization` khi import.
- **Sửa:** chuyển khai báo lên đầu `packages/contracts/src/index.ts`.
- **Chứng minh:** 10 test contracts đạt.

## 8. Man Dan "kém đội áp chót 0 điểm"

- **Ngữ cảnh:** viết trang Man Dan FC. **Commit đưa bản đã sửa vào repo:** `876eaf6`.
- **AI làm sai:** câu hiển thị luôn là "kém đội áp chót X điểm". Khi Man Dan chính là đội áp chót thì hiện "kém 0 điểm", sai nghĩa.
- **Sửa:** nếu đội đang ở vị trí áp chót thì hiện "Đang đứng áp chót, hơn {khoảng cách tới đội bét} điểm" (`apps/web/src/pages/ManDanPage.tsx`).
- **Chứng minh:** test contracts `đội đứng áp chót có delta 0`; test web `Man Dan: chuỗi thua và khoảng cách tới đội áp chót tính đúng`; e2e `flows.spec.ts`.

## 9. Máy quét mẫu cấm tự báo lỗi chính nó

- **Ngữ cảnh:** viết công cụ quét mẫu cấm. **Commit đưa bản đã sửa vào repo:** `8200032`.
- **AI làm sai:** `check_forbidden_patterns` quét cả file khai báo luật và `eslint.config.js` (nơi liệt kê `gridfs-stream` để cấm), nên luôn báo vi phạm.
- **Sửa:** bỏ qua 2 file đó (`packages/mcp-audit/src/tools/checkForbiddenPatterns.ts`). Test có fixture tạo lúc chạy để chứng minh máy quét vẫn bắt đủ 4 lỗi.
- **Chứng minh:** test `check_forbidden_patterns bắt đủ 4 lỗi trừ điểm` và `repo S3T Pulse không vi phạm mẫu cấm`.

## 10. Khoá giả làm máy quét secret báo động

- **Ngữ cảnh:** viết test và `.env.example`. **Commit đưa bản đã sửa vào repo:** `8200032`.
- **AI làm sai:** (a) chuỗi khoá giả và URL Heroku viết liền trong file test; (b) `.env.example` ghi chuỗi kết nối MongoDB mẫu có dạng tên-người-dùng:mật-khẩu@ và dòng mở đầu khoá riêng PEM. Cả hai khớp mẫu khoá thật, nên cổng CI sẽ đỏ, và người chấm có thể tưởng repo lộ khoá (trừ 20 điểm).
- **Sửa:** test ghép chuỗi lúc chạy (`'AIza' + ...`), `.env.example` chỉ dùng chữ thay thế không có định dạng khoá.
- **Chứng minh:** `npm run scan -w packages/mcp-audit` → 0 phát hiện; cổng 5 của `npm run verify`.

## 11. Mode Vite tên "local"

- **Ngữ cảnh:** cấu hình chế độ chạy thử cho Vite. **Commit đưa bản đã sửa vào repo:** `876eaf6`.
- **AI làm sai:** đặt `vite --mode local`. Vite cấm tên này vì trùng hậu tố `.env.local`.
- **Sửa:** đổi thành mode `stub` với file `apps/web/.env.stub` (chỉ chứa URL localhost và `VITE_AUTH_MODE=stub`, không có khoá).

## 12. npm workspaces không ghi dependency

- **Ngữ cảnh:** cài dependency trong npm workspaces. **Commit đưa bản đã sửa vào repo:** `8200032`.
- **AI làm sai:** chạy `npm i <gói> -w apps/api` ngay sau khi tạo `package.json` mới; npm báo thành công nhưng không ghi vào `dependencies`. Gặp 3 lần (api, mcp-audit, web). Máy khác chạy `npm ci` sẽ thiếu gói.
- **Sửa:** cài lại và kiểm tra `package.json` sau mỗi lần cài.
- **Chứng minh:** `npm ci` từ file lock rồi chạy `npm test` đạt (HUONG-DAN.md mục 1).

## 13. Vùng cuộn bảng xếp hạng: hai yêu cầu a11y xung đột

- **Ngữ cảnh:** sửa lỗi a11y ở bảng xếp hạng. **Commit đưa bản đã sửa vào repo:** `876eaf6`.
- **Tình huống:** bảng xếp hạng nằm trong vùng cuộn ngang trên điện thoại. AI cho vùng này `tabIndex={0}` để người dùng bàn phím cuộn được (WCAG 2.1.1, axe luật `scrollable-region-focusable`), nhưng `jsx-a11y/no-noninteractive-tabindex` (strict) chặn và lint đỏ. Cách "nhanh" là xoá `tabIndex`, nhưng làm vậy lại vi phạm WCAG.
- **Sửa:** vùng cuộn có `role="region"`, `aria-labelledby` trỏ vào tiêu đề và `tabIndex={0}`; cho phép riêng role `region` trong `eslint.config.js`.
- **Chứng minh:** test axe trên `/man-dan` 0 vi phạm; lint sạch.

## 14. Không chạy được Playwright và Lighthouse trong môi trường của AI

- **Ngữ cảnh:** viết test Playwright. **Commit đưa bản đã sửa vào repo:** `e0d1cd8`.
- **Tình huống:** môi trường chạy của AI chặn tải trình duyệt Playwright (biến môi trường trỏ tới máy chủ tải không tồn tại). AI **không** tìm đường vòng để tải trình duyệt.
- **Rủi ro nếu làm sai:** AI có thể báo "e2e đạt" hoặc vẽ ảnh chụp màn hình giả. Đây là lỗi nghiêm trọng nhất vì làm hỏng tính trung thực của bài nộp.
- **Cách xử lý ở phiên nháp:** viết sẵn test Playwright, ghi rõ là chưa chạy.
- **Kết quả sau đó:** ngày 25/12/2026 chạy thật thì có test đỏ, lộ lỗi ở mục 19. Test viết mà chưa chạy không chứng minh được gì.
---

## 15. Đề xuất patch không kiểm đoạn cần sửa

- **(1) Ngữ cảnh:** rà soát bản nháp theo yêu cầu đề (slide 40–45); đoạn lỗi do phiên AI trước viết.
- **(2) AI làm sai:**

```ts
await access(target); // file đích phải tồn tại
await writeFile(patchFile, JSON.stringify({ ...input, createdAt }), { flag: 'wx' });
```

- **(3) Nguyên nhân gốc:** AI chỉ kiểm file tồn tại, không đọc nội dung, nên nhận cả `find` bịa ra. Test so đường dẫn bằng dấu `/` và đỏ trên Windows vì AI chỉ nghĩ tới Linux.
- **(4) Sửa và chứng minh:** yêu cầu `find` khớp đúng một chỗ, trả unified diff, đường dẫn dùng `/`. Commit `bce044d`, test `đoạn cần sửa không có trong file thì báo lỗi, không ghi gì`.

---

## 16. Multipart chunked lọt qua 415

- **(1) Ngữ cảnh:** rà soát bản nháp theo yêu cầu đề (slide 40–45); đoạn lỗi do phiên AI trước viết.
- **(2) AI làm sai:**

```ts
const len = Number(req.headers['content-length'] ?? 0);
if (len > 0 && !req.is('application/json')) { /* 415 */ }
```

- **(3) Nguyên nhân gốc:** AI coi mọi body đều có `Content-Length`. Yêu cầu chunked không có header này.
- **(4) Sửa và chứng minh:** xét cả `Transfer-Encoding`. Commit `ac0f2e9`, test `multipart gửi kiểu chunked (không có Content-Length) cũng bị 415`.

---

## 17. Lần tải đầu ghi đè bài realtime

- **(1) Ngữ cảnh:** rà soát bản nháp theo yêu cầu đề (slide 40–45); đoạn lỗi do phiên AI trước viết.
- **(2) AI làm sai:**

```ts
case 'loaded':
  return { status: 'ready', posts: action.posts };
```

- **(3) Nguyên nhân gốc:** AI mặc định GET luôn về trước sự kiện realtime.
- **(4) Sửa và chứng minh:** gộp bài đã có với kết quả GET. Commit `cf04c07`, test `bài realtime tới trước khi tải xong không bị mất khi GET trả về`.

---

## 18. Máy quét secret sai với file .env

- **(1) Ngữ cảnh:** rà soát bản nháp theo yêu cầu đề (slide 40–45); đoạn lỗi do phiên AI trước viết.
- **(2) AI làm sai:**

```ts
const files = await listFiles(dir, ['.ts', '.tsx', '.js', '.mjs', '.json', '.env', '.yml', '.yaml', '.md', '.example']);
```

- **(3) Nguyên nhân gốc:** Lọc theo đuôi file: `.env` bị quét dù đã gitignore (cổng đỏ ngay khi người dùng tạo `.env`), còn `.env.local` có đuôi `.local` nên bị bỏ sót.
- **(4) Sửa và chứng minh:** bỏ qua file git đã ignore, báo mọi biến thể `.env.*` chưa được chặn. Commit `86f16a5`, test `.env đã nằm trong .gitignore thì bỏ qua, .env.local chưa chặn thì báo`.

---

## 19. Tên tiếng Việt trong header HTTP

- **(1) Ngữ cảnh:** rà soát bản nháp theo yêu cầu đề (slide 40–45); đoạn lỗi do phiên AI trước viết.
- **(2) AI làm sai:**

```ts
return `stub:${STUB_USER.uid}:${STUB_USER.name}`;
```

- **(3) Nguyên nhân gốc:** Header HTTP chỉ nhận ISO-8859-1. Trình duyệt ném lỗi trước khi gửi, nên đăng bài và ký kiến nghị đều hỏng ở `dev:local`. Test của bản nháp dùng tên ASCII nên không thấy.
- **(4) Sửa và chứng minh:** `encodeURIComponent` ở web, giải mã ở API. Commit `e319573`, test `token đăng nhập thử đặt được vào header HTTP (không ném lỗi ISO-8859-1)`; Playwright phát hiện lỗi này.

---

## 20. audit_wcag_route không chạy được

- **(1) Ngữ cảnh:** rà soát bản nháp theo yêu cầu đề (slide 40–45); đoạn lỗi do phiên AI trước viết.
- **(2) AI làm sai:**

```ts
const page = await browser.newPage();
await new AxeBuilder({ page }).analyze();
```

- **(3) Nguyên nhân gốc:** `AxeBuilder` cần trang tạo từ `browser.newContext()`. Công cụ được liệt kê trong tài liệu nhưng chưa từng được gọi thử.
- **(4) Sửa và chứng minh:** tạo context trước. Commit `b19d988`, test `phát hiện image-alt và button-name, trả structuredContent` chạy trình duyệt thật.

---

## 21. Sai hợp đồng toolApproval và phản hồi thả cảm xúc

- **(1) Ngữ cảnh:** rà soát bản nháp theo yêu cầu đề (slide 40–45); đoạn lỗi do phiên AI trước viết.
- **(2) AI làm sai:**

```ts
toolApproval: { propose_a11y_patch: { type: 'user-approval', reason: '...' } },
await apiFetch(`/streak/${encodeURIComponent(TEAM)}/reactions`, z.unknown(), {
```

- **(3) Nguyên nhân gốc:** AI viết dạng object thay cho chuỗi đề yêu cầu, và dùng `z.unknown()` làm trái luật Zod ở mọi phản hồi của chính dự án.
- **(4) Sửa và chứng minh:** dùng `toolApproval: { propose_a11y_patch: 'user-approval' }` và `ReactionResultSchema`. Commit `252c65c`, `cf032e3`; `npm run typecheck`, `npm test`.

---

## 22. Bắt buộc Firebase service account

- **(1) Ngữ cảnh:** rà soát bản nháp theo yêu cầu đề (slide 40–45); đoạn lỗi do phiên AI trước viết.
- **(2) AI làm sai:**

```ts
.refine((e) => e.AUTH_MODE === 'stub' || (e.FIREBASE_PROJECT_ID && e.FIREBASE_CLIENT_EMAIL && e.FIREBASE_PRIVATE_KEY), ...)
```

- **(3) Nguyên nhân gốc:** Kiểm chữ ký ID token chỉ cần project id (khoá công khai của Google). Service account chỉ cần khi kiểm token bị thu hồi.
- **(4) Sửa và chứng minh:** service account thành tuỳ chọn, phải đủ cả hai hoặc không có. Commit `93ce1d1`, test `Firebase chỉ cần projectId; service account phải đủ cả hai hoặc không có`.

---

## 23. Tài liệu khẳng định nhiều hơn những gì đã kiểm

- **(1) Ngữ cảnh:** rà soát bản nháp theo yêu cầu đề (slide 40–45); đoạn lỗi do phiên AI trước viết.
- **(2) AI làm sai:**

```markdown
| `s3t-pulse-capstone/bang-chung/` | 19 ảnh bằng chứng Claude đã chạy thật |
```

- **(3) Nguyên nhân gốc:** Ảnh chủ yếu là ảnh dựng từ log và dịch vụ giả lập; e2e, Lighthouse và công cụ trình duyệt chưa chạy, và khi chạy thì có lỗi (mục 19, 20).
- **(4) Sửa và chứng minh:** bỏ thư mục ảnh và script dựng ảnh khỏi dự án, ghi riêng phần đã chạy và chưa chạy trong `docs/KIEM-CHUNG.md`.

---

## Quy trình phòng lỗi đã áp dụng

1. TypeScript strict + ESLint `--max-warnings=0` chạy trước mọi thứ khác (bắt được mục 1, 3, 6, 7).
2. `npm audit` sau mỗi lần thêm phụ thuộc (mục 2).
3. Mỗi luật bảo mật có test chứng minh luật **có bắt** lỗi, không chỉ test "repo sạch" (mục 9, 10, test axe tự kiểm chứng).
4. Không ghi "đạt" cho thứ chưa chạy (mục 14, 23).
5. Mỗi công cụ và luồng phải được chạy thật ít nhất một lần (mục 19, 20).
