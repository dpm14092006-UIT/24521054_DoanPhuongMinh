# Mini Project: S3T Pulse (Lab 6, slide 40–45)

Mạng xã hội cộng đồng gộp kiến thức Lab 1 đến Lab 6: bảng tin ảnh tải thẳng lên Cloudinary, hồ sơ cộng đồng kèm
kiến nghị (Track A), theo dõi chuỗi thua Man Dan FC (Track B), reels có phụ đề và Recoil Telemetry HUD, công cụ WebMCP
trên trình duyệt, MCP audit server v2 và QA agent có giới hạn.

> Toàn bộ nội dung Track A, Man Dan FC, reels và telemetry là **dữ liệu mẫu** có gắn nhãn. Dự án không đưa ra khẳng định
> hay cáo buộc nào về người thật.

## Chạy thử (không cần tài khoản ngoài)

Cần Node.js 22 trở lên. Chạy trong thư mục `mini-project`:

```powershell
npm ci
```

```powershell
npm run dev:local
```

Web ở <http://localhost:5173>, API ở <http://localhost:8080>. Chế độ này dùng MongoDB trong bộ nhớ, đăng nhập giả lập
và Cloudinary giả lập (ảnh không hiện lên).

## Kiểm tra

```powershell
npx playwright install chromium
```

```powershell
npm run verify
```

`verify` chạy typecheck, lint, Vitest, tương phản màu, quét secret và mẫu cấm, `npm audit`, Playwright.
CI ở [`.github/workflows/mini-project.yml`](../.github/workflows/mini-project.yml) chạy các bước đó và thêm Lighthouse.

## Cấu trúc (slide 43)

| Thư mục | Nội dung |
|---|---|
| `apps/web` | React 19, TypeScript strict, React Router 7, WebMCP, Sentry |
| `apps/api` | Express 5, Mongoose 8, ký upload, Firebase Admin, Change Streams → Pusher |
| `packages/contracts` | Schema Zod dùng chung và logic chuỗi thua, bảng xếp hạng |
| `packages/mcp-audit` | MCP Server v2 (stdio, HTTP localhost), `ToolLoopAgent`, snapshot Playwright MCP |
| `tests/e2e` | Playwright và axe (WCAG 2.2 AA) |

## Sáu lab nằm ở đâu (slide 41)

| Lab | Trong dự án |
|---|---|
| 1 | Landmark, skip link, vùng chạm ≥ 44 px, drawer trượt theo `@container` |
| 2 | Kiểm tra ảnh bằng magic bytes trên trình duyệt, phím tắt video K/J/L/M |
| 3 | Biến màu dùng chung, hook `useApiData` có `AbortController`, bộ lọc bảng tin suy ra từ state |
| 4 | `/dossier/:id`, form đăng bài theo trạng thái, REST tạo, đọc, sửa, xoá bài |
| 5 | Split Context + `useReducer`, reels 60fps, `$inc` nguyên tử, Change Streams, WebMCP |
| 6 | TypeScript strict + Zod, signed upload, MCP v2, GitHub Actions, Sentry + Core Web Vitals |

## Tài liệu

- [HUONG-DAN.md](HUONG-DAN.md): cài đặt, điền `.env`, chạy thật, danh sách kiểm tra và ảnh cần chụp.
- [AGENTS.md](AGENTS.md): luật cho AI agent, schema công cụ.
- [AI_FAILURE_AUDIT.md](AI_FAILURE_AUDIT.md): lỗi do AI gây ra và cách sửa.
- [docs/KIEM-CHUNG.md](docs/KIEM-CHUNG.md): kết quả đã chạy và phần chưa kiểm được.
