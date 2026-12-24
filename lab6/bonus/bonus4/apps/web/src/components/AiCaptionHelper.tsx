// Bonus 4: khung gợi ý chú thích bằng AI, chữ chạy dần nhưng không làm chậm cú bấm.
import type { User } from 'firebase/auth';
import { type FormEvent, useId, useState } from 'react';
import { useTokenStream } from '../hooks/useTokenStream';
import { openCaptionStream } from '../lib/aiApi';

interface Props {
  user: User | null;
}

const STATUS_TEXT = {
  idle: '',
  streaming: 'Đang tạo gợi ý…',
  done: 'Đã tạo xong gợi ý.',
  stopped: 'Đã dừng.',
  error: 'Không tạo được gợi ý.',
} as const;

export function AiCaptionHelper({ user }: Props) {
  const id = useId();
  const [draft, setDraft] = useState('');
  const [mode, setMode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { text, status, error, start, stop } = useTokenStream();
  const streaming = status === 'streaming';

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCopied(false);
    void start(async (signal) => {
      const stream = await openCaptionStream(draft, signal);
      setMode(stream.mode);
      return stream.pieces;
    });
  }

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
  }

  return (
    <section className="card ai-helper" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Gợi ý chú thích bằng AI</h2>
      <form onSubmit={handleSubmit}>
        <label htmlFor={`${id}-draft`}>Ghi chú ngắn về ảnh</label>
        <textarea
          id={`${id}-draft`}
          rows={2}
          required
          minLength={3}
          maxLength={300}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="actions">
          <button type="submit" disabled={!user || streaming}>
            Gợi ý
          </button>
          <button type="button" onClick={stop} disabled={!streaming}>
            Dừng
          </button>
          <button type="button" onClick={() => void copy()} disabled={!text || streaming}>
            {copied ? 'Đã chép' : 'Sao chép'}
          </button>
        </div>
      </form>
      {!user && <p>Đăng nhập để dùng gợi ý AI.</p>}
      {mode === 'demo' && <p className="badge">Chế độ demo: API chưa có GEMINI_API_KEY</p>}
      {/* Không đặt aria-live trên khung chữ: trình đọc màn hình sẽ đọc lại liên tục theo từng token. */}
      <div className="ai-helper__output" aria-busy={streaming} aria-label="Kết quả gợi ý" role="region" tabIndex={0}>
        {text}
      </div>
      <p role="status" className="sr-only">
        {STATUS_TEXT[status]}
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
