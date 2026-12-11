import { API_URL } from './reels.js';

export async function fetchMessages(roomId, signal) {
  const res = await fetch(`${API_URL}/api/v2/rooms/${roomId}/messages`, { signal });
  if (!res.ok) throw new Error(`Không tải được tin nhắn (HTTP ${res.status})`);
  return res.json();
}

// Gửi tin kèm Firebase ID token trong header Authorization
export async function postMessage(roomId, text, idToken) {
  const res = await fetch(`${API_URL}/api/v2/rooms/${roomId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ text }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new Error('Phiên đăng nhập không hợp lệ, hãy đăng nhập lại.');
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}
