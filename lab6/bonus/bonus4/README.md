# Lab 6 — Bonus 4: Security, Magic-Byte Sniffing & INP Hardening

Triển khai slide 39, cộng dồn trên nền Bonus 3 trong thư mục riêng `lab6/bonus/bonus4`. Gói `lab6-bonus4.zip` được nhập dưới dạng source. Các ảnh `bang-chung` trong ZIP là mẫu render log từ môi trường tác giả; không nhập và không dùng làm bằng chứng chạy trên máy này.

## Đối chiếu slide 39

| Yêu cầu | Triển khai | Kiểm chứng |
|---|---|---|
| Kiểm magic bytes, không chỉ tin MIME hoặc đuôi file | Browser `sniffFile`, server `verifyUploadedImage`, avatar kiểm buffer | JPEG/PNG/WebP hợp lệ; executable, SVG/HTML, URL ngoài kho bị từ chối |
| Kiểm lại direct upload trước khi ghi MongoDB | `POST /api/v2/posts` kiểm kho ảnh và UID rồi đọc tối đa 12 byte | Route thật nhận PNG 201, giả mạo 415, URL ngoài 400; retry trả bài cũ 200 và không fetch lại |
| CSP, HSTS preload, nosniff, CORS allowlist | API Helmet và `WEB_ORIGINS`; web `security-headers.ts` qua Vite preview | Unit tests và curl kiểm header, origin lạ, preflight |
| Token streaming tránh micro-setState | `createFrameBatcher`, `useTokenStream`, rAF và startTransition | 500 token trong một khung hình chỉ một update; giải mã UTF-8 qua ranh giới gói; hủy bằng AbortController |
| INP khi có stream dồn dập | `?inp-lab`, hai chế độ cùng 1.000 token, CPU 4× | Event Timing và số lần cập nhật thật; không bịa số 0 khi chưa có mẫu từ 16 ms |
| Vùng bấm 44×44, tương phản, focus, bàn phím, dark mode | `styles/a11y.css` | 19 cặp màu: chữ ≥4,5:1, UI/focus ≥3:1; axe sáng/tối, kích thước, Tab |

## Cài đặt và chạy kiểm tra

```powershell
npm ci
npm run typecheck
npm run lint
npm run test
npx playwright install chromium
npx playwright test
```

Playwright dùng cổng 4573 cho production preview và 4574 cho bản test thay Firebase bằng identity giả. Mặc định một worker để INP không tranh tài nguyên với các browser test khác. Cả `e2e/` từ ZIP và `tests/e2e/` kế thừa đều được đưa vào discovery. Khi đo hoặc chụp benchmark, không chạy browser suite khác cùng lúc.

Kết quả package ngày 24/12/2026: **typecheck/lint sạch, 125 Vitest, 19 Playwright**. Các test gồm 19 API security, 5 POST route/AI auth, 27 web unit và các phần kế thừa có regression tests. Fetch Cloudinary và identity Firebase trong unit tests được kiểm soát; chúng không phải bằng chứng dịch vụ cloud thật.

## Chạy với cấu hình thật

Tạo `.env` từ `.env.example` trong `apps/api` và `apps/web`, điền trên máy và không commit. API mặc định cổng 4000; Vite dev cổng 5173. API vẫn đọc `WEB_ORIGIN` cũ khi chưa có `WEB_ORIGINS`.

```env
WEB_ORIGINS=http://localhost:5173,http://localhost:4573,http://localhost:4574
GEMINI_API_KEY=
GEMINI_MODEL=gemini-flash-latest
```

Không có Gemini key: API trả `X-AI-Mode: demo`; chữ bắt đầu bằng `[Bản demo, chưa có GEMINI_API_KEY]`, UI có nhãn demo. Đây là HTTP stream thật từ generator demo, không phải kết quả gọi Gemini thật. Ngày 25/12/2026 đã chạy stream với Gemini thật (SDK phải dùng API `v1beta`). Chưa thử nên chưa thể chứng minh Google login, Cloudinary upload, Pusher realtime hay Sentry hoạt động dưới CSP với dịch vụ thật.

## Số đo INP đã ghi nhận

Cả hai chế độ cùng 1.000 token, chạy trên Chromium với CPU 4×:

| Lượt | Không gộp | Gộp rAF/startTransition |
|---|---|---|
| Chạy riêng benchmark | 48 ms, 1.000 lần cập nhật | 32 ms, 678 lần cập nhật |
| Chạy toàn bộ suite, một worker | 40 ms, 999 lần cập nhật | 40 ms, 648 lần cập nhật |

Batching giảm số lần cập nhật ở cả hai lượt. Không khẳng định latency luôn thấp hơn naive trong mọi lần đo. Tiêu chí đã kiểm là batched ≤200 ms và ít lần cập nhật hơn trên cùng workload. Lượt 3.000 token quá thời gian không được dùng làm bằng chứng. `HeavyText` được memoize để thay đổi thống kê click không dựng lại toàn bộ khung chữ.

## Ý nghĩa và giới hạn kiểm chứng

- Ảnh đi trực tiếp từ browser lên Cloudinary. Browser chỉ báo lỗi sớm; server kiểm 12 byte sau khi ảnh nằm ở URL Cloudinary và trước khi ghi bài. File bị từ chối vẫn có thể chiếm kho. Magic bytes không chứng minh toàn bộ file giải mã được và không thay thế decode/re-encode hay kiểm malware.
- Verifier chỉ nhận đúng HTTPS origin `res.cloudinary.com`, đường dẫn `image/upload`, không credentials trong URL và không redirect. Nó hủy body sau 12 byte và có timeout cho cả fetch lẫn response body. Route kiểm thêm namespace và ownership. Retry có `clientRequestId` đã lưu trả bài cũ trước khi đọc ảnh lại.
- HSTS chỉ được browser áp dụng trên HTTPS. Header `preload` thể hiện cấu hình yêu cầu, không chứng minh domain đã được đăng ký vào preload list. Lượt local HTTP chỉ chứng minh header hiện diện.
- Event Timing trong phòng thử là độ trễ của button interaction tại máy. Nếu không có event vượt ngưỡng quan sát 16 ms, UI hiện cận trên `<16 ms`, không phải số 0 chính xác. Đây không phải số liệu field INP của toàn bộ người dùng.
- Axe, kích thước target và focus tests kiểm các view được chạy; chúng không phải chứng nhận pháp lý EAA cho toàn bộ sản phẩm. Mức 44×44 trong bài là yêu cầu cụ thể của slide 39.
- Ảnh minh chứng chỉ lưu trên máy (`screenshots/`, bị gitignore), mỗi file một màn hình, không ghép, không chèn chữ.

## Ảnh và kiểm tra trên máy

| File | Nội dung | Cách chụp |
|---|---|---|
| `01-typecheck-lint-test-e2e.png` | typecheck, lint, Vitest, Playwright | cửa sổ terminal |
| `02-headers-cors.png` | header bảo mật; origin lạ bị 403 | cửa sổ terminal, API chạy thật |
| `03-mongo-byte-checks.png` | 201 / 200 khi gửi lại / 415 với MongoDB 8 thật | cửa sổ terminal |
| `04`–`09` | chặn file giả, stream AI (hình 05 gọi Gemini thật), viền focus, giao diện tối, INP hai chế độ | `npm run evidence` |

`npm run test:integration` cần MongoDB replica set ở `127.0.0.1:57017` (`lab6/bonus/bonus2/compose.yaml`). Trong test này và trong `npm run evidence`, đăng nhập Firebase và phản hồi Cloudinary là giả lập.

Trên Windows với Node 24.15.0, khi máy thiếu RAM, tiến trình con đôi lúc thoát với mã `3221226505` và làm `runAudit.test.ts` hoặc một test Playwright fail; chạy lại thì qua. CI chạy trên Linux.

## Các bản sửa kế thừa

Offline draft được ràng buộc với owner xuyên suốt xin chữ ký, upload và post; đổi tài khoản không dùng token người mới để phát bài người cũ. MCP HTTP chỉ có công cụ đọc. Audit CLI thất bại khi có WCAG violation, thiếu LCP/INP hoặc vượt ngưỡng. Gemini báo lỗi khi hết budget mà không có review hợp lệ. Ngữ cảnh lỗi và hash commit sửa nằm trong `AI_FAILURE_AUDIT.md`.

Nguồn đã đối chiếu: [Helmet HSTS](https://github.com/helmetjs/helmet/blob/main/middlewares/strict-transport-security/README.md), [PerformanceObserver/Event Timing](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver/observe), [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
