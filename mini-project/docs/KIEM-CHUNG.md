# Kết quả kiểm chứng

Chạy trên Windows 11, Node.js, ngày 25/12/2026.

## Đã chạy và đạt

| Kiểm tra | Kết quả |
|---|---|
| `npm run verify` | 7/7 cổng đạt |
| Vitest | 93/93 test, 11 file |
| Playwright và axe (WCAG 2.2 AA) | 40 test, đạt trong `verify` |
| `npm audit --audit-level=high` | đạt |
| Quét secret và mẫu cấm | 0 vi phạm |
| Snapshot Playwright MCP của bảng tin | 6 nút, 0 nút thiếu tên, console không lỗi |
| API chế độ `dev:memory` | `/api/v2/health` trả `ok`; token giả gọi `/api/v2/media/sign` nhận 401 |

### Lighthouse

Đo sau bước 18, bản build chế độ stub.

| Trang | Performance | Accessibility |
|---|---|---|
| `/` | 93 | 100 |
| `/dossier` | 93 | 100 |
| `/dossier/ho-so-mau-1` | 80 | 100 |
| `/man-dan` | 93 | 100 |
| `/reels` | 69 | 100 |
| `/agent` | 90 | 100 |

## Chưa kiểm được

- Đăng nhập Google thật, tải ảnh thật lên Cloudinary, realtime qua Pusher: cần điền `CLOUDINARY_API_SECRET` và
  `PUSHER_SECRET` (HUONG-DAN.md, mục 3.2). Lần thử `dev:memory` dùng một secret giả cho Cloudinary.
- Sentry: chưa có DSN.
- QA agent với model thật: chưa có API key; test dùng `MockLanguageModelV4`.
- WebMCP trong trình duyệt hỗ trợ sẵn: chỉ kiểm bằng test.
- Deploy lên staging: chưa làm.
- GitHub Actions: xem mục cuối trang.

## Độ ổn định

Máy chạy thử có lúc còn rất ít bộ nhớ (WSL chiếm phần lớn). Khi đó Vite, Node, `mongod`, một lượt Lighthouse, một test
axe trên `/reels` và một lượt Playwright MCP từng lỗi vì hết bộ nhớ hoặc quá giờ, và đạt khi chạy lại. Công cụ MCP
`measure_web_vitals` thất bại một lần với `ERR_INSUFFICIENT_RESOURCES` và chưa được thử lại.

## GitHub Actions

Lượt đầu (commit step 24) đỏ ở bước `npm test`; log cần đăng nhập mới xem được nên chưa rõ test nào lỗi. Lượt sau
(step 25, chỉ thêm việc in lỗi ra annotation) đạt cả 4 job. Vì không sửa test nào, coi lỗi đầu là chập chờn chưa rõ
nguyên nhân.
