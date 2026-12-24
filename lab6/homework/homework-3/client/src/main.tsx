// React 19 createRoot entry. Sentry starts before render so the first page load is traced.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ServicesContext } from './hooks/useSession';
import { createApi } from './lib/api';
import { createAuthAdapter } from './lib/auth';
import { env } from './lib/env';
import { initObservability, reportWebVitals, Sentry } from './lib/observability';
import './styles.css';

const sentryOn = initObservability();
if (sentryOn) reportWebVitals();

const auth = createAuthAdapter(env);
const api = createApi(env.VITE_API_BASE_URL, () => auth.getToken());
const realtime = { key: env.VITE_PUSHER_KEY, cluster: env.VITE_PUSHER_CLUSTER };

const container = document.getElementById('root');
if (!container) throw new Error('#root is missing from index.html');

createRoot(container, {
  // React 19 root error hooks report to Sentry (no-ops when Sentry is off).
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
}).render(
  <StrictMode>
    <Sentry.ErrorBoundary
      fallback={
        <div role="alert" className="wrap banner">
          <p>The tracker crashed. Reload the page to try again.</p>
        </div>
      }
    >
      <ServicesContext value={{ api, auth }}>
        <App realtime={realtime} pollMs={env.VITE_POLL_MS} />
      </ServicesContext>
    </Sentry.ErrorBoundary>
  </StrictMode>,
);
