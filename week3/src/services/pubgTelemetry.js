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
    const timer = window.setTimeout(resolve, 280);
    signal?.addEventListener('abort', () => {
      window.clearTimeout(timer);
      reject(new DOMException('Request aborted', 'AbortError'));
    }, { once: true });
  });

  const squad = PUBG_VN_SQUADS.find((item) => item.id === squadId);
  if (!squad) throw new Error('Squad not found.');

  return { ...squad, receivedAt: new Date().toISOString() };
}
