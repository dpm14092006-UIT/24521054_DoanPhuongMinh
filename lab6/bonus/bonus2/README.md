# Lab 6 – Bonus 2: PostgreSQL + MongoDB (slide 37)

Cộng dồn trên Bonus 1. Người dùng, vai trò và nhật ký kiểm duyệt nằm ở PostgreSQL (Prisma 7); bài đăng ở MongoDB, bài mới được phát qua Pusher bằng Change Stream; Redis (không bắt buộc) giới hạn số lần xin chữ ký upload.

## Checklist theo slide 37
- [x] Bảng `users`, `roles`, `user_roles` có khóa ngoại và index: `apps/api/prisma/`
- [x] Nhật ký kiểm duyệt ghi bằng SQL có tham số, index `(target_id, action_timestamp)`, trigger chặn sửa/xóa/truncate
- [x] `POST /api/v2/moderation/:postId` chỉ cho moderator: `apps/api/src/routes/moderation.ts`
- [x] Index `createdAt`, chống trùng bằng `clientRequestId`, Change Stream đẩy `fullDocument` sang Pusher
- [x] (Không bắt buộc) Sliding window bằng `INCR` + `EXPIRE` cho `/api/v2/media/sign`: `middleware/rateLimit.ts`
- [ ] Chạy migration và trigger trên PostgreSQL thật
- [ ] Thử giới hạn trên Redis thật
- [ ] Ảnh minh chứng (chỉ để trên máy, trong `screenshots/`, không commit)

## Đã kiểm tra được đến đâu
| Phần | Cách kiểm tra | Database |
| --- | --- | --- |
| 401 / 403 / 201, thứ tự ghi nhật ký rồi mới sửa bài | Vitest | giả lập |
| Change Stream, lọc bài bị `reject` | script chạy tay | MongoDB 7.0 thật trên máy (replica set), Pusher giả lập |
| Redis mất kết nối thì yêu cầu vẫn đi tiếp | Vitest | không có Redis |
| Nhãn "đã xác minh" | Playwright | API giả lập |
| Migration, trigger, `npm run grant` | **chưa chạy** | chưa có PostgreSQL |

Slide ghi MongoDB 8; máy này mới thử với 7.0.

## Cài đặt
1. Tạo project Neon, lấy chuỗi kết nối **direct** (không phải pooled). Redis: Upstash, chuỗi `rediss://`.
2. Chép `apps/api/.env.example` thành `apps/api/.env`, `apps/web/.env.example` thành `apps/web/.env`, rồi điền. `MONGODB_URI` phải là replica set (Atlas đã có sẵn) thì Change Stream mới chạy.
3. Chạy:

```
npm install
npm run db:deploy -w apps/api
npm run dev
```

4. Đăng nhập, lấy UID trong Firebase Authentication, cấp quyền:

```
npm run grant -w apps/api -- <UID> "Minh" moderator
```

## Kiểm tra
```
npm run typecheck
npm run lint
npm run test
npx playwright test
```
