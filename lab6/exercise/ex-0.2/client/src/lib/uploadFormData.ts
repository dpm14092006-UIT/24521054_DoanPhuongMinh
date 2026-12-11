// Dùng FormData có sẵn của trình duyệt (KHÔNG import gói 'form-data' của Node)
// và KHÔNG tự đặt header Content-Type: trình duyệt tự thêm boundary.
export async function uploadFormData(caption: string, file: File) {
  const fd = new FormData();
  fd.append('caption', caption);
  fd.append('file', file);
  return fetch('/api/upload', { method: 'POST', body: fd });
}
