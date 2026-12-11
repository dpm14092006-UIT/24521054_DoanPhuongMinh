import { API_URL } from './reels.js';

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

export const fetchTelemetry = (reelId, signal) =>
  request(`/api/v2/reels/${reelId}/telemetry`, { signal });

export const fetchBanTimeline = (reelId, signal) =>
  request(`/api/v2/reels/${reelId}/ban-timeline`, { signal });

// Lưu bản nháp kháng nghị (staged). body = { reelId, message, verifiedData, source }
export const stageAppeal = (body, signal) =>
  request('/api/v2/appeals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
