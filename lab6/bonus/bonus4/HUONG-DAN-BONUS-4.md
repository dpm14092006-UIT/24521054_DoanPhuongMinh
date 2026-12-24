> Hướng dẫn gốc từ ZIP. Các ảnh bang-chung trong ZIP là mẫu render log từ môi trường tác giả; không nhập và không dùng làm minh chứng chạy trên máy này. Xem README cho trạng thái kiểm chứng hiện tại.

# Bonus 4 (slide 39): Bảo mật, soi chữ ký byte và chống giật INP

Gói này làm đủ 4 việc của slide 39:

1. **Soi chữ ký byte (magic bytes):** chỉ nhận ảnh JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF....WEBP`, không tin `file.type` hay đuôi file.
2. **Header bảo mật chặt:** CSP, HSTS preload, `nosniff`, CORS theo danh sách, mà Firebase, Cloudinary, Pusher, Sentry vẫn chạy.
3. **Chữ AI chạy dần không làm giật:** gộp token theo khung hình bằng `requestAnimationFrame` + `startTransition`.
4. **WCAG 2.2 AA:** vùng bấm 44x44, tương phản >= 4.5:1, vòng focus rõ, không kẹt bàn phím, thêm giao diện tối.

Dùng trên dự án Lab 6 đã có Bonus 2 và 3. Mọi key trong hướng dẫn là **giá trị giả**, bạn thay bằng của bạn.

## Soi chữ ký byte nằm ở đâu, chặn được tới đâu (đọc trước)

Ở Lab 6, ảnh đi **thẳng từ trình duyệt lên Cloudinary**, API không cầm được file lúc tải lên. Nên Bonus 4 soi ở 2 chỗ:

- **Trên trình duyệt** (`apps/web/src/lib/fileSignature.ts`): đọc 12 byte đầu trước khi xin chữ ký upload, sai thì báo lỗi ngay. Chỗ này **chỉ để báo sớm cho người dùng**, ai biết sửa code trình duyệt là vượt qua được.
- **Trên server, trước khi lưu bài** (`apps/api/src/security/verifyUploadedImage.ts`): API tự tải 12 byte đầu của đúng ảnh đang nằm trên Cloudinary (header `Range: bytes=0-11`) rồi soi. Sai thì trả **415** và **không lưu bài**. Đây là lớp bảo vệ thật.

Giới hạn cần nói rõ khi nộp bài:

- File giả mạo **đã nằm trên Cloudinary** rồi mới bị chặn ở bước lưu bài. Nó không lên feed, nhưng vẫn chiếm chỗ trong kho cho tới khi bạn xoá. Thực tế Cloudinary cũng tự từ chối file không phải ảnh vì `allowed_formats` mà bạn đặt ở HW1, nên đây là lớp thứ hai.
- Soi chữ ký byte chỉ xem phần đầu file. File "lai" vừa là ảnh hợp lệ vừa nhét thêm dữ liệu phía sau vẫn qua. Muốn chặn hẳn phải giải mã và vẽ lại ảnh (Cloudinary làm việc này khi bạn dùng ảnh đã biến đổi).
- Route ảnh đại diện qua `imageGuard.ts` của HW1 giữ nguyên, nó vốn đã soi chữ ký byte.

## Trong gói có gì

| File | Việc |
|---|---|
| `apps/api/src/security/fileSignature.ts` | Bảng chữ ký byte, hàm `assertRealImage` (trả 415) |
| `apps/api/src/security/verifyUploadedImage.ts` | Tải 12 byte đầu ảnh trên Cloudinary và soi, chặn gọi ra địa chỉ khác (chống SSRF) |
| `apps/api/src/security/httpHeaders.ts` | Helmet (CSP, HSTS preload, nosniff...) và CORS theo danh sách `WEB_ORIGINS` |
| `apps/api/src/lib/aiCaption.ts` | Nguồn chữ AI dạng stream: Gemini nếu có key, không có thì chữ mẫu có ghi rõ "Bản demo" |
| `apps/api/src/routes/ai.ts` | `POST /api/v2/ai/caption`, cần đăng nhập, giới hạn 5 lần/phút |
| `apps/api/test/bonus4-security.test.ts` | 16 unit test phía API |
| `apps/web/security-headers.ts` | CSP và header cho trang web khi `npm run preview` |
| `apps/web/src/lib/fileSignature.ts` | Soi chữ ký byte trên trình duyệt |
| `apps/web/src/lib/frameBatcher.ts` | Gom token, mỗi khung hình chỉ cập nhật 1 lần |
| `apps/web/src/lib/readText.ts` | Đọc stream chữ, không vỡ dấu tiếng Việt khi gói mạng cắt đôi chữ |
| `apps/web/src/lib/aiApi.ts` | Gọi API stream kèm token Firebase |
| `apps/web/src/lib/contrast.ts` | Công thức tương phản WCAG, dùng trong test |
| `apps/web/src/hooks/useTokenStream.ts` | Hook nhận token: gộp rAF + `startTransition`, có nút Dừng |
| `apps/web/src/components/AiCaptionHelper.tsx` | Khung "Gợi ý chú thích bằng AI" |
| `apps/web/src/components/InpStreamLab.tsx` | Phòng thử INP (mở bằng `?inp-lab`), so sánh không gộp và có gộp |
| `apps/web/src/styles/a11y.css` | 44x44, vòng focus, giảm chuyển động, giao diện tối đạt tương phản |
| `apps/web/test/bonus4-web.test.ts` | 27 unit test phía web (gồm 19 cặp màu) |
| `e2e/bonus4-a11y.spec.ts`, `e2e/bonus4-inp.spec.ts` | Test trên trình duyệt thật: axe WCAG 2.2, 44x44, Tab, INP |
| `bang-chung/` | 10 ảnh bằng chứng mình đã chạy thật (xem cuối file) |

## Bước 1: Cài thư viện

Ở thư mục gốc dự án:

```bash
npm i -w apps/api helmet @google/genai
```

Chép các thư mục `apps/` và `e2e/` trong gói vào dự án (gộp vào, không có file cũ nào bị đè).

## Bước 2: Sửa các file cũ

### 2.1 `apps/api/src/app.ts`

Thêm 2 dòng import cạnh các import cũ:

```ts
import { aiRouter } from './routes/ai';
import { corsAllowlist, securityHeaders } from './security/httpHeaders';
```

Thay dòng:

```ts
app.use(cors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173' }));
```

bằng:

```ts
app.disable('x-powered-by');
app.use(securityHeaders());
app.use(corsAllowlist());
```

Xoá dòng `import cors from 'cors';` vì không dùng nữa. Thêm route AI ngay dưới dòng `app.use('/api/v2/moderation', ...)`:

```ts
app.use('/api/v2/ai', aiRouter);
```

Giữ nguyên hàm `onError`. Nó đọc `err.status` nên CORS lạ ra 403, file giả ra 415.

### 2.2 `apps/api/src/routes/posts.ts`

Thêm import:

```ts
import { verifyUploadedImage } from '../security/verifyUploadedImage';
```

Ngay **sau** đoạn kiểm `okPath` (đoạn trả 400 'mediaUrl không thuộc kho ảnh của bạn') và **trước** dòng `findOne`, thêm:

```ts
await verifyUploadedImage(body.mediaUrl); // Bonus 4: soi chữ ký byte của ảnh trên Cloudinary
```

### 2.3 `apps/api/.env` và `.env.example`

```env
# Nhiều origin cách nhau bằng dấu phẩy (thay cho WEB_ORIGIN cũ, vẫn đọc WEB_ORIGIN nếu chưa đổi)
WEB_ORIGINS=http://localhost:5173,http://localhost:4173
# Để trống thì khung AI chạy chế độ demo
GEMINI_API_KEY=
GEMINI_MODEL=gemini-flash-latest
```

Khi deploy, thêm địa chỉ web thật vào `WEB_ORIGINS`, ví dụ `https://evidence-feed-demo.vercel.app`.

### 2.4 `apps/web/src/lib/api.ts`

Thêm import:

```ts
import { sniffFile } from './fileSignature';
```

Trong `uploadImage`, thay dòng:

```ts
const signed = SignSchema.parse(await authedPost('/api/v2/media/sign', { mimeType: file.type, size: file.size }));
```

bằng:

```ts
const realMime = await sniffFile(file); // Bonus 4: đọc 12 byte đầu, không tin file.type
if (!realMime) throw new Error('File không phải ảnh JPEG/PNG/WebP thật');
const signed = SignSchema.parse(await authedPost('/api/v2/media/sign', { mimeType: realMime, size: file.size }));
```

### 2.5 `apps/web/src/main.tsx`

Ngay dưới dòng import CSS cũ (`import './index.css';`), thêm:

```ts
import './styles/a11y.css';
```

### 2.6 `apps/web/src/App.tsx`

Thêm import:

```tsx
import { AiCaptionHelper } from './components/AiCaptionHelper';
import { InpStreamLab } from './components/InpStreamLab';
```

Trong `<main>`, ngay dưới form gửi minh chứng, thêm:

```tsx
<AiCaptionHelper user={user} />
{new URLSearchParams(location.search).has('inp-lab') && <InpStreamLab />}
```

`user` là biến người dùng Firebase mà App của bạn đang có. Nếu biến tên khác, dùng đúng tên đó.

### 2.7 `apps/web/vite.config.ts`

Thêm import:

```ts
import { previewSecurityHeaders } from './security-headers';
```

Trong `defineConfig({...})`, thêm khoá `preview` (nếu đã có `preview` thì chỉ thêm dòng `headers`):

```ts
preview: { headers: previewSecurityHeaders() },
```

Nếu `tsconfig.node.json` của web có mục `include`, thêm `"security-headers.ts"` vào đó.

## Bước 3: Test từng bước

📸 nghĩa là chụp màn hình để nộp. Ô "Ảnh mẫu" cho biết mình đã chụp sẵn trong `bang-chung/` hay bạn phải tự chụp trên máy mình.

### Test 1: Kiểm tra kiểu

```bash
npm run typecheck
```

✅ Không có dòng `error TS`. 📸 Ảnh mẫu: `bang-chung/test-01-typecheck.png`

### Test 2: Unit test phía API

```bash
npx vitest run apps/api/test/bonus4-security.test.ts --reporter=verbose
```

✅ `16 passed`: nhận đúng JPEG/PNG/WebP, chặn .exe đổi tên, chặn URL ngoài Cloudinary, đủ header, CORS lạ bị 403. 📸 Ảnh mẫu: `bang-chung/test-02-unit-test-api.png`

### Test 3: Unit test phía web

```bash
npx vitest run apps/web/test/bonus4-web.test.ts --reporter=verbose
```

✅ `27 passed`, trong đó 19 cặp màu đạt tương phản. 📸 Ảnh mẫu: `bang-chung/test-03-unit-test-web.png`

### Test 4: Header bảo mật của API

Chạy API (`npm run dev -w apps/api`), mở cửa sổ terminal khác:

```bash
curl -sI -H "Origin: http://localhost:5173" http://localhost:3000/api/health
```

✅ Có `Content-Security-Policy: default-src 'none'...`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Access-Control-Allow-Origin: http://localhost:5173`. Không còn `X-Powered-By: Express`. 📸 Ảnh mẫu: `bang-chung/test-04-header-api.png`

Trên Windows PowerShell dùng `curl.exe` thay cho `curl`.

### Test 5: CORS chặn trang lạ

```bash
curl -si -H "Origin: https://evil.example" http://localhost:3000/api/health
```

✅ `HTTP/1.1 403 Forbidden`, không có dòng `Access-Control-Allow-Origin`. 📸 Ảnh mẫu: `bang-chung/test-05-cors-chan-origin-la.png`

### Test 6: CORS cho web thật đi qua (preflight)

```bash
curl -si -X OPTIONS http://localhost:3000/api/v2/posts -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: authorization,content-type"
```

✅ `204 No Content`, có `Access-Control-Allow-Headers: Content-Type,Authorization`. 📸 Ảnh mẫu: `bang-chung/test-06-cors-preflight.png`

### Test 7: Chặn file giả mạo ảnh

Tạo file giả: lấy một file `.exe` hay `.pdf` bất kỳ, đổi tên thành `gia-mao.png`.

**7a. Trên web (lớp báo sớm):** đăng nhập, chọn `gia-mao.png` trong form gửi minh chứng, bấm Đăng bài.
✅ Hiện lỗi đỏ "File không phải ảnh JPEG/PNG/WebP thật". Tab Network của DevTools **không có** request `media/sign`. 📸 Bạn tự chụp (cần Firebase thật).

**7b. Ảnh thật vẫn đăng được:** chọn một ảnh JPG thật, đăng bài.
✅ Bài lên feed như trước. Terminal API không có dòng `[magic-bytes] từ chối`. 📸 Bạn tự chụp (cần Firebase, Cloudinary, Mongo thật).

**7c. Lớp server:** mình đã chạy đúng route `POST /api/v2/posts` với Cloudinary giả lập bằng file trên máy: ảnh PNG thật ra 201, file `.exe` đổi tên `.png` ra 415, URL ngoài Cloudinary ra 400. 📸 Ảnh mẫu: `bang-chung/test-07-chan-file-gia-mao.png`. Trên máy bạn, chứng minh lớp này bằng Test 2 (phần 2 của test).

### Test 8: Header bảo mật của trang web

```bash
npm run build -w apps/web
npm run preview -w apps/web
curl -sI http://localhost:4173/
```

✅ Có `Content-Security-Policy` chứa `res.cloudinary.com`, `identitytoolkit.googleapis.com`, `ws-ap1.pusher.com` (theo cluster của bạn), máy chủ Sentry của bạn, và không có `unsafe-inline`. Có `Cross-Origin-Opener-Policy: same-origin-allow-popups`. 📸 Ảnh mẫu: `bang-chung/test-08-header-web-preview.png` (ảnh mẫu dùng `.env` giả nên tên miền là `demo-lab6`, `o000000`).

### Test 9: CSP không làm hỏng dịch vụ nào

Mở `http://localhost:4173`, mở DevTools tab **Console**, rồi lần lượt: đăng nhập Google, đăng một ảnh, mở thêm tab thứ hai để thấy bài mới hiện qua Pusher.
✅ Console **không có** dòng `Refused to ... because it violates the following Content Security Policy`. Đăng nhập, upload, realtime đều chạy. Tab Network thấy request Sentry trả 200 (nếu bạn có DSN). 📸 Bạn tự chụp Console sạch.

Nếu Console báo chặn một địa chỉ, thêm đúng địa chỉ đó vào chỗ tương ứng trong `apps/web/security-headers.ts` (bảng lỗi bên dưới).

### Test 10: API stream chữ AI

Chưa có `GEMINI_API_KEY` thì API chạy chế độ demo. Lấy token: đăng nhập web, mở Console, gõ `await (await import('/src/lib/firebase.ts')).auth.currentUser.getIdToken()` (chạy trên `npm run dev`), chép chuỗi token.

```bash
curl -sN -X POST http://localhost:3000/api/v2/ai/caption -H "Authorization: Bearer <TOKEN_CUA_BAN>" -H "Content-Type: application/json" -d "{\"draft\":\"Anh cong truong luc 9 gio\"}" -D -
```

✅ Có `X-AI-Mode: demo` (hoặc `gemini` nếu có key), `Transfer-Encoding: chunked`, chữ hiện dần chứ không hiện một cục. 📸 Ảnh mẫu (chế độ demo, đăng nhập giả lập): `bang-chung/test-09-ai-stream-demo.png` và `bang-chung/test-10-ai-stream-so-goi.png` (352 gói trong 1,6 giây, cho thấy token đến rất dồn dập).

### Test 11: Khung gợi ý AI trên web

Trang chủ, khung "Gợi ý chú thích bằng AI": gõ ghi chú, bấm **Gợi ý**, lúc chữ đang chạy bấm **Dừng**, rồi bấm Gợi ý lần nữa và để chạy hết, bấm **Sao chép**.
✅ Chữ chạy mượt, Dừng thì ngưng ngay, chế độ demo có nhãn "Chế độ demo: API chưa có GEMINI_API_KEY". 📸 Bạn tự chụp.

### Test 12: Phòng thử INP (phần chính của mục 3 slide 39)

Mở `http://localhost:5173/?inp-lab`. Mở DevTools > Performance > bật **CPU: 4x slowdown**.

1. Chọn "Không gộp: setState cho từng token", bấm **Bắt đầu stream**, rồi bấm **Bấm thử** liên tục 10 lần trong lúc chữ chạy. Ghi lại "Độ trễ bấm lớn nhất" và "Số lần vẽ lại".
2. Bấm F5, chọn "Gộp theo khung hình", làm lại y như trên.

✅ Cách gộp có số lần vẽ lại ít hơn hẳn cách không gộp, và độ trễ bấm <= 200 ms. Cách không gộp thường cao hơn nhiều. Mình chưa chạy được phần này trên trình duyệt, nên con số cụ thể bạn đọc trên máy mình. 📸 Bạn tự chụp 2 ảnh, mỗi chế độ một ảnh. Có thể chụp thêm ô **Interactions** của tab Performance.

Hoặc chạy tự động (cần Chromium của Playwright):

```bash
BONUS4_URL=http://localhost:4173 npx playwright test e2e/bonus4-inp.spec.ts
```

✅ `1 passed`, dòng `[INP] không gộp: ... | gộp: ...` in ra 2 con số.

### Test 13: Bàn phím và vòng focus

Ở trang chủ, chỉ dùng phím **Tab** và **Shift+Tab** đi qua mọi nút, ô nhập.
✅ Phần tử nào đang được chọn cũng có viền cam dày 3px, trên thanh tiêu đề xanh là viền cam nhạt. Tab tới cuối trang thì đi tiếp ra thanh địa chỉ, không bị nhốt trong khung nào. 📸 Bạn tự chụp 1 ảnh có vòng focus trên nút "Gợi ý".

### Test 14: axe WCAG 2.2 và vùng bấm 44x44

Bật preview (Test 8), rồi:

```bash
BONUS4_URL=http://localhost:4173 npx playwright test e2e/bonus4-a11y.spec.ts
```

✅ `4 passed`: axe không có lỗi ở giao diện sáng và tối, không có nút nào nhỏ hơn 44x44, Tab không bị kẹt. 📸 Bạn tự chụp.

Nếu có test đỏ, log ghi tên quy tắc axe (ví dụ `color-contrast`) hoặc chữ trên nút bị nhỏ. Gửi mình đoạn log đó để sửa đúng chỗ.

Kiểm thêm bằng Lighthouse: DevTools > Lighthouse > chọn Accessibility > Analyze. ✅ Điểm Accessibility 100 hoặc gần 100. 📸 Bạn tự chụp.

### Test 15: Giao diện tối

DevTools > bấm 3 chấm > More tools > **Rendering** > "Emulate CSS media feature prefers-color-scheme" > dark.
✅ Nền tối, chữ sáng dễ đọc, vòng focus vẫn thấy rõ. 📸 Bạn tự chụp.

## Nếu gặp lỗi

| Lỗi | Cách xử lý |
|---|---|
| `Cannot find module 'helmet'` | Chạy lại Bước 1 |
| `npm i` báo `Cannot read properties of null (reading 'edgesOut')` | Lỗi của npm với vitest 4, chạy `npm install --legacy-peer-deps` |
| Web gọi API bị lỗi CORS, API trả 403 | Thêm đúng origin của web vào `WEB_ORIGINS` trong `apps/api/.env`, không có dấu `/` cuối |
| Đăng bài báo 415 với ảnh thật | Ảnh có thể là HEIC đổi đuôi .jpg (iPhone). Xuất lại ảnh sang JPG thật |
| Đăng bài báo 400 "Không đọc được ảnh vừa tải lên" | Máy chạy API không ra được `res.cloudinary.com` (mạng, tường lửa). Thử lại hoặc kiểm tra mạng |
| Console báo CSP chặn `firebaseapp.com` khi đăng nhập | `VITE_FIREBASE_AUTH_DOMAIN` trong `apps/web/.env` phải đúng tên miền Firebase của bạn |
| Console báo CSP chặn Pusher | `VITE_PUSHER_CLUSTER` phải đúng cluster (ví dụ `ap1`) |
| Console báo CSP chặn Sentry | Kiểm tra `VITE_SENTRY_DSN`. Nếu DSN trống, CSP mở chung `*.ingest.sentry.io` |
| Console báo `Refused to apply inline style` | Code của bạn có `style={{...}}`. Chuyển sang class CSS (cách đúng), hoặc thêm `'style-src-attr': ["'unsafe-inline'"]` vào CSP |
| API khác tên miền với web khi deploy | Đặt `VITE_API_ORIGIN=https://ten-api-cua-ban.onrender.com` để CSP cho phép gọi |
| Khung AI báo "Máy chủ trả về lỗi 429" | Bị giới hạn 5 lần/phút, chờ 1 phút |
| Khung AI báo lỗi khi có `GEMINI_API_KEY` | Đặt `GEMINI_MODEL=gemini-flash-latest` như Bonus 3, kiểm tra key còn hạn |
| `Executable doesn't exist` khi chạy e2e | `npx playwright install chromium` |
| Vitest không tìm thấy file test | `vitest.config` của bạn có `include` riêng: thêm `apps/*/test/**/*.test.ts` vào đó |

## Ảnh bằng chứng trong `bang-chung/`

Mình chạy thật trong máy thử của mình ngày 24/12/2026, mỗi test một ảnh PNG, kèm file `.txt` cùng tên là log gốc chưa sửa. Ảnh là log terminal được vẽ ra hình, không phải ảnh dựng.

| Ảnh | Chạy với gì |
|---|---|
| `test-01-typecheck.png` | Code Bonus 4 thật, phần code cũ của bạn thay bằng bản rút gọn để biên dịch |
| `test-02-unit-test-api.png` | Code thật, fetch Cloudinary giả lập trong test |
| `test-03-unit-test-web.png` | Code thật, chạy trong Node |
| `test-04-header-api.png`, `test-05-...`, `test-06-...` | API chạy thật bằng tsx, đăng nhập Firebase giả lập |
| `test-07-chan-file-gia-mao.png` | Route đăng bài thật, Cloudinary GIẢ LẬP bằng file trên máy, không có Mongo |
| `test-08-header-web-preview.png` | `vite build` + `vite preview` thật, `.env` giá trị giả |
| `test-09-...`, `test-10-...` | API stream thật, chế độ demo (không gọi Gemini), đăng nhập giả lập |

Máy thử không có trình duyệt và không có tài khoản Firebase, Cloudinary, Mongo, Gemini của bạn, nên các ảnh ở Test 7a, 7b, 9, 11, 12, 13, 14, 15 bạn tự chụp trên máy mình.

## Đối chiếu slide 39

Mục 1 (magic bytes, không tin mimetype): `fileSignature.ts` hai phía và `verifyUploadedImage.ts`, Test 2, 7. Mục 2 (CSP, HSTS preload, nosniff, CORS allowlist trên Express 5, không hỏng Firebase/Cloudinary/Pusher/Sentry): `httpHeaders.ts`, `security-headers.ts`, Test 4, 5, 6, 8, 9. Mục 3 (token streaming gộp bằng requestAnimationFrame/startTransition, INP tốt): `frameBatcher.ts`, `useTokenStream.ts`, `InpStreamLab.tsx`, Test 10, 11, 12. Mục 4 (WCAG 2.2 AA: 44x44, tương phản 4.5:1, focus-visible, không kẹt bàn phím): `a11y.css`, Test 3, 13, 14, 15.
