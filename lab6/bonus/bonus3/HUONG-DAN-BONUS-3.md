> Ghi chú triển khai 24/12/2026: tài liệu dưới là hướng dẫn gốc trong ZIP. Bản đã triển khai nằm riêng ở bonus3; xem README.md để chạy đúng trong course repository. Workflow thực thi đã chuyển lên repo root, có 14 test HTTP/report thay vì 8; đã lưu thêm trace. Các ảnh GitHub/Gemini/branch protection chưa có cho đến khi cấu hình tài khoản thật.

# Bonus 3 (slide 38): MCP tự review Pull Request

Gói này chỉ chứa **file mới** của Bonus 3. Chép đè vào thư mục dự án Lab 6 (bản đã có Bonus 2), giữ nguyên cấu trúc thư mục.

## Trong gói có gì

| File | Việc nó làm |
|---|---|
| `packages/mcp-audit-server/src/http.ts` | Server MCP stateless, `POST /mcp`, Origin lạ trả 403 |
| `packages/mcp-audit-server/src/httpClient.ts` | Client nối vào server qua Streamable HTTP |
| `packages/mcp-audit-server/src/tools/measureWebVitals.ts` | Công cụ đo LCP và INP bằng Playwright |
| `packages/mcp-audit-server/src/report.ts` | Tạo bảng Markdown cho PR |
| `packages/mcp-audit-server/src/runAudit.ts` | Job 1: audit bản preview, ghi `findings.json` |
| `packages/mcp-audit-server/src/gemini.ts` | Gemini (Interactions API) gọi công cụ MCP |
| `packages/mcp-audit-server/src/prReview.ts` | Job 2: hỏi Gemini rồi comment lên PR |
| `packages/mcp-audit-server/test/http.test.ts` | 8 unit test |
| `.github/workflows/pr-review.yml` | GitHub Actions 2 job, tách secret khỏi code của PR |

## Bước 1: Cài thư viện (ở thư mục gốc)

```bash
npm i -w packages/mcp-audit-server @google/genai @modelcontextprotocol/node web-vitals
```

## Bước 2: Sửa 4 file cũ (không có trong gói vì là file của bạn)

**`packages/mcp-audit-server/package.json`**, thêm vào `"scripts"`:

```json
"http": "tsx src/http.ts",
"audit": "tsx src/runAudit.ts",
"review": "tsx src/prReview.ts"
```

**`packages/mcp-audit-server/src/tools/auditWcagRoute.ts`**: đổi `const LocalUrl` thành `export const LocalUrl`.

**`packages/mcp-audit-server/src/tools/scanEnvSecrets.ts`**: thay 3 dòng tương ứng:

```ts
import { PROJECT_ROOT, listFiles, resolveInside, toolError } from '../shared';
```
```ts
            if (!ignored) findings.push({ file: path.relative(PROJECT_ROOT, file), line: 1, kind: '.env chưa được gitignore', preview: name });
```
```ts
          findings.push(...scanText(path.relative(PROJECT_ROOT, file), await readFile(file, 'utf8')));
```

**`.gitignore`** ở gốc: thêm dòng `findings.json`.

> Kiểm tra thêm: mở `packages/mcp-audit-server/src/shared.ts`, dòng `export const PROJECT_ROOT` phải đọc biến `process.env.AUDIT_ROOT` (workflow dùng biến này để quét code của PR). Nếu dòng đó không có chữ `AUDIT_ROOT`, gửi mình dòng đó để sửa.

## Bước 3: Check và test

### Test 1: Code không gõ sai

```bash
npm run typecheck
npm run lint
```
✅ Không có dòng `error`.

### Test 2: Unit test 📸

```bash
npx vitest run packages/mcp-audit-server/test/http.test.ts --reporter=verbose
```
✅ **8 dòng ✓**, có `403 khi Origin lạ`, `403 khi thiếu Origin`, `400 khi sai MCP-Protocol-Version`.

### Test 3: Chặn Origin lạ bằng tay 📸

Terminal 1: `npm run http -w packages/mcp-audit-server`

Terminal 2:
```bash
curl.exe -i -X POST http://127.0.0.1:8787/mcp -H "Origin: https://evil.example"
```
✅ `HTTP/1.1 403 Forbidden`. Xong nhấn **Ctrl+C** ở Terminal 1 (không tắt thì Test 4 báo `EADDRINUSE`).

### Test 4: Audit trang thật 📸

Terminal 1:
```bash
npm run build
npm run preview -w apps/web
```
Terminal 2:
```bash
npm run audit -w packages/mcp-audit-server
```
✅ Ra dạng `{ wcag: [], lcp: 132, inp: 16 }`; số khác cũng được, miễn LCP ≤ 2500 và INP ≤ 200.

### Test 5: Xem trước bảng review 📸

```bash
npm run review -w packages/mcp-audit-server
```
✅ Bảng 4 dòng đều ✅. Chưa có phần Gemini là đúng.

### Test 6: Cố tình cài lỗi

1. Tạo `apps/web/src/bad.ts` với chuỗi **giả** dưới đây (đúng 39 ký tự, có dạng key Gemini nhưng không phải key thật):
   ```ts
   export const fakeKey = 'AIzaXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';
   ```
2. Chạy lại lệnh Test 5.

✅ Dòng "Secret bị lộ" thành **1 ❌** kèm `apps/web/src/bad.ts:1`; lệnh kết thúc bằng `npm error code 1` là **đúng ý đồ**.

3. **Xóa `bad.ts`** rồi mới qua Test 7.

### Test 7: Đưa lên GitHub

1. Commit và push toàn bộ lên **`main` trước** (job `review` chạy code của nhánh gốc).
2. Repo → Settings → Secrets and variables → Actions → New repository secret: tên `GEMINI_API_KEY`, giá trị là key Gemini.

### Test 8: PR sạch 📸

```bash
git checkout -b test-pr-sach
```
Sửa một chữ trong `README.md`, commit, push, mở Pull Request vào `main`.

✅ Job `audit` và `review` đều xanh, bot comment bảng toàn ✅ kèm "Nhận xét của Gemini".

### Test 9: PR có lỗi 📸

```bash
git checkout main
git checkout -b test-pr-loi
```
Tạo lại `bad.ts` như Test 6, commit, push, mở PR.

✅ Job `review` **đỏ**, comment chỉ đúng file và dòng. Chụp xong thì **đóng PR, không merge**, rồi xóa nhánh.

### Test 10: Bắt buộc người duyệt 📸

Settings → Branches (hoặc Rules) → thêm luật cho `main`:
- Require a pull request before merging, cần 1 approval
- Require status checks to pass: chọn `audit` và `review`

✅ PR ở Test 9 bị khóa nút Merge. Repo private gói Free có thể không bật được, khi đó chuyển repo sang public.

## Nếu gặp lỗi

| Thấy | Cách sửa |
|---|---|
| `EADDRINUSE 8787` | Tắt terminal đang chạy `npm run http` |
| `ERR_CONNECTION_REFUSED` ở Test 4 | Terminal 1 chưa chạy `preview` |
| `Executable doesn't exist` | `npx playwright install chromium` |
| `ENOENT findings.json` | Chạy Test 4 trước Test 5 |
| `Missing script: "review"` trên GitHub | `main` chưa có code, làm lại Test 7 |
| `Không gọi được Gemini` | Kiểm tra lại secret `GEMINI_API_KEY` |

Đối chiếu slide 38: endpoint stateless `POST /mcp` + 403 Origin + kiểm MCP-Protocol-Version (`http.ts`); preview + Playwright đo a11y, LCP/INP (`pr-review.yml`, `runAudit.ts`); Gemini qua `@google/genai` Interactions API, tool tên snake_case, chỉ Streamable HTTP (`gemini.ts`); bảng Markdown trên PR + bắt buộc người duyệt (`prReview.ts`, Test 10); 3 guardrail: secret không vào job chạy code PR/fork, Origin 403, bot chỉ có công cụ đọc và không được merge.
