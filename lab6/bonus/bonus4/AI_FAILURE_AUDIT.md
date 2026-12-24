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

## 6. Thao tác chuẩn bị môi trường sai (24/12/2026)
- **Prompt:** nhập ZIP Bonus 3 thành thư mục riêng, triển khai và commit từng bước.
- **Output sai:** in nội dung ZIP bằng Python cp1252 gây UnicodeEncodeError; chỉ `npm install -w packages/mcp-audit-server` rồi chạy pipeline toàn workspace làm thiếu dependencies các apps.
- **Nguyên nhân:** chưa chọn UTF-8 và chưa hoàn tất npm install toàn monorepo.
- **Sửa:** đặt PYTHONIOENCODING=utf-8; npm install tại bonus3, Prisma generate thành công; pipeline sau đó sạch.
- **Commit:** `fb2a908` (wiring + lockfile).

## 7. Test tự giả định status Host không đúng SDK (24/12/2026)
- **Prompt:** kiểm chứng đầy đủ HTTP guardrails slide 38.
- **Output sai:** mong Host lạ trả 403, trong khi SDK localhostHostValidation trả 400.
- **Nguyên nhân:** nhầm status kiểm Host với status kiểm Origin.
- **Sửa:** giữ Origin sai/thiếu 403, test Host lạ 400 theo SDK; không đổi production để chiều test.
- **Commit:** `e1db0bd`.

## 8. Kết quả INP null vẫn cho check xanh trong ZIP (24/12/2026)
- **Prompt:** làm đủ slide 38 từ gói Bonus 3.
- **Output sai:** `(r.inp ?? 0) > 200`.
- **Nguyên nhân:** thiếu số đo bị quy thành 0, che mất trường hợp chưa audit được.
- **Sửa:** null LCP/INP đều fail; test null/vượt ngưỡng. Schema không nhận số âm.
- **Commit:** `e1db0bd`.

## 9. ZIP đo metrics nhưng không lưu trace/snapshot (24/12/2026)
- **Prompt:** preview + a11y snapshot + performance trace theo slide 38.
- **Output sai:** chỉ trả `{lcp, inp}` và violations, không xuất trace/snapshot.
- **Nguyên nhân:** bỏ sót yêu cầu bằng chứng trong slide.
- **Sửa:** lưu accessibility.yml, WCAG JSON, Chrome Tracing JSON, Playwright trace.zip và ảnh trang thật; đo lại trên Chromium thành công.
- **Commit:** `f6d2032`.

## 10. Workflow ZIP không chạy đúng trong course repository (24/12/2026)
- **Prompt:** triển khai đầy đủ trong lab6/bonus/bonus3.
- **Output sai:** `.github/workflows/pr-review.yml` nằm trong bonus3 và chạy npm ở repo root; AUDIT_ROOT trỏ cả repo thay vì package của PR.
- **Nguyên nhân:** ZIP giả định dự án đứng riêng, chưa tính course monorepo.
- **Sửa:** workflow thực thi ở repo root, working-directory đúng package; tooling trusted từ base branch, PR preview trong container không giữ secrets; scan đúng package PR.
- **Commit:** `55c66b8`; quality pipeline `54d3801`.

## 11. Playwright đụng khóa Vite preview đang dùng để audit (24/12/2026)
- **Prompt:** audit thật và chạy lại Playwright.
- **Output sai:** chạy preview thứ hai của cùng project dù đã đổi cổng; Vite 8 báo vite:command-lock.
- **Nguyên nhân:** cho rằng đổi cổng đã đủ, chưa xét khóa process của Vite.
- **Sửa:** dừng đúng preview do phiên này mở trước khi chạy E2E; 11/11 qua. Dùng container preview 4473 cho các audit tiếp theo.
- **Commit:** hướng dẫn quy trình trong commit docs cuối, production code không đổi.

## 12. Snapshot Docker Desktop chưa phản ánh bảng container (24/12/2026)
- **Prompt:** truy cập máy và chụp từng ảnh minh chứng.
- **Output sai:** accessibility tree có container nhưng screenshot UI Docker Desktop đang trống; click expand không tạo ra ảnh có giá trị.
- **Nguyên nhân:** dùng tree bị chậm cập nhật làm bằng chứng thị giác.
- **Sửa:** không dùng screenshot trống; chụp nguyên văn kết quả docker ps thật và các truy vấn database thật trong trình duyệt. Mọi ảnh được mở kiểm tra, không ghép/chèn chữ.
- **Commit:** script tạo bằng chứng ở bước 6; chỉ ảnh local bị gitignore.

## Bonus 4 — lỗi thực gặp ngày 24/12/2026

### B4-01. ZIP chưa tương thích TypeScript strict/noUncheckedIndexedAccess
- **Prompt:** nhập ZIP Bonus 4 lên nền Bonus 3, hoàn thiện đúng slide 39.
- **Output sai:** `channel(r)` từ array destructuring, `const [hi,lo] = [...].sort(...)`, test `pieces[0].length`, Response nhận `Uint8Array<ArrayBufferLike>`.
- **Nguyên nhân:** gói ZIP được kiểm tra ở cấu hình rút gọn, chưa dùng strict của course repository.
- **Sửa:** parse RGB thành 3 biến có kiểu number, kiểm hex hợp lệ; dùng Math.min/Math.max; non-null assertion chỉ tại dữ liệu test đã bảo đảm; copy Uint8Array khi tạo Response. Typecheck sạch.
- **Commit:** `ad385fc` (frontend) và `d756aa1` (API/test).

### B4-02. Staging sai cwd
- **Prompt:** commit từng bước.
- **Output sai:** `git add lab6/bonus/bonus4/...` khi cwd đã ở bonus4, Git báo pathspec không tồn tại.
- **Nguyên nhân:** quên điều chỉnh đường dẫn theo cwd.
- **Sửa:** stage từ repo root, chỉ chọn file Bonus 4; không amend/rewrite commit cũ.
- **Commit:** `c485f67` (thư viện).

### B4-03. Test kế thừa vô tình gọi Cloudinary thật sau khi thêm verifier
- **Prompt:** thêm server-side magic-byte enforcement.
- **Output sai:** test race cũ mong 200 nhưng nhận 400 khi verifier truy cập URL test trên Cloudinary.
- **Nguyên nhân:** test unit cũ chưa khai báo ranh giới network mới.
- **Sửa:** mock verifier chỉ trong suite unit kế thừa; thêm suite route `bonus4-posts.test.ts` dùng verifier thật + fetch fixture để chứng minh PNG 201, executable 415, URL ngoài kho 400 và retry không fetch lại.
- **Commit:** `d756aa1`; test bổ sung ở bước 4.

### B4-04. INP hiển thị 0 dù chưa có Event Timing sample
- **Prompt:** chụp cả hai chế độ dưới CPU 4x, không bịa số đo.
- **Output sai từ ZIP:** `worstMs=0` và UI hiển thị `0 ms` ngay cả khi không có event vượt ngưỡng quan sát 16ms.
- **Nguyên nhân:** nhầm thiếu mẫu với độ trễ chính xác bằng 0.
- **Sửa:** đếm sample, hiển thị `<16 ms (không có mẫu vượt ngưỡng)`; test dùng 16ms như cận trên, không báo là số đo chính xác. Đếm render sau commit bằng useEffect và hủy naive generator khi unmount.
- **Commit:** `ad385fc`.

### B4-05. Chạy Chromium quá nhiều worker khi các package khác đang kiểm tra
- **Prompt:** làm song song và chạy đủ verification.
- **Output sai:** Playwright dùng 5 worker trong khi các browser suite khác đang chạy, worker OOM và browser ERR_INSUFFICIENT_RESOURCES/Target crashed; đó không phải lỗi a11y của trang.
- **Nguyên nhân:** không điều phối tài nguyên máy trước benchmark.
- **Sửa:** dừng lượt lỗi, đặt workers=1 cho lượt cuối, đợi các suite khác kết thúc rồi chạy độc quyền Bonus 4/CPU4x. Không dùng ảnh hoặc số đo từ lượt lỗi.
- **Commit:** `ad385fc`.

### B4-06. Race giữa hủy stream và read() khi timeout tải ảnh
- **Prompt:** kiểm chứng verifier có timeout trên cả response body.
- **Output sai:** abort gọi reader.cancel khiến read() trả done trước Promise.reject, hàm soi bytes rỗng và trả 415 thay vì lỗi tải ảnh 400.
- **Nguyên nhân:** chỉ race read với abort promise, chưa kiểm signal sau khi read giải quyết.
- **Sửa:** signal.throwIfAborted ngay sau await read; test body treo timeout20ms phải trả400 và cancel đúng1lần. Thêm test ngắt body sau12byte khi server bỏ quaRange.
- **Commit:** `18200f0`.

### B4-07. Kế thừa lỗi offline đổi tài khoản và audit MCP
- **Prompt:** Bonus 4 cộng dồn trên Bonus 1–3.
- **Output sai kế thừa:** bản nháp A có thể dùng token B sau authswitch; audit CLI giữ exit0 khi có vi phạm; vòng Gemini có thể kết thúc thành công dù không có review hợp lệ.
- **Nguyên nhân:** các lỗi đã được tìm thấy khi rà soát song song nền Bonus 1–3.
- **Sửa:** áp patch owner-bound API/queue từ Bonus 3, thêm4unit và1browser regression (PNG fixture hợp lệ); áp auditCLI/Gemini fixes từ `736a7dc`/`e3ed026`, thêm các regression tests tương ứng.
- **Commit:** `cceb086` (owner-bound drafts), `bb0861f` (MCP/Gemini).

### B4-08. Benchmark ZIP quá nặng cho lượt CPU4x có thời hạn
- **Prompt:** chạy thực cả hai chế độ và chụp số đo, không bịa kết quả.
- **Output sai:** workload3000token với mỗi từ mộtDOMspan trong chế độ naive vẫn chưa xong sau60giây; 18testkhác qua nhưng INPtesttimeout.
- **Nguyên nhân:** benchmark adversarial quá lớn so với tài nguyên và timeout, chưa phân biệt render chữ với cập nhật thống kêclick.
- **Sửa:** cảhai mode cùng1000token; memoize HeavyText để clickcounter không tạo lại toàn bộDOMchữ; giữCPU4x và tiêu chíbatched<=200ms, rendersít hơnnaive. Không dùng số đo từ lượt3000token bịtimeout.
- **Commit:** `551f374`; đo CPU4x thành công: naive48ms/1000commit, batched32ms/678commit.
