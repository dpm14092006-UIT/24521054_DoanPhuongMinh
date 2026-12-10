# AI_FAILURE_AUDIT.md · Homework 2

Mỗi mục gồm: công cụ AI và prompt, code sai, hiện tượng, nguyên nhân gốc, cách sửa.

## Lỗi 1: `inputSchema` sinh từ Zod lệch với điều kiện kiểm tra thật

- **Công cụ AI:** Claude Code (theo code mẫu của hướng dẫn HW2)
- **Prompt đã dùng:** "Làm Bước 3: schema Zod cho reelId, sinh inputSchema bằng z.toJSONSchema"
- **Code AI sinh ra (sai):**
  ```js
  .regex(/^[a-f0-9]{24}$/i, 'reelId phải là MongoDB ObjectId (24 ký tự hex)')
  ```
- **Hiện tượng:** in `toInputSchema(reelIdInput)` thấy `"pattern": "^[a-f0-9]{24}$"`, mất cờ `/i`. Agent đọc schema sẽ tưởng id chữ HOA là sai, trong khi Zod trong `execute` lại chấp nhận. Hai nơi mô tả cùng 1 input nhưng không khớp.
- **Nguyên nhân gốc:** JSON Schema `pattern` không có chỗ cho cờ regex của JavaScript, nên `z.toJSONSchema()` bỏ cờ đi mà không báo.
- **Cách sửa đã áp dụng:** ghi rõ cả 2 dạng chữ thay cho cờ `/i`:
  ```js
  .regex(/^[a-fA-F0-9]{24}$/, 'reelId phải là MongoDB ObjectId (24 ký tự hex)')
  ```
  Kiểm tra lại: pattern trong `inputSchema` là `^[a-fA-F0-9]{24}$`, giống hệt điều kiện Zod.

## Lỗi 2: Code theo slide dùng API WebMCP đã cũ

- **Công cụ AI:** (ghi công cụ bạn đã dùng)
- **Prompt đã dùng:** "Viết tool WebMCP theo slide 31"
- **Code AI sinh ra (sai):** `import { client } from '@webmcp/runtime'`, `navigator.modelContext.registerTool({ name, parameters, readOnlyHint, execute })`, `client.requestUserInteraction({ reason })`, gỡ bằng `unregisterTool(name)`.
- **Hiện tượng:** `npm install @webmcp/runtime` báo 404 vì gói không tồn tại; trên Chrome mới `navigator.modelContext` là `undefined` nên không có tool nào trong Inspector.
- **Nguyên nhân gốc:** slide viết theo bản đề xuất cũ; Chrome đã đổi sang `document.modelContext`, `inputSchema`, `annotations`, gỡ tool bằng `AbortSignal`, và bỏ `requestUserInteraction`.
- **Cách sửa đã áp dụng:** `client/src/agent/modelContext.js` (lấy `document.modelContext`, dự phòng `navigator.modelContext`, gỡ bằng `signal` + `unregisterTool?.()`), `inputSchema` + `annotations` trong `webmcpRegistry.js`, cổng xác nhận tự làm trong `ConsentProvider.jsx`. Xem bảng "Slide vs Chrome hiện tại" trong README.

## Lỗi 3: (tự bổ sung khi gặp)

Các lỗi AI hay sinh ở HW2 cần soát: tool ghi gọi API trước rồi mới hỏi; tin `inputSchema` tự kiểm tra nên bỏ Zod trong `execute`; quên gỡ tool khi unmount (StrictMode báo trùng tên); đặt `readOnlyHint` ngoài `annotations`.

- **Công cụ AI:**
- **Prompt đã dùng:**
- **Code AI sinh ra (sai):**
- **Hiện tượng:**
- **Nguyên nhân gốc:**
- **Cách sửa đã áp dụng:**
