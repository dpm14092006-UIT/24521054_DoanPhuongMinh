# AI Failure Audit · HW3

## Lỗi 1 – Firebase Admin v14 ở chế độ emulator vẫn gọi mạng (gặp thật khi test)
- **AI giả định:** đặt `FIREBASE_AUTH_EMULATOR_HOST` thì `verifyIdToken` chỉ giải mã token không chữ ký, không cần server nào.
- **Thực tế:** `firebase-admin@14` gọi tới emulator để tra user → `app/network-error ECONNREFUSED 127.0.0.1:9099`, route trả 401 dù token đúng.
- **Sửa:** khi test cục bộ chạy Firebase Auth Emulator (hoặc server giả trả `accounts:lookup`). Code production không đổi.

## Lỗi 2 – Đếm WebSocket trong dev ra 2 lần mở
- **Quan sát:** vào màn Chat ở chế độ dev thấy `opened: 2, closed: 1` và console có "WebSocket is already in CLOSING or CLOSED state".
- **Nguyên nhân:** React StrictMode mount → cleanup → mount lại hiệu ứng; cleanup của hook gọi `disconnect()` khi socket đầu đang kết nối. Không phải rò rỉ: số socket còn sống luôn là 1.
- **Bằng chứng:** gửi 20 tin, `live` vẫn 1; đổi phòng: đóng 1 mở 1; rời màn chat: `live: 0`.

## Lỗi 3 – (Sinh viên tự điền khi deploy Render / Firebase)
- **AI gợi ý:** …
- **Thực tế:** …
- **Sửa:** …
