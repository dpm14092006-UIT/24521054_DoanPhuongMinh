# AI_FAILURE_AUDIT

Ghi lại những chỗ tài liệu/AI đưa ra sai hoặc lệch so với thực tế, kèm cách kiểm chứng.

| # | Nguồn | Điều được nói | Thực tế (kiểm chứng) | Xử lý |
|---|---|---|---|---|
| 1 | Ex 0.1 | `tsconfig.app.json` "đã có strict" | Template Vite hiện tại KHÔNG có `"strict": true` | Thêm thủ công |
| 2 | Ex 2.2 slide | `toolApproval` | `tsc` báo TS2769; tên đúng là `needsApproval` (ai@7.1.4) | Đã kiểm lại: kết luận này chỉ đúng với ai@7.1.4. Nâng lên ai@7.1.15 và dùng `toolApproval` như slide, `tsc` sạch |
| 3 | Ex 2.2 slide | `isStepCount` vs `stepCountIs` | Cả hai tồn tại ở ai@7.1.4 | Dùng `isStepCount` |
| 4 | Ex 2.1 | Gói `@modelcontextprotocol/server` có thể không tồn tại | Cài được v2.5.0, `tsc` sạch, gọi tool qua stdio chạy đúng | Không cần dùng `sdk` |
| 5 | Ex 1.2 | `isRealImage` WebP chỉ kiểm byte 8..12 | Byte 0..4 phải là `RIFF` mới chắc là WebP | Bổ sung kiểm `RIFF` |
| 6 | Ex 1.2 | `index.ts` kết nối Mongo ngay khi import | Khó test không có DB | Tách `app.ts` (`createApp`) để test smoke |
| 7 | Ex 0.1 | Sau `updateProfile`, `user.displayName` hiển thị | `onAuthStateChanged` không bắn lại khi đổi profile → "Xin chào" trống | Gán lại state sau `updateProfile` |
| 8 | Sprint 2 | Zod `.url().startsWith(process.env.CDN_BASE_URL ?? '')` | Biến môi trường được đọc lúc import; nếu `dotenv` nạp sau thì rỗng | Đọc env trong hàm / import `dotenv/config` đầu tiên |
| 9 | Sprint 2 | `import admin from 'firebase-admin'; admin.auth()` | firebase-admin bản mới chỉ có API modular: `tsc` báo TS2339/TS2694 | Dùng `firebase-admin/app` và `firebase-admin/auth` |
| 10 | Sprint 1 | `new Pusher(import.meta.env.VITE_PUSHER_KEY)` | Không có `.env` thì Pusher ném lỗi và cả app trắng trang | Bỏ qua realtime khi chưa có key |
| 11 | Sprint 3 | Playwright `webServer` chạy `npm run dev` | Không có `VITE_FIREBASE_API_KEY` thì Firebase ném `auth/invalid-api-key`, trang trắng, test fail | Truyền giá trị giả qua `webServer.env` |
| 12 | Sprint 3 | `vitest run` mặc định | Vitest quét cả `tests/*.spec.ts` của Playwright | Thêm `vitest.config.ts` chỉ include `src/**/*.test.ts` |
| 13 | Sprint 3 | Kiểm nút bằng `innerText` | `<input type=file>` là role button có chữ rỗng, báo sai | Dùng `toHaveAccessibleName` |
| 14 | Sprint 2/3 | `.startsWith(cdn)` đủ để chỉ nhận link CDN của mình | `https://cdn.example.com.evil.test` vẫn qua; CDN rỗng thì nhận mọi URL | `isOwnMedia` so origin và đường dẫn, có test |
| 15 | Ex 1.2, Sprint 2/3 | Schema `size.max(5MB)` chặn được file lớn | Nhận cả số âm và size không được ký vào URL | `int().positive()` và ký `ContentLength`, có test |
| 16 | Sprint 2/3 | Lấy `email` làm tên hiển thị khi không có `name` | Lộ địa chỉ email trên feed công khai | Chỉ lấy phần trước `@` |
| 17 | Ex 1.2, Sprint 2/3 | `limits.fileSize` của Multer là đủ | Quá 5MB trả 500 | Bắt `MulterError`, trả 413, có test |
