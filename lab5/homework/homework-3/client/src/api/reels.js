export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000';

// Mã ẩn danh của trình duyệt này, lưu trong localStorage
export function getVoterId() {
  try {
    let id = localStorage.getItem('voterId');
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem('voterId', id);
    }
    return id;
  } catch {
    return 'anonymous';
  }
}

export async function fetchReels(signal) {
  const res = await fetch(`${API_URL}/api/v2/reels`, {
    signal, // AbortController: huỷ request nếu component bị gỡ
    headers: { 'X-Voter-Id': getVoterId() },
  });
  if (!res.ok) throw new Error(`Không tải được dữ liệu (HTTP ${res.status})`);
  return res.json();
}

// Trả về { status, data } để component phân biệt 200 / 409 / lỗi khác
export async function endorseReel(id) {
  const res = await fetch(`${API_URL}/api/v2/reels/${id}/signatures`, {
    method: 'POST',
    headers: { 'X-Voter-Id': getVoterId() },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
