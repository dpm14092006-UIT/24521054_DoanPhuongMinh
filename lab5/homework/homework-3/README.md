# HW3 · Chat realtime & Deploy (Lab 5)

Nối tiếp HW2 (Telemetry Reels + WebMCP). Thêm đăng nhập Google bằng Firebase, 2 phòng chat realtime (MongoDB Change Stream → Pusher), giao diện chat dùng Container Query và hướng dẫn deploy lên Render.

## Kiến trúc

```
Trình duyệt ──POST + Bearer <Firebase ID token>──▶ Express (verifyFirebaseToken → Zod → Message.create)
                                                        │
                                                MongoDB Atlas (replica set)
                                                        │ Change Stream ($match insert, resumeAfter)
                                                        ▼
Trình duyệt ◀──WebSocket (pusher-js, room-<roomId>)── Pusher Channels ◀── pusher.trigger('new-message')
```

## Khác biệt so với slide (đã sửa)

| Slide / code cũ | Bài này |
|---|---|
| `firebase.initializeApp`, `firebase.auth()` (namespaced) | `initializeApp`, `getAuth` từ `firebase/app`, `firebase/auth` |
| `import admin from 'firebase-admin'` | `firebase-admin/app` + `firebase-admin/auth` |
| Route POST tự gọi `pusher.trigger` | Chỉ Change Stream phát tin, có `resumeAfter` + backoff |
| `useEffect(..., [messages])` mở lại socket mỗi tin (slide 16) | Dependency `[roomId, dispatch]`, cleanup đầy đủ |
| Tin trùng khi nhận cả từ POST và Pusher | `mergeMessages` bỏ trùng theo `_id` |
| `senderUid` lấy từ body | Lấy từ token; body `.strict()` → 400 |
| Media query theo màn hình | `@container chatWorkspace (max-width: 600px)` |

## Chạy cục bộ

```bash
cd server && cp .env.example .env   # điền MongoDB Atlas, Firebase Admin, Pusher
npm install && npm run seed && npm run dev
cd ../client && cp .env.example .env  # điền VITE_FIREBASE_*, VITE_PUSHER_KEY/CLUSTER
npm install && npm run dev
```

Cần MongoDB **replica set** (Atlas có sẵn) vì Change Stream không chạy trên mongod đơn lẻ.

### Biến môi trường

| server/.env (bí mật) | client/.env (công khai, có `VITE_`) |
|---|---|
| `MONGODB_URI`, `PORT`, `CLIENT_ORIGIN` (nhiều origin cách dấu phẩy) | `VITE_API_URL` |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | `VITE_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` |
| `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` | `VITE_PUSHER_KEY`, `VITE_PUSHER_CLUSTER` |

`PUSHER_SECRET` và `FIREBASE_PRIVATE_KEY` **không bao giờ** có tiền tố `VITE_`. `PUSHER_HOST/PORT` và `VITE_PUSHER_HOST/PORT` là tuỳ chọn, chỉ dùng khi test với server tương thích Pusher (vd. Soketi); bỏ trống khi deploy.

## API

| Method | Đường dẫn | Auth | Kết quả |
|---|---|---|---|
| GET | `/api/v2/rooms` | – | 2 phòng `appeal-hub`, `hen-ho` |
| GET | `/api/v2/rooms/:roomId/messages` | – | 50 tin gần nhất (cũ → mới), phòng sai → 404 |
| POST | `/api/v2/rooms/:roomId/messages` | Bearer ID token | 201; thiếu/sai/hết hạn token 401; body sai 400; phòng sai 404 |

## Kết quả test cục bộ (11/12/2026)

Chạy với MongoDB replica set trong bộ nhớ, Firebase Auth emulator (token không chữ ký) và một server giả theo giao thức Pusher:

- POST không token / token rác / token hết hạn → **401 / 401 / 401**; token hợp lệ → **201**; thêm `senderUid` → **400**; text rỗng → **400**; phòng không tồn tại → **404**.
- Change Stream bắt insert và gọi `trigger room-appeal-hub new-message`.
- Trình duyệt: gửi **20 tin** từ 2 người → cả 20 hiện realtime, số WebSocket đang mở luôn **1**. Đổi phòng: đóng 1, mở 1. Rời màn Chat: còn **0** (không rò rỉ).
- Khung rộng 1100px: 2 cột; hẹp 420px: nút ☰ hiện (`aria-expanded="false"`), bấm → danh sách phòng mở (`"true"`).
- `role="log"` + `aria-live="polite"`; nút ☰, nút gửi, nút phòng cao ≥ 44px.
- Chưa đăng nhập: đọc được, ô gửi thay bằng "Đăng nhập để gửi tin nhắn".

Chưa test: đăng nhập Google thật bằng popup và Pusher thật (cần tài khoản của sinh viên).

## Deploy lên Render

1. **Backend – Web Service**: Root `lab5/homework/homework-3/server`, Build `npm install`, Start `npm start`. Thêm toàn bộ biến của `server/.env` ở tab Environment (dán `FIREBASE_PRIVATE_KEY` giữ nguyên `\n`). `CLIENT_ORIGIN` = link frontend Render.
2. **Frontend – Static Site**: Root `lab5/homework/homework-3/client`, Build `npm install && npm run build`, Publish `dist`. Biến `VITE_*`, trong đó `VITE_API_URL` = link backend. Thêm Rewrite `/*` → `/index.html`.
3. **Firebase Console** → Authentication → Settings → Authorized domains: thêm `<ten-app>.onrender.com`.
4. **MongoDB Atlas** → Network Access: cho phép IP của Render (hoặc `0.0.0.0/0` khi demo).
5. Free tier Render ngủ sau ~15 phút: lần đầu mở có thể chậm ~50 giây.

## Kiểm tra secret

```bash
git log --all --oneline -- "*.env" "*firebase-adminsdk*.json"   # phải rỗng
grep -rnE "firebase\.initializeApp|firebase\.auth\(|import admin|PUSHER_SECRET|PRIVATE_KEY" client/src   # phải rỗng
```
