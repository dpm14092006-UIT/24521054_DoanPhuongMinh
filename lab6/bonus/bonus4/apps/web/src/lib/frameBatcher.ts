// Bonus 4: gom nhiều token đến dồn dập thành MỘT lần cập nhật cho mỗi khung hình (khoảng 16ms).
// 500 token trong 1 giây => khoảng 60 lần vẽ lại thay vì 500 lần, nên lúc bấm nút trình duyệt vẫn rảnh tay.
type Schedule = (run: () => void) => number;
type CancelSchedule = (handle: number) => void;

export interface FrameBatcher<T> {
  push(item: T): void;
  flush(): void; // xả ngay phần còn lại (dùng khi stream kết thúc)
  cancel(): void; // bỏ phần còn lại (dùng khi bắt đầu lượt mới)
  readonly pending: number;
}

export function createFrameBatcher<T>(
  onFlush: (items: T[]) => void,
  schedule: Schedule = (run) => requestAnimationFrame(() => run()),
  cancelSchedule: CancelSchedule = (handle) => cancelAnimationFrame(handle),
): FrameBatcher<T> {
  let buffer: T[] = [];
  let handle: number | null = null;

  const run = () => {
    handle = null;
    if (buffer.length === 0) return;
    const items = buffer;
    buffer = [];
    onFlush(items);
  };

  return {
    push(item) {
      buffer.push(item);
      if (handle === null) handle = schedule(run);
    },
    flush() {
      if (handle !== null) cancelSchedule(handle);
      run();
    },
    cancel() {
      if (handle !== null) cancelSchedule(handle);
      handle = null;
      buffer = [];
    },
    get pending() {
      return buffer.length;
    },
  };
}
