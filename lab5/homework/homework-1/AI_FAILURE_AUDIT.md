# AI_FAILURE_AUDIT.md · Homework 1

Mỗi mục gồm: công cụ AI và prompt, code sai, hiện tượng, nguyên nhân gốc, cách sửa.

## Lỗi 1: `npm init -y` sinh `"type": "commonjs"`, code mẫu dùng `import`

- **Công cụ AI:** Claude Code
- **Prompt đã dùng:** "Làm Bước 1: tạo server với npm init -y, cài express@5 mongoose@8 cors dotenv"
- **Code sinh ra (sai):** `server/package.json` do npm 11 tạo có `"type": "commonjs"`, trong khi toàn bộ server dùng `import ... from` và top-level `await`.
- **Hiện tượng:** nếu chỉ thêm `scripts` mà quên đổi `type`, `node index.js` báo `SyntaxError: Cannot use import statement outside a module`.
- **Nguyên nhân gốc:** npm bản mới ghi sẵn trường `type` là `commonjs`; hướng dẫn cũ giả định trường này không tồn tại nên chỉ bảo "thêm dòng", dễ thành 2 dòng `type` hoặc giữ nguyên `commonjs`.
- **Cách sửa đã áp dụng:** ghi đè đúng 1 trường `"type": "module"` và thêm scripts `dev`, `start`, `seed`.

## Lỗi 2: `npm create vite@latest` treo khi chạy không tương tác

- **Công cụ AI:** Claude Code
- **Prompt đã dùng:** "Tạo frontend bằng npm create vite@latest client -- --template react"
- **Code sinh ra (sai):** `npm create vite@latest client -- --template react`
- **Hiện tượng:** create-vite 9 hỏi thêm "Install with npm and start now?" và chờ nhập, terminal tự động (CI) bị treo.
- **Nguyên nhân gốc:** create-vite bản mới thêm bước hỏi tương tác sau khi scaffold.
- **Cách sửa đã áp dụng:** `npm create vite@latest client -- --template react --no-interactive`, rồi `npm install` riêng.

## Mục 3: Soát các lỗi AI hay sinh ra (đối chiếu với code đã nộp)

Mục này là kết quả soát code, không phải lỗi đã xảy ra thật.

| Lỗi hay gặp | Kết quả soát |
|---|---|
| Dùng `useEffect` để lọc | Không có. Bộ lọc là `useMemo` (derived state). |
| Quên `.catch()` sau `play()` | Có `.catch()` ở cả 2 chỗ gọi `video.play()` trong `ReelCard.jsx`. |
| Quên `observer.disconnect()` | Có cleanup `observer.disconnect()` trong `ReelCard.jsx`. |
| `findById` → `++` → `save()` thay vì `$inc` | Dùng `$inc` sau khi tạo chữ ký thành công (`routes/reels.js`). |
| Trả 500 thay vì 409 khi trùng | Bắt `err.code === 11000` và trả 409. |
| `useState("")` cho mảng | Không có. Danh sách clip do reducer quản lý. |
