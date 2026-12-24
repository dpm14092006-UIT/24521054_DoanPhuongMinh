# AI_FAILURE_AUDIT.md

Mỗi lỗi ghi đủ 4 phần theo slide 18, cộng ngày và commit hash theo slide 29.
Ba mục dưới là lỗi thật gặp khi dựng dự án này cùng Claude. Hãy đọc, tự kiểm lại, điền commit hash của bạn và thêm các lỗi bạn tự gặp.

## 1. API Playwright đã bị gỡ (24/12/2026)
- **Prompt:** "Hướng dẫn tôi làm homework" kèm slide Lab 6 (code mẫu slide 31).
- **Output sai:** `const snapshot = await page.accessibility.snapshot();`
- **Nguyên nhân:** code mẫu dựa trên Playwright đời cũ. Bản 1.66 không còn `page.accessibility`: `error TS2339: Property 'accessibility' does not exist on type 'Page'`.
- **Cách sửa đã kiểm chứng:** dùng `page.locator('body').ariaSnapshot()` và axe-core; test trong `packages/mcp-audit-server/test/tools.test.ts`.
- **Commit:** `33d47c5` (bản sửa đã nằm trong dự án nhập vào; bản nháp sai không có trong lịch sử)

## 2. Bản nháp API bỏ sót race condition khi gửi trùng (24/12/2026)
- **Prompt:** như mục 1, phần `POST /api/v2/posts`.
- **Output sai:** chỉ `findOne` rồi `create`. Hai yêu cầu tới cùng lúc đều thấy "chưa có bài", yêu cầu thứ hai bị unique index chặn và trả HTTP 500.
- **Nguyên nhân:** AI viết theo luồng tuần tự, không xét khoảng hở giữa kiểm tra và ghi.
- **Cách sửa đã kiểm chứng:** bắt lỗi MongoDB `11000` rồi trả lại bài đã có; test "hai yêu cầu tới cùng lúc".
- **Commit:** `33d47c5` (bản sửa đã nằm trong dự án nhập vào; bản nháp sai không có trong lịch sử)

## 3. Bản nháp vi phạm lint (24/12/2026)
- **Prompt:** như mục 1, phần error middleware.
- **Output sai:** `(err, _req, res, _next) => {` khai báo `_next` nhưng không dùng.
- **Nguyên nhân:** Express nhận diện error middleware bằng đủ 4 tham số nên AI thêm cho đủ, quên trường hợp response đã gửi dở.
- **Cách sửa đã kiểm chứng:** `if (res.headersSent) return next(err);`, ESLint hết lỗi.
- **Commit:** `33d47c5` (bản sửa đã nằm trong dự án nhập vào; bản nháp sai không có trong lịch sử)

## 4. Test offline ngắt mạng trước khi trang tải xong (24/12/2026)
- **Prompt:** làm Bonus 1 (Optimistic UI, chống trùng, hàng đợi offline) và viết test.
- **Output sai:** `await page.goto('/'); await goOffline(context, fake);`
- **Nguyên nhân:** AI ngắt mạng khi bảng tin và `mandan.json` còn đang tải, nên trang hiện thêm 2 thông báo lỗi và test `getByRole('alert')` khớp nhiều phần tử.
- **Cách sửa đã kiểm chứng:** hàm `open()` trong `tests/e2e/offline.spec.ts` đợi bảng tin và tracker hiện xong rồi mới ngắt mạng; 10/10 test Playwright qua.
- **Commit:** `f2f4ecd`

## 5. Giới hạn Redis làm treo yêu cầu khi không kết nối được (Bonus 2, 24/12/2026)
- **Prompt:** 8 bước làm Bonus 2 được dán vào, trong đó có sẵn code `rateLimit.ts` (bước 7).
- **Output sai:** `const redis = () => (process.env.REDIS_URL ? (connection ??= connect()) : null);`
- **Nguyên nhân:** `connect()` của node-redis tự thử lại mãi, nên promise không xong cũng không lỗi. Khối `try/catch` không bao giờ chạy và route ký upload bị treo.
- **Cách sửa đã kiểm chứng:** chỉ đợi kết nối tối đa 1 giây (`Promise.race`); test `apps/api/test/rateLimit.test.ts` trỏ vào cổng không có Redis, trước khi sửa bị hết giờ 4 giây, sau khi sửa qua.
- **Commit:** code lỗi `cf856d5`, sửa `9a9aad5`.

## Mẫu cho lỗi bạn tự gặp
- **Prompt:**
- **Output sai:**
- **Nguyên nhân:**
- **Cách sửa đã kiểm chứng:**
- **Commit:**

## 6. Lỗi khi kiểm tra tích hợp và chạy hai bonus cùng lúc (24/12/2026)
- **Prompt:** kiểm tra tiếp Bonus 1 và Bonus 2, commit từng bước, dùng database thật.
- **Output sai:** chạy hai bộ Playwright cùng cổng 4173/4174; chạy npm từ repo root không có package.json; staging bằng đường dẫn lặp `lab6/bonus/bonus2` khi cwd đã ở đó; dùng `describe.sequential` và `stream.cursor.tryNext()` không có trong type API đang cài.
- **Nguyên nhân:** chưa đối chiếu cổng, cwd và API cục bộ trước khi chạy.
- **Cách sửa đã kiểm chứng:** chạy Bonus 2 ở 4273/4274; stage từ repo root; dùng describe mặc định tuần tự và chờ commandSucceeded aggregate của MongoDB với monitorCommands. Sáu test tích hợp thật đã qua, typecheck và lint sạch.
- **Commit:** `5087bef` (kiểm tra tích hợp); sửa cwd và cổng ở lệnh chạy, không đổi production code.
