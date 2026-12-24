# Lab 6 – Bonus 2: PostgreSQL + MongoDB (slide 37)

Cộng dồn trên Bonus 1. Người dùng, vai trò và nhật ký kiểm duyệt nằm ở PostgreSQL (Prisma 7); bài đăng ở MongoDB, bài mới được phát qua Pusher bằng Change Stream; Redis (không bắt buộc) giới hạn số lần xin chữ ký upload.

## Checklist theo slide 37
- [x] Bảng `users`, `roles`, `user_roles` có khóa ngoại và index: `apps/api/prisma/`
- [x] Nhật ký kiểm duyệt ghi bằng SQL có tham số, index `(target_id, action_timestamp)`, trigger chặn sửa/xóa/truncate
- [x] `POST /api/v2/moderation/:postId` chỉ cho moderator: `apps/api/src/routes/moderation.ts`
- [x] Index `createdAt`, chống trùng bằng `clientRequestId`, Change Stream đẩy `fullDocument` sang Pusher
- [x] (Không bắt buộc) Sliding window bằng `INCR` + `EXPIRE` cho `/api/v2/media/sign`: `middleware/rateLimit.ts`
- [x] Chạy migration và trigger trên PostgreSQL 17 thật (Docker local)
- [x] Thử giới hạn trên Redis 7 thật: 10 lần 200, lần 11 trả 429
- [x] Chạy thật với Neon, Firebase (Google), Cloudinary và Pusher ngày 25/12/2026
- [x] Ảnh tab Network cho 403 và 201 (chỉ để trên máy, trong `screenshots/`, không commit)

## Đã kiểm tra được đến đâu
| Phần | Cách kiểm tra | Database |
| --- | --- | --- |
| 401 / 403 / 201, thứ tự ghi nhật ký rồi mới sửa bài | Vitest | giả lập |
| Change Stream, lọc bài bị `reject` | script chạy tay | MongoDB 7.0 thật trên máy (replica set), Pusher giả lập |
| Redis mất kết nối thì yêu cầu vẫn đi tiếp | Vitest | không có Redis |
| Nhãn "đã xác minh" | Playwright | API giả lập |
| Migration, trigger UPDATE/DELETE/TRUNCATE, grant CLI, RBAC 401/403/201 | 6 test tích hợp thật | PostgreSQL 17 + MongoDB 8 + Redis 7 |

Đã kiểm tra thêm với MongoDB 8 replica set thật trong Docker ngày 24/12/2026. Firebase và Pusher trong test tích hợp vẫn giả lập.
| Đăng ảnh, 403 rồi cấp quyền rồi 201, ghi log, UPDATE bị chặn, cửa sổ thứ hai nhận bài, 429 | chạy app trên máy | Neon, Firebase, Cloudinary, Pusher thật; MongoDB 8 + Redis 7 trong Docker |

MongoDB và Redis chạy trong Docker trên máy, chưa dùng Atlas hay Upstash. Redis tắt thì giới hạn tần suất được bỏ qua (đã gặp khi chạy thử, bật lại Redis thì lần thứ 11 trả 429).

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

## Chạy lại kiểm tra tích hợp local

```powershell
docker compose up -d --wait
docker compose exec -T mongo mongosh --port 57017 --quiet --eval 'rs.initiate({_id:"lab6",members:[{_id:0,host:"localhost:57017"}]})'
$env:DATABASE_URL='postgresql://postgres@127.0.0.1:55432/lab6_bonus2_test'
npm run db:deploy -w apps/api
npm run test:integration
```

Chỉ initiate replica set lần đầu. Bộ test dùng cổng riêng, database `_test`, tạo dữ liệu có UUID, không cần tài khoản cloud. Container PostgreSQL dùng trust trong môi trường học local và chỉ publish trên 127.0.0.1. Các service này không phải cấu hình deploy production. Test chứng minh cả đường HTTP thật, role thật, chống trùng 4 request đồng thời, trigger bất biến và production Change Stream; chỉ xác thực Firebase và giao nhận Pusher được giả lập.

## Ảnh minh chứng local

Các file riêng trong `screenshots/`: 01 kết quả sáu test database thật; 02 quan hệ users/roles; 03 moderation log; 04 PostgreSQL từ chối sửa nhật ký; 05 MongoDB 8 không có document trùng; 06 quota Redis và TTL; 07 danh sách container. Các ảnh 01–07 chụp cửa sổ terminal thật đang chạy lệnh, mỗi ảnh một cửa sổ, không ghép ảnh và không chèn chữ. Các ảnh này không được commit/push. Bộ test có mô phỏng Firebase/Pusher như bảng mô tả, không phải bằng chứng dịch vụ cloud thật.

Ảnh chạy với dịch vụ thật: 08 nhãn đã xác minh; 09 bảng trên Neon; 10 SELECT nhật ký; 11 UPDATE bị từ chối; 12 và 13 hai cửa sổ (chụp riêng); 14 lỗi 429; 15 tab Network 403; 16 nội dung trả về của 403; 17 tab Network 201.
