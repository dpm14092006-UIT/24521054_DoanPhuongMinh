# Task decomposition · HW3 Chat realtime & Deploy

| Bước | Việc | Commit |
|---|---|---|
| 0 | Copy HW2, cài `firebase-admin`, `pusher`, `firebase`, `pusher-js`, cập nhật `.env.example`, `.gitignore` chặn khoá Admin | `chore(hw3): start from HW2 base…` |
| 1 | `lib/firebaseAdmin.js` (modular) + `middleware/verifyFirebaseToken.js` (401) | `feat(hw3-server): modular Firebase Admin…` |
| 2 | `lib/rooms.js` (2 phòng), `models/Message.js`, `routes/messages.js` (GET công khai, POST cần token) | `feat(hw3-server): Message model…` |
| 3 | `lib/pusher.js`, `lib/changeStream.js` (resume token + backoff), CORS nhiều origin | `feat(hw3-server): change stream to Pusher…` |
| 4 | `lib/firebase.js`, `AuthProvider`, `AuthButton`, bọc `AuthProvider` ngoài cùng | `feat(hw3-client): Firebase modular auth…` |
| 5 | State chat trong reducer (`mergeMessages`), `useRealtimeRoom`, `api/chat.js` | `feat(hw3-client): chat state…` |
| 6 | `ChatWorkspace`, `MessageList`, `MessageComposer`, CSS container query 600px | `feat(hw3-client): chat workspace…` |
| 7 | Header có đăng nhập + nút chuyển Reels/Chat | `feat(hw3-client): header with auth button…` |
| 8 | Test cục bộ: 401, 400, 404, change stream, 1 WebSocket / 20 tin | `test(hw3): optional local Pusher-compatible host…` |
| 10 | README, audit, rules, kiểm tra secret | `docs(hw3): …` |
| 9 | Deploy Render + Firebase authorized domain (sinh viên tự làm bằng tài khoản của mình) | – |
