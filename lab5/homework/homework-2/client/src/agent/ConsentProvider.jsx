import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ConsentContext = createContext(null);

// Cổng xác nhận của con người (human-in-the-loop).
// requestConsent({ title, details }) trả về Promise<boolean>: true = người dùng bấm Đồng ý.
export function ConsentProvider({ children }) {
  const [request, setRequest] = useState(null);
  const pendingRef = useRef(null);
  const dialogRef = useRef(null);

  const requestConsent = useCallback(
    ({ title, details }) =>
      new Promise((resolve) => {
        // Đang chờ 1 yêu cầu khác => từ chối luôn, không cho agent dồn nhiều hộp thoại
        if (pendingRef.current) {
          resolve(false);
          return;
        }
        pendingRef.current = resolve;
        setRequest({ title, details });
      }),
    []
  );

  useEffect(() => {
    if (request) dialogRef.current?.showModal();
  }, [request]);

  function answer(approved) {
    pendingRef.current?.(approved);
    pendingRef.current = null;
    setRequest(null);
    dialogRef.current?.close();
  }

  return (
    <ConsentContext.Provider value={requestConsent}>
      {children}
      <dialog
        ref={dialogRef}
        className="consent-dialog"
        aria-labelledby="consent-title"
        onCancel={(e) => {
          e.preventDefault(); // phím Esc = Từ chối
          answer(false);
        }}
      >
        {request && (
          <>
            <h2 id="consent-title">{request.title}</h2>
            <p>Một AI agent muốn thực hiện thao tác THAY ĐỔI dữ liệu. Kiểm tra kỹ nội dung bên dưới:</p>
            {/* React tự escape chữ => nội dung từ agent không chạy được thành HTML/JS */}
            <dl className="consent-details">
              {request.details.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{String(value)}</dd>
                </div>
              ))}
            </dl>
            <div className="consent-actions">
              <button type="button" className="btn" autoFocus onClick={() => answer(false)}>
                Từ chối
              </button>
              <button type="button" className="btn btn--primary" onClick={() => answer(true)}>
                Đồng ý
              </button>
            </div>
          </>
        )}
      </dialog>
    </ConsentContext.Provider>
  );
}

export function useConsent() {
  const ctx = useContext(ConsentContext);
  if (ctx === null) throw new Error('useConsent phải nằm trong <ConsentProvider>');
  return ctx;
}
