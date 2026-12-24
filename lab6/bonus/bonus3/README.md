# Lab 6 — Bonus 3: Streamable HTTP MCP PR Reviewer

Triển khai slide 38, dùng dự án Bonus 2 làm nền và chép các file mới từ `lab6-bonus3.zip` vào thư mục bonus3 riêng. Bonus 1/2 giữ nguyên thư mục của chúng.

## Đối chiếu slide 38

| Yêu cầu | Triển khai | Đã kiểm chứng |
|---|---|---|
| Stateless POST /mcp; Origin sai/thiếu trả 403 | `packages/mcp-audit-server/src/http.ts` | HTTP thật + test |
| MCP-Protocol-Version, Mcp-Method và JSON-RPC khớp nhau | MCP SDK v2, `legacy: reject` | Header thiếu/sai/mismatch trả 400 |
| Chỉ Streamable HTTP, không SSE legacy/session | `httpClient.ts` pin 2026-07-28 | Hai client độc lập; GET /mcp 405, /sse 404 |
| Preview container, Playwright a11y, LCP/INP và trace | `Dockerfile.preview`, `runAudit.ts`, tools | Container nginx không đặc quyền, Chromium thật |
| Gemini qua @google/genai Interactions API và tên tool snake_case | `gemini.ts` | Test dùng mock Interactions qua MCP HTTP; ngày 25/12/2026 đã chạy `npm run review` ở máy với Gemini thật. Chưa chạy bước này trên GitHub Actions |
| Review Markdown trên PR | `prReview.ts`, workflow ở repo root | Đã chạy bảng sạch/lỗi local; chưa có PR chạy Actions |
| Fork không nhận secrets; code PR không chạy trong job giữ secrets | job audit/review tách biệt; review checkout code base | Đã rà cấu hình; cần chạy GitHub để có bằng chứng CI |
| Bot chỉ có công cụ đọc, không merge | HTTP chỉ đăng ký scan/WCAG/vitals; job không có contents:write | tools/list và từ chối propose_a11y_patch |
| Bắt buộc người duyệt trước khi merge | Yêu cầu branch protection main: 1 approval + checks audit/review | Chưa bật được qua tài khoản GitHub hiện tại |

## Chạy local

```powershell
npm ci
npm run typecheck
npm run lint
npm run test
npx playwright test
```

Mỗi lệnh phải thành công trước khi nộp. Playwright kiểm tra cả giao diện kế thừa Bonus 2. `E2E_PORT` và `E2E_AUTH_PORT` dùng khi cổng mặc định đang bận; phải tắt Vite preview đang chạy trước vì Vite 8 có khóa một preview cho mỗi project.

Audit preview:

```powershell
docker build -f Dockerfile.preview -t lab6-bonus3-preview .
docker run -d --name lab6-bonus3-preview --cap-drop=ALL --security-opt=no-new-privileges -p 127.0.0.1:4473:8080 lab6-bonus3-preview
npm run audit -w packages/mcp-audit-server -- http://127.0.0.1:4473
npm run review -w packages/mcp-audit-server
```

`http` và `audit` dùng cổng MCP 8787 nên chạy lần lượt. Không có GEMINI_API_KEY: local vẫn xuất bảng nhưng ghi rõ chưa có nhận xét Gemini. CI đặt GEMINI_REQUIRED=1, thiếu key hoặc Gemini lỗi thì review check thất bại. Thiếu LCP/INP cũng làm check thất bại, không tự chuyển thành số 0.

## Bằng chứng đã thu tại máy

- Typecheck/lint sạch; 63 Vitest (14 test HTTP/report/Gemini); 12 Playwright.
- Lượt audit container chụp ngày 24/12/2026: WCAG 0, LCP 164 ms, INP 48 ms. Số đo là lab measurement từ một tương tác, không phải dữ liệu người dùng thực tế và sẽ thay đổi theo máy/tải.
- `audit-artifacts/accessibility.yml`, `wcag.json`, `vitals.json`, `performance-trace.json` (Chrome trace) và `playwright-trace.zip`. Dùng `npx playwright show-trace audit-artifacts/playwright-trace.zip` để xem trace Playwright.
- Screenshot riêng: 01 test HTTP, 02 Origin 403, 03 audit preview thật, 04 bảng sạch, 05 bảng từ chối fake key, 06 a11y snapshot, 07 vitals, 08 preview container. Ảnh 01–07 là trình duyệt mở nguyên văn kết quả/lưu file thật; ảnh 08 là giao diện preview thật. Không ảnh nào có tiêu đề/chú thích thêm hoặc ghép nhiều màn hình.
- Chạy `npm run evidence` để chụp lại (cần container preview 4473 và các service Bonus 2). Script tạo fake-key fixture tạm rồi xóa trong finally; không commit khóa giả/khóa thật. GITHUB_TOKEN/PR_NUMBER bị loại khỏi môi trường lệnh chụp để không đăng comment khi ghi bằng chứng local.
- Screenshot và trace nằm ở máy, bị gitignore. Không dùng ảnh local để tuyên bố GitHub Actions hoặc Gemini thật đã chạy.

## Workflow ở course repository

GitHub chỉ nhận workflow ở `.github/workflows` của repo root. Hai file thực thi:

- `../../../.github/workflows/lab6-bonus3-pr-review.yml`: audit bằng tooling của base branch, build PR trong container; artifact gồm a11y snapshot/trace; job review cùng repo dùng code base, scan code PR như dữ liệu, gọi Gemini rồi đăng bảng. Fork chỉ chạy audit, không nhận secrets.
- `../../../.github/workflows/lab6-bonus-quality.yml`: typecheck, lint, Vitest, Playwright cho cả 3 bonus và test database thật cho Bonus 1/2.

Để nghiệm thu GitHub: code trusted phải có ở main, repository secret GEMINI_API_KEY phải tồn tại; mở PR sạch và PR cố tình lỗi, chụp run/check/comment thật. Không merge PR lỗi. Đặt rule main yêu cầu 1 approval và checks `audit`, `review`; bot không tự bật auto-merge hay tự duyệt PR. Repo phải hỗ trợ branch protection. Chưa có bằng chứng remote thì các mục đó vẫn chưa hoàn thành.

Tài liệu protocol đã đối chiếu: https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28 và https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http .
