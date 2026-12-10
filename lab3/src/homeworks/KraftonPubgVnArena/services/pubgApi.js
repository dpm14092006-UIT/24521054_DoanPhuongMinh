async function readJson(response) {
  try {
    return await response.json();
  } catch {
    throw new Error('Máy chủ trả về dữ liệu không hợp lệ.');
  }
}

export class PubgApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = 'PubgApiError';
    this.status = status;
    this.payload = payload;
  }
}

async function requestJson(url, options) {
  const response = await fetch(url, {
    cache: 'no-store',
    ...options,
  });
  const payload = await readJson(response);

  if (!response.ok) {
    throw new PubgApiError(
      payload.message || `Yêu cầu thất bại (${response.status}).`,
      response.status,
      payload,
    );
  }

  return payload;
}

export async function fetchArenaSnapshot({ signal } = {}) {
  const requestStartedAt = Date.now();
  const payload = await requestJson('/api/drops', { signal });
  const requestFinishedAt = Date.now();
  const midpoint = requestStartedAt + (requestFinishedAt - requestStartedAt) / 2;

  return {
    drops: payload.drops,
    serverOffsetMs: payload.serverNowMs - midpoint,
  };
}

export function claimPubgDrop(dropId, claimId) {
  return requestJson(`/api/drops/${encodeURIComponent(dropId)}/claim`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': claimId,
    },
    body: JSON.stringify({ claimId }),
  });
}
