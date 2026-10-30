# KRAFTON PVS — PUBG Live Telemetry

Ứng dụng React + Vite mô phỏng telemetry cho CES, TE và GE. Toàn bộ dữ liệu là mock, không kết nối API chính thức hoặc đại diện cho trận đấu trực tiếp của KRAFTON.

## Chạy ứng dụng

```bash
npm install
npm run dev
```

Vite sẽ in địa chỉ local trong terminal. Có thể mở endpoint mock trực tiếp bằng `/api/telemetry?squadId=te`.

## Mock API

- `GET /api/telemetry?squadId=ces|te|ge` trả dữ liệu đội và thời điểm nhận telemetry.
- Mỗi request có độ trễ ngẫu nhiên từ 1,8 đến 3,2 giây.
- Erangel và Miramar có xác suất packet loss 35% trên từng request, mô phỏng bằng HTTP 504.
- Taego không áp dụng lỗi packet loss ngẫu nhiên.
- Middleware được gắn vào Vite development server và preview server. Hosting static cần một API backend riêng.

## Luồng giao diện

`IDLE → LOADING → SUCCESS | ERROR`. Khi đổi đội, request cũ bị hủy bằng `AbortController`. Trạng thái `LOADING` dùng Skeleton cố định 220px; trạng thái `ERROR` có `role="alert"` và nút Retry để gọi lại API.

## Cấu trúc chính

- `src/data/squads.js`: dataset CES, TE và GE.
- `src/services/pubgTelemetry.js`: HTTP client và xử lý phản hồi lỗi.
- `src/components/PubgTacticalMap.jsx`: bản đồ chiến thuật SVG, safe zone, blue zone và vị trí đội đang chọn.
- `src/components/PubgMatchTelemetry.jsx`: state machine, hủy request, Skeleton và Retry.
- `src/components/PubgMatchTelemetry.css`: các trạng thái telemetry cùng chiều cao 220px.
- `vite.config.js`: middleware mock API.
- `src/App.jsx`: match HUD, squad monitor, live telemetry và feed mô phỏng.

## Kiểm tra

```bash
npm run build
npm run lint
```

Trong Chrome DevTools, có thể chọn Slow 3G để quan sát Skeleton, chuyển đội liên tục để xem các request cũ bị hủy, và dùng Performance để đo CLS thực tế. Mục tiêu CLS là 0.00; cần đo trực tiếp trên trình duyệt để xác nhận.

## Hai checkpoint Git

1. `feat(ex3): implement PUBG VN 4-state telemetry & AbortController`
2. `feat(ex3): add skeleton UI & retry alert`
