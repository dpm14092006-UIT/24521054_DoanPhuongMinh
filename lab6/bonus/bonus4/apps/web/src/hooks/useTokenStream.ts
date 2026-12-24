// Bonus 4: hook nhận token AI mà không làm giật giao diện (INP).
// Token được gom theo khung hình (requestAnimationFrame) rồi cập nhật trong startTransition:
// React coi đó là việc không gấp, có thể tạm dừng để xử lý cú bấm của người dùng trước.
import { startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { createFrameBatcher } from '../lib/frameBatcher';

export type StreamStatus = 'idle' | 'streaming' | 'done' | 'stopped' | 'error';

export function useTokenStream() {
  const [text, setText] = useState('');
  const [status, setStatus] = useState<StreamStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const [batcher] = useState(() =>
    createFrameBatcher<string>((pieces) => {
      const chunk = pieces.join('');
      startTransition(() => setText((prev) => prev + chunk));
    }),
  );

  useEffect(
    () => () => {
      controller.current?.abort();
      batcher.cancel();
    },
    [batcher],
  );

  const start = useCallback(
    async (open: (signal: AbortSignal) => Promise<AsyncIterable<string>>) => {
      controller.current?.abort();
      batcher.cancel();
      const mine = new AbortController();
      controller.current = mine;
      setText('');
      setError(null);
      setStatus('streaming');
      try {
        for await (const piece of await open(mine.signal)) {
          if (mine.signal.aborted) break;
          batcher.push(piece); // KHÔNG setState ở đây
        }
        if (controller.current !== mine) return;
        batcher.flush();
        setStatus(mine.signal.aborted ? 'stopped' : 'done');
      } catch (err) {
        if (controller.current !== mine) return;
        batcher.flush();
        if (mine.signal.aborted) {
          setStatus('stopped');
        } else {
          setStatus('error');
          setError(err instanceof Error ? err.message : 'Không nhận được phản hồi');
        }
      }
    },
    [batcher],
  );

  const stop = useCallback(() => controller.current?.abort(), []);

  return { text, status, error, start, stop };
}
