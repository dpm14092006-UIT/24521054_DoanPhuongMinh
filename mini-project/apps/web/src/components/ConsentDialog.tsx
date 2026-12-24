import { createContext, use, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';

interface ConsentRequest {
  title: string;
  detail: string;
}
type AskConsent = (req: ConsentRequest) => Promise<boolean>;

const ConsentContext = createContext<AskConsent | null>(null);

/**
 * Hộp thoại <dialog> gốc của trình duyệt: tự giữ focus bên trong, Esc để huỷ,
 * trả focus về chỗ cũ khi đóng. Dùng cho mọi thao tác ghi mà AI agent yêu cầu (WebMCP).
 */
export function ConsentProvider({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const resolverRef = useRef<((ok: boolean) => void) | null>(null);
  const [req, setReq] = useState<ConsentRequest | null>(null);

  const ask = useCallback<AskConsent>((next) => {
    resolverRef.current?.(false);
    setReq(next);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      queueMicrotask(() => dialogRef.current?.showModal());
    });
  }, []);

  // onClose cũng gọi finish: trình duyệt có thể đóng dialog mà không qua nút nào.
  const finish = (ok: boolean) => {
    resolverRef.current?.(ok);
    resolverRef.current = null;
    dialogRef.current?.close();
  };

  const value = useMemo(() => ask, [ask]);
  return (
    <ConsentContext value={value}>
      {children}
      <dialog ref={dialogRef} aria-labelledby="consent-title" aria-describedby="consent-detail" onCancel={() => finish(false)} onClose={() => finish(false)}>
        <h2 id="consent-title">{req?.title ?? 'Xác nhận'}</h2>
        <p id="consent-detail">{req?.detail}</p>
        <p className="muted">Yêu cầu này đến từ một AI agent trên trang. Chỉ đồng ý nếu chính bạn muốn làm việc này.</p>
        <div className="row">
          <button type="button" className="btn" onClick={() => finish(false)}>
            Từ chối
          </button>
          <button type="button" className="btn btn-primary" onClick={() => finish(true)}>
            Đồng ý
          </button>
        </div>
      </dialog>
    </ConsentContext>
  );
}

export function useConsent(): AskConsent {
  const ctx = use(ConsentContext);
  if (!ctx) throw new Error('useConsent phải nằm trong ConsentProvider');
  return ctx;
}
