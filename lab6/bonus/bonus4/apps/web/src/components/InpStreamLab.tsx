// Bonus 4: phòng thử INP. Mở trang với ?inp-lab, so sánh 2 cách nhận token rồi bấm nút "Bấm thử" lúc chữ đang chạy.
// Không gọi mạng, không cần đăng nhập: token do máy tự sinh rất dồn dập để thấy rõ khác biệt.
import { memo, useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTokenStream } from '../hooks/useTokenStream';

type Mode = 'naive' | 'batched';
const TOKEN_COUNT = 1000;
const WORDS = 'minh chứng hiện trường kiểm duyệt nguồn tin xác minh cộng đồng ảnh gốc thời gian địa điểm'.split(' ');

async function* fakeTokens(signal?: AbortSignal): AsyncGenerator<string> {
  for (let i = 0; i < TOKEN_COUNT && !signal?.aborted; i++) {
    yield WORDS[i % WORDS.length] + ' ';
    await new Promise((r) => setTimeout(r, 0)); // mỗi token là một tác vụ riêng, như gói mạng đến lắt nhắt
  }
}

// Vẽ từng chữ thành một <span> cho cố tình "nặng", giống khung chat có định dạng.
const HeavyText = memo(function HeavyText({ text, onRender }: { text: string; onRender: () => void }) {
  useEffect(() => { onRender(); });
  return (
    <p className="inp-lab__text">
      {text.split(' ').map((word, i) => (
        <span key={i}>{word} </span>
      ))}
    </p>
  );
});

export function InpStreamLab() {
  const id = useId();
  const [mode, setMode] = useState<Mode>('batched');
  const [naiveText, setNaiveText] = useState('');
  const [naiveRunning, setNaiveRunning] = useState(false);
  const batched = useTokenStream();
  const [clicks, setClicks] = useState(0);
  const [worstMs, setWorstMs] = useState(0);
  const [samples, setSamples] = useState(0);
  const [renders, setRenders] = useState(0);
  const renderCount = useRef(0);
  const target = useRef<HTMLButtonElement>(null);
  const naiveController = useRef<AbortController | null>(null);
  const onRender = useCallback(() => { renderCount.current += 1; }, []);
  useEffect(() => () => naiveController.current?.abort(), []);

  // Đo độ trễ thật của mỗi cú bấm bằng Event Timing API (giống cách Chrome tính INP).
  useEffect(() => {
    if (!('PerformanceObserver' in window)) return;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as PerformanceEventTiming[]) {
        if (entry.target && target.current?.contains(entry.target as Node)) {
          setWorstMs((w) => Math.max(w, Math.round(entry.duration)));
          setSamples((n) => n + 1);
        }
      }
    });
    observer.observe({ type: 'event', durationThreshold: 16, buffered: false } as PerformanceObserverInit);
    return () => observer.disconnect();
  }, []);

  const running = naiveRunning || batched.status === 'streaming';
  const text = mode === 'naive' ? naiveText : batched.text;

  async function run() {
    renderCount.current = 0;
    setWorstMs(0);
    setSamples(0);
    setRenders(0);
    setClicks(0);
    if (mode === 'batched') {
      await batched.start(async (signal) => fakeTokens(signal));
    } else {
      setNaiveText('');
      setNaiveRunning(true);
      naiveController.current?.abort();
      const mine = new AbortController();
      naiveController.current = mine;
      for await (const token of fakeTokens(mine.signal)) {
        if (mine.signal.aborted) return;
        setNaiveText((prev) => prev + token);
      }
      if (mine.signal.aborted) return;
      setNaiveRunning(false);
    }
    setRenders(renderCount.current);
  }

  return (
    <section className="card inp-lab" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Phòng thử INP khi stream AI</h2>
      <fieldset disabled={running}>
        <legend>Cách nhận token</legend>
        <label>
          <input type="radio" name="inp-mode" checked={mode === 'naive'} onChange={() => setMode('naive')} />
          Không gộp: setState cho từng token
        </label>
        <label>
          <input type="radio" name="inp-mode" checked={mode === 'batched'} onChange={() => setMode('batched')} />
          Gộp theo khung hình: requestAnimationFrame + startTransition
        </label>
      </fieldset>
      <div className="actions">
        <button type="button" onClick={() => void run()} disabled={running}>
          Bắt đầu stream
        </button>
        <button type="button" ref={target} onClick={() => setClicks((c) => c + 1)}>
          Bấm thử ({clicks})
        </button>
      </div>
      <dl className="stats" aria-live="off">
        <div>
          <dt>Trạng thái</dt>
          <dd data-testid="inp-status">{running ? 'Đang chạy' : 'Xong'}</dd>
        </div>
        <div>
          <dt>Độ trễ bấm lớn nhất</dt>
          <dd data-testid="inp-worst">{samples ? `${worstMs} ms` : '<16 ms (không có mẫu vượt ngưỡng)'}</dd>
          <span data-testid="inp-samples" className="sr-only">{samples}</span>
        </div>
        <div>
          <dt>Số lần vẽ lại</dt>
          <dd data-testid="inp-renders">{running ? '…' : renders}</dd>
        </div>
      </dl>
      <div className="inp-lab__box" role="region" aria-label="Chữ đang stream" tabIndex={0}>
        <HeavyText text={text} onRender={onRender} />
      </div>
    </section>
  );
}
