# Homework 1 · Telemetry Reels (#JusticeForHimassTanVuu)

Web app full-stack (Express 5 + Mongoose 8 + React 19/Vite): feed video dọc kiểu Reels về vụ Himass & TanVuu, HUD telemetry đè lên video, và nút **ký tên ủng hộ** mà mỗi người chỉ ký được 1 lần cho mỗi clip.

## Cấu trúc

```
homework-1/
├─ server/            Express 5 API
│  ├─ models/         EvidenceReel, AppealSignature (unique { reelId, voterHash })
│  ├─ routes/reels.js GET /api/v2/reels, POST /signatures, PATCH /endorse
│  ├─ index.js        kết nối MongoDB, CORS, error handler
│  └─ seed.js         dữ liệu mẫu theo mốc thời gian thật của vụ việc
└─ client/            React + Vite
   └─ src/
      ├─ api/         nơi duy nhất gọi server (fetch + AbortController, X-Voter-Id)
      ├─ context/     useReducer + 2 context tách riêng (State / Dispatch)
      ├─ components/  ReelCard, RecoilTelemetryHud, TelemetryTicker, FilterBar
      ├─ lib/         telemetry.js (getBadgeState, calcZoneDelta)
      └─ styles/      Reels.css (scroll-snap, HUD, marquee CSS)
```

## Cách chạy (PowerShell)

```powershell
# 1. Backend
cd lab5/homework/homework-1/server
npm install
Copy-Item .env.example .env   # rồi điền MONGODB_URI (chuỗi Atlas) vào .env
npm run seed                  # thêm 4 clip mẫu
npm run dev                   # API tại http://localhost:5000

# 2. Frontend (terminal khác)
cd lab5/homework/homework-1/client
npm install
Copy-Item .env.example .env
npm run dev                   # mở http://localhost:5173
```

## API

| Method | Đường dẫn | Kết quả |
|---|---|---|
| GET | `/api/v2/reels` | Danh sách clip (mới nhất trước) kèm `endorsedByMe` |
| POST | `/api/v2/reels/:id/signatures` | 200 + clip đã cập nhật · **409** nếu đã ký · 400 id sai / thiếu header · 404 không có clip |
| PATCH | `/api/v2/reels/:id/endorse` | Giống hệt POST ở trên (slide 19 và slide 30 đặt tên khác nhau nên hỗ trợ cả hai) |

## Các quyết định thiết kế

- **voterHash = SHA-256(req.ip + X-Voter-Id).** Slide 30 dùng `req.user.uid` của Firebase, nhưng Firebase thuộc HW3. Ở HW1 trình duyệt tự tạo mã ẩn danh bằng `crypto.randomUUID()`, lưu trong `localStorage` và gửi qua header `X-Voter-Id`.
- **Idempotent nhờ unique index** `{ reelId: 1, voterHash: 1 }`: ký lần 2 thì MongoDB ném lỗi E11000, route bắt lỗi và trả 409. Chỉ khi tạo chữ ký thành công mới `$inc` bộ đếm (atomic, không read-modify-write).
- **Bộ lọc là derived state**: `visibleReels` tính bằng `useMemo` từ `reels` + bộ lọc, không có `useState`/`useEffect` phụ. Cả app chỉ có 4 `useEffect`: tải dữ liệu, IntersectionObserver, theme, hẹn giờ ẩn thông báo.
- **Split Context**: `dispatch` không bao giờ đổi, nên component chỉ gửi action không vẽ lại khi state đổi.

## Trung thực dữ liệu

- Mốc thời gian là thật (theo báo chí): 19/08/2026 PUBG Asia Stars 2026 khởi tranh (VietNamNet) · 21/09/2026 KRAFTON xin lỗi, mở thủ tục kỷ luật (Inven Global) · 23/09/2026 KRAFTON cấm vĩnh viễn Himass và TanVuu (VietNamNet). Himass thi đấu cho Anyone's Legend, TanVuu cho The Expendables (esports.gg).
- **Video là video mẫu CC0 của MDN** (`flower.mp4`, `friday.mp4`), không phải handcam thật.
- **Số telemetry (fps, verticalRecoilDeg, syncOffsetMs) và mức chuẩn theo server là số MÔ PHỎNG**, không phải số liệu thật của tuyển thủ.

## Kết quả kiểm tra

Kiểm tra endpoint ký tên (cùng 1 clip):

| Trường hợp | Kết quả |
|---|---|
| Ký lần 1 (`X-Voter-Id: test1`) | 200, endorsements +1 |
| Ký lần 2 cùng header | 409, không đổi |
| Đổi header `test2` | 200, +1 |
| PATCH `/endorse` trùng | 409 |
| id sai định dạng / thiếu header | 400 |
| id đúng định dạng nhưng không tồn tại | 404 |

**Stress test 20 request song song** cùng `X-Voter-Id: stress-test`:

```
  1 200
 19 409
```

Bộ đếm chỉ tăng đúng 1.

Snippet để chạy lại trong Console (F12) của trang app:

```js
const id = 'ID_CUA_CLIP';
const results = await Promise.all(
  Array.from({ length: 20 }, () =>
    fetch(`http://localhost:5000/api/v2/reels/${id}/signatures`, {
      method: 'POST',
      headers: { 'X-Voter-Id': 'stress-test' },
    }).then((r) => r.status)
  )
);
console.log('200:', results.filter((s) => s === 200).length, '| 409:', results.filter((s) => s === 409).length);
```

## Ảnh chụp màn hình

Ảnh nằm trong thư mục [screenshots/](screenshots/):

- `01b-feed-100dvh-scroll-snap-object-fit.png`: feed 100dvh, scroll-snap, HUD NOMINAL
- `02b-autoplay-reel-3.png`: autoplay bằng IntersectionObserver
- `03b-marquee-reduced-motion.png`: marquee tắt khi reduced-motion
- `04-hud-marginal.png`: HUD MARGINAL
- `05b-loc-tanvuu-ngay-2.png`: bộ lọc theo người chơi / vòng đấu
- `08-unique-index-appealsignatures.png`: unique index `{ reelId, voterHash }`
- `09b-stress-test-20-request.png`: stress test 20 request (1× 200, 19× 409)

## Tài liệu kèm theo

- [AI_FAILURE_AUDIT.md](AI_FAILURE_AUDIT.md)
- [project-rules.md](project-rules.md)
- [TASK_DECOMPOSITION.md](TASK_DECOMPOSITION.md)
