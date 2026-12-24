import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initObservability } from './observability/sentry';
import './styles.css';

initObservability();

const root = document.getElementById('root');
if (!root) throw new Error('Thiếu #root trong index.html');
// React 19: createRoot (ReactDOM.render đã bị gỡ).
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
