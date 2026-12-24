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

## 13. Audit của fork/manual không chặn regression (24/12/2026)
- **Prompt:** rà soát tiếp Bonus 1–3 trong khi triển khai Bonus 4, bám slide 38 và commit từng bước.
- **Output sai:** `runAudit.ts` ghi `findings.json` rồi thoát 0 ngay cả khi WCAG có lỗi hoặc LCP/INP thiếu/vượt ngưỡng; job review giữ secret lại bị bỏ qua với fork và workflow_dispatch.
- **Nguyên nhân:** chỉ đặt quality gate ở job review có quyền đăng comment, bỏ sót các lượt audit không có job này.
- **Sửa:** audit CLI tự trả 1 sau khi lưu đầy đủ findings khi browser regression. Workflow xác nhận schema findings, giữ artifact và vẫn chạy review cùng repo khi audit báo regression; lỗi setup không có findings hợp lệ thì không đăng comment.
- **Kiểm chứng:** hai test CLI chạy MCP HTTP và Chromium thật: trang thiếu label trả 1 nhưng giữ findings, preview không kết nối được trả 1 và không tạo findings; typecheck/lint và pipeline được chạy lại.
- **Commit:** `736a7dc`.

## 14. Gemini hết lượt vẫn bị xem là review hoàn thành (24/12/2026)
- **Prompt:** rà soát Bonus 3 song song khi hoàn thiện Bonus 4, giữ check CI đúng với kết quả thực tế.
- **Output sai:** `return 'Dừng: Gemini gọi công cụ quá nhiều lượt.'` trả chuỗi bình thường; vòng `round < MAX_ROUNDS` bỏ qua câu trả lời nhận được sau lượt gọi công cụ cuối; `turn.output_text ?? ''` còn cho phép nội dung review rỗng.
- **Nguyên nhân:** chưa phân biệt câu trả lời hoàn chỉnh với trạng thái dừng do hết ngân sách hoặc thiếu output.
- **Sửa:** kiểm tra câu trả lời sau đủ năm lượt công cụ, chỉ trả review có nội dung. Nếu vẫn yêu cầu gọi công cụ hoặc không có review text thì ném GeminiReviewError để prReview đặt check lỗi.
- **Kiểm chứng:** test Interactions giả lập xác nhận câu trả lời sau lượt năm được nhận, lượt công cụ thứ sáu không chạy, output thiếu/rỗng/chỉ khoảng trắng đều bị từ chối. Không tuyên bố Gemini thật đã chạy khi chưa có key.
- **Commit:** `fix(lab6-bonus-3): reject incomplete Gemini reviews at the tool budget boundary` (hash được ghi ở bản tổng kết tiếp theo).

## Kiểm tra bổ sung: bản nháp bị gửi sau khi đổi tài khoản (24/12/2026)
- **Prompt:** kiểm tra và hoàn thiện Bonus 1–4, giữ commit từng bước.
- **Output sai:** flush nạp drafts của UID A, nhưng `authedPost` đọc `auth.currentUser` mới ở từng request. Đổi sang B giữa các await có thể dùng token B cho bản nháp A.
- **Nguyên nhân:** quyền sở hữu bản nháp không được ràng buộc xuyên suốt sign/upload/post; cleanup effect không hủy vòng flush cũ.
- **Sửa:** bắt buộc draft.uid ở mỗi request, giữ đối tượng user khi lấy token, kiểm lại sau await và trước upload; flush dừng khi UID thay đổi và không xóa bản nháp cũ. Busy được tách theo UID để tài khoản mới không bị khóa bởi vòng cũ.
- **Kiểm chứng:** 4 unit regression cho đổi tài khoản trước sign, trong lúc lấy token, sau upload và luồng đúng; browser đổi u1→u2 giữa flush rồi quay lại u1 gửi đúng 1 bài đã qua ở Bonus 3. Pipeline từng package được chạy trước khi hoàn tất bài.
- **Commit:** hash của commit `fix(lab6-bonus): bind offline draft submissions to their original account` được ghi ở commit tài liệu kế tiếp.
