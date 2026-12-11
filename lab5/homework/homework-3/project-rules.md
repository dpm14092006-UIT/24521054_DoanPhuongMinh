# Project rules · HW1 → HW3

1. Stack cố định: Express 5, Mongoose 8, React 19 + Vite. Không dùng callback Mongoose, không `useNewUrlParser` / `useUnifiedTopology`.
2. Không commit `.env`. Chỉ commit `.env.example` chứa tên biến.
3. Reducer thuần: không fetch, không đụng DOM, không mutate state; cập nhật mảng bằng `map` / `filter`.
4. Giá trị suy ra được từ state thì tính lúc render (`useMemo`), không tạo `useState` + `useEffect` để đồng bộ.
5. Mọi `useEffect` có async hoặc observer phải có cleanup (`controller.abort()`, `observer.disconnect()`, `clearTimeout`).
6. `video.play()` luôn có `.catch()`.
7. Bộ đếm chỉ tăng bằng `$inc` sau khi tạo chữ ký thành công; trùng (E11000) trả 409.
8. Nút bấm là `<button>` thật, có `aria-label` nếu chỉ có icon, `aria-pressed` nếu là nút bật/tắt, vùng bấm tối thiểu 44×44px.
9. List dùng `key={_id}`, không dùng index.
10. Không dùng thư viện đã chết (`react-ticker`, `@material-ui`). Marquee làm bằng CSS `@keyframes` + `translate3d`, tắt khi `prefers-reduced-motion`.
11. Commit nhỏ theo từng bước (atomic commits).

## Bổ sung cho HW2 (WebMCP)

12. Không import `@webmcp/runtime` (không tồn tại). Lấy WebMCP qua `document.modelContext`, dự phòng `navigator.modelContext`.
13. Tool khai báo `inputSchema` (không phải `parameters`) và `annotations: { readOnlyHint, consequentialHint }`.
14. Mọi tool kiểm tra input bằng Zod trong `execute`; không tin `inputSchema` tự kiểm tra.
15. Thứ tự trong tool ghi: Zod → chặn injection + làm sạch → hỏi người → chỉ khi Đồng ý mới gọi API → báo lên giao diện.
16. Đăng ký tool trong `useEffect`, gỡ bằng `AbortController.abort()` khi unmount.
17. Server kiểm tra lại mọi thứ (Zod `.strict()`, 422 injection, rate limit 100/phút); không tin frontend hay agent.
18. Không dùng `dangerouslySetInnerHTML`; nội dung từ agent luôn in qua React để được escape.

## Bổ sung cho HW3 (Chat realtime & Deploy)

19. Firebase chỉ dùng Modular SDK (`firebase/app`, `firebase/auth`, `firebase-admin/app`, `firebase-admin/auth`). Không `firebase.initializeApp`, không `firebase.auth()`, không `import admin from 'firebase-admin'`.
20. Mọi route ghi tin nhắn đi qua `verifyFirebaseToken` (thiếu / sai / hết hạn token → 401). Người gửi lấy từ token, body dùng Zod `.strict()` nên gửi kèm `senderUid` → 400.
21. Server không gọi Pusher trong route POST; chỉ Change Stream (`$match insert`, `resumeAfter`, backoff 1s→30s) mới phát `new-message` lên kênh `room-<roomId>`.
22. Hook realtime có dependency đúng `[roomId, dispatch]`, cleanup `unbind_all` + `unsubscribe` + `disconnect`. Không đưa `messages` vào dependency.
23. Tin nhắn gộp và bỏ trùng theo `_id` (đến từ cả POST lẫn Pusher); `key={_id}`.
24. `PUSHER_SECRET`, `FIREBASE_PRIVATE_KEY` chỉ ở `server/.env`, không bao giờ có tiền tố `VITE_`. Không commit file `*firebase-adminsdk*.json`.
25. Bố cục chat dùng Container Query 600px (không media query); nút ☰ có `aria-expanded`, danh sách tin có `role="log"` + `aria-live="polite"`.
