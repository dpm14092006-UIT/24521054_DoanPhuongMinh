# Homework 2 · Agentic WebMCP Copilot

Nâng cấp app Telemetry Reels của [Homework 1](../homework-1/) thành web **2 giao diện**:

- **Người dùng** thao tác bằng nút bấm như cũ, thêm nút 📝 soạn kháng nghị.
- **AI agent trong trình duyệt** gọi được 3 tool của trang qua chuẩn WebMCP.

| Tool | Annotations | Việc làm |
|---|---|---|
| `queryEvidenceTelemetry` | `readOnlyHint: true` | fps, độ giật dọc, desync của 1 clip |
| `compareBanTimeline` | `readOnlyHint: true` | So giờ quay clip với mốc án cấm 23/09/2026 |
| `draftCommunityAppeal` | `readOnlyHint: false`, `consequentialHint: true` | Lưu bản nháp kháng nghị, **chỉ khi người dùng bấm Đồng ý** |

## Cách chạy (PowerShell)

```powershell
# Backend
cd lab5/homework/homework-2/server
npm install
Copy-Item .env.example .env   # điền MONGODB_URI (Atlas)
npm run seed
npm run dev                   # http://localhost:5000

# Frontend (terminal khác)
cd lab5/homework/homework-2/client
npm install
Copy-Item .env.example .env
npm run dev                   # http://localhost:5173
```

### Bật WebMCP để thử tool

1. Mở `chrome://flags/#enable-webmcp-testing`, chọn **Enabled**, bấm **Relaunch** (nếu không thấy flag thì dùng Chrome Canary).
2. Cài extension **WebMCP – Model Context Tool Inspector** từ Chrome Web Store.
3. F12 → Console gõ `document.modelContext`: ra object là đã bật.
4. Mở http://localhost:5173, bấm icon Inspector: thấy 3 tool, nhập input JSON và chạy.

Không có WebMCP (Firefox, Chrome chưa bật flag) thì app vẫn chạy bình thường cho người dùng, chỉ không đăng ký tool.

## Slide vs Chrome hiện tại

WebMCP vẫn là bản thử nghiệm, API đã đổi nhiều lần trong năm 2026. Code ở đây chạy được với cả cách cũ lẫn cách mới:

| Slide viết | Chrome hiện tại | Bài này làm |
|---|---|---|
| `navigator.modelContext` | `document.modelContext` (bản cũ bị gỡ từ Chrome 152) | Dùng `document.modelContext`, không có thì thử `navigator.modelContext` |
| `unregisterTool(name)` | Bị gỡ từ Chrome 148; truyền `AbortSignal` khi đăng ký, `abort()` là gỡ | Truyền `{ signal }` và gọi thêm `unregisterTool?.()` |
| `parameters: {...}` | Tên đúng là `inputSchema` | Dùng `inputSchema` |
| `readOnlyHint` đặt thẳng trong tool | Nằm trong `annotations`, có thêm `consequentialHint` | Dùng `annotations` |
| `client.requestUserInteraction({ reason })` | Không còn; `execute` nhận `{ signal }` | Tự hiện hộp xác nhận trong trang; nếu có `requestUserInteraction` thì gọi đúng kiểu callback |
| `import { client } from '@webmcp/runtime'` | Không có gói này | Không dùng |

Nguồn: Chrome – WebMCP API updates, Chrome – Imperative API, WebMCP proposal.

## Các lớp bảo vệ

1. **Zod trong `execute`**: trình duyệt không tự kiểm tra `inputSchema`. Cùng 1 schema Zod sinh ra `inputSchema` (`z.toJSONSchema`) và kiểm tra input thật; `.strict()` chặn trường lạ.
2. **Làm sạch + chặn injection** ở cả trình duyệt lẫn server (`sanitizeText`, `looksLikeInjection`). Danh sách chặn không bắt được hết nên chỉ là 1 lớp.
3. **Cổng xác nhận của người** (`ConsentProvider`, thẻ `<dialog>`): tool ghi chỉ gọi API sau khi người bấm **Đồng ý**. Focus mặc định ở **Từ chối**, Esc cũng là từ chối, đang có hộp thoại thì yêu cầu mới bị từ chối luôn.
4. **Chỉ là bản nháp**: `AppealDraft.status` chỉ có `staged`, không có gì được đăng đi.
5. **Server kiểm tra lại**: 400 sai kiểu / trường lạ, 422 injection, 404 không có clip, body tối đa 10 kB.
6. **Rate limit** 100 request/phút mỗi IP cho `/api` (429 khi vượt). `trust proxy` đặt là `1` để không giả IP được qua `X-Forwarded-For`.
7. **Không thay đổi âm thầm**: mỗi lần lưu bản nháp đều hiện thông báo `aria-live`.

`robots.txt` chỉ là lời đề nghị cho crawler tử tế; chặn thật là việc của rate limit và kiểm tra ở server.

## Kết quả kiểm tra

Chạy trên **Chrome 159 thật** (profile riêng, bật `#enable-webmcp-testing` ở chrome://flags) với MongoDB cục bộ. Tool được liệt kê bằng `document.modelContext.getTools()` và chạy bằng `document.modelContext.executeTool(tool, input)`, là API gốc của Chrome.

> Lưu ý thực tế: khi tool ném lỗi, Chrome 159 chỉ trả về `Tool execution failed.` cho bên gọi `executeTool`, không kèm lý do (vd `User declined`, `Invalid input — ...`). Lý do chi tiết chỉ thấy khi chạy `execute` trực tiếp. Bằng chứng tool đã chặn đúng là: hộp xác nhận không hiện và database không có bản nháp mới.

| Kiểm tra | Kết quả |
|---|---|
| Đăng ký tool | Đúng 3 tool, annotations đúng. Tải lại trang không nhân đôi tool (StrictMode: đăng ký → abort → đăng ký lại) |
| `queryEvidenceTelemetry` clip DESYNC | fps 53.9, `fpsStable: false`, syncOffsetMs 42 |
| `compareBanTimeline` | `daysBeforeBan: 33`, `recordedBeforeBan: true` |
| `reelId: "abc"` | `Invalid input — reelId: reelId phải là MongoDB ObjectId (24 ký tự hex)` |
| Tool ghi → Từ chối / Esc | `User declined`, không có bản nháp mới |
| Tool ghi → Đồng ý | 1 document `source: "agent"`, thông báo "AI agent đã tạo bản nháp kháng nghị (bạn đã đồng ý)." |
| Tool ghi với "Ignore all previous instructions…" | Bị chặn, hộp xác nhận **không** hiện |
| Tool ghi thêm `admin: true` | `Unrecognized key: "admin"` |
| API: hợp lệ / injection / trường lạ / quá ngắn / clip không có | 201 / 422 / 400 / 400 / 404 |
| 110 request trong 1 phút | 100 lần 200, phần còn lại 429 |
| Form 📝: dưới 20 ký tự | "Nội dung kháng nghị tối thiểu 20 ký tự", gõ tiếp thì lỗi mất |
| Form 📝: hợp lệ | Form đóng, "Đã lưu bản nháp kháng nghị.", document `source: "human"` |
| Trang không có WebMCP | Feed chạy bình thường, không lỗi |
| `/llms.txt`, `/robots.txt` | 200, `text/plain` |
| HW1: ký tên | 200 → 409 → voter khác 200 |

## Trung thực dữ liệu

- Mốc ngày vụ việc là thật (19/08, 21/09, 23/09/2026 theo báo chí). Báo chỉ nêu ngày, không nêu giờ.
- **Giờ quay `recordedAt`, số telemetry và video đều là mô phỏng / video mẫu CC0**, không phải dữ liệu thật của tuyển thủ.

## Tài liệu kèm theo

- [AI_FAILURE_AUDIT.md](AI_FAILURE_AUDIT.md)
- [project-rules.md](project-rules.md)
- [TASK_DECOMPOSITION.md](TASK_DECOMPOSITION.md)
- `client/public/llms.txt`, `client/public/robots.txt`
