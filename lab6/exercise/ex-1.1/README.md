# Exercise 1.1 – Bỏ GridFS, chuyển sang presigned URL (lý thuyết)

## Sơ đồ 3 bước

```
1. Client ──(loại file, dung lượng)──► Server
        ◄── "URL có chữ ký", hết hạn sau 120 giây
2. Client ──(file ảnh, PUT)──────────► R2 / S3 / Cloudinary   (KHÔNG đi qua server)
3. Client ──(caption + link CDN)─────► Server ──► lưu vào MongoDB
```

Server chỉ xử lý metadata nhỏ (vài trăm byte); ảnh nặng đi thẳng từ trình duyệt tới object storage.

## 3 lý do bỏ GridFS

1. `gridfs-stream` đã chết, không chạy với MongoDB Driver v6+.
2. Ảnh bị cắt thành các chunk 255 KB nằm trong database → DB nặng, tốn RAM.
3. File nằm trong DB thì CDN không cache được và không tạo thumbnail được.

## Tự kiểm tra khi bảo vệ
- Nói lại được 3 bước và 3 lý do trên mà không nhìn tài liệu.
- Vì sao URL ký chỉ sống 120 giây? → giảm cửa sổ bị lạm dụng nếu URL bị lộ.
- Vì sao vẫn cần giới hạn `size`/`mimeType` ở bước 1? → server là nơi duy nhất quyết định có ký hay không.
