import * as Sentry from '@sentry/react';
import type { ReactNode } from 'react';

function Fallback({ resetError }: { resetError: () => void }) {
  return (
    <div role="alert" className="card error-screen">
      <h1>Có lỗi xảy ra</h1>
      <p>Lỗi đã được ghi lại để nhóm phát triển xử lý. Bạn có thể thử lại.</p>
      <button type="button" className="btn btn-primary" onClick={resetError}>
        Thử lại
      </button>
    </div>
  );
}

/** Sentry.ErrorBoundary: bắt lỗi render, gửi về Sentry kèm component stack, hiện màn hình thay thế dễ hiểu. */
export function AppErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <Sentry.ErrorBoundary beforeCapture={(scope) => scope.setTag('boundary', 'app')} fallback={({ resetError }) => <Fallback resetError={resetError} />}>
      {children}
    </Sentry.ErrorBoundary>
  );
}
