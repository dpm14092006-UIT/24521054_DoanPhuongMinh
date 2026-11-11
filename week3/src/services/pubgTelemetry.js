import { PUBG_VN_SQUADS } from '../data/pubgSquads.js';

export async function fetchKraftonPubgTelemetry(squadId, { signal } = {}) {
  const endpoint = import.meta.env.VITE_PUBG_TELEMETRY_ENDPOINT;

  if (endpoint) {
    const url = new URL(endpoint, window.location.origin);
    url.searchParams.set('squadId', squadId);
    const response = await fetch(url, { signal, cache: 'no-store' });
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.message || `HTTP Error ${response.status}`);
    }

    return payload;
  }

  await new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Request aborted', 'AbortError'));
      return;
    }

    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Request aborted', 'AbortError'));
    };
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, 280);
    signal?.addEventListener('abort', onAbort, { once: true });
  });

  const squad = PUBG_VN_SQUADS.find((item) => item.id === squadId);
  if (!squad) throw new Error('Squad not found.');

  return { ...squad, receivedAt: new Date().toISOString() };
}
