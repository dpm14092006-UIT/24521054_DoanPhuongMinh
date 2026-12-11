import { useId, useState } from 'react';
import { auth } from '../lib/firebase';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:9000';
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

function putWithProgress(url: string, file: File, onProgress: (n: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload lỗi ${xhr.status}`)));
    xhr.onerror = () => reject(new Error('Mất mạng'));
    xhr.send(file);
  });
}

export function EvidenceUploadForm() {
  const capId = useId();
  const fileId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!file) return setError('Chưa chọn ảnh');
    if (!ALLOWED.includes(file.type)) return setError('Chỉ nhận JPG/PNG/WEBP');
    if (file.size > 5 * 1024 * 1024) return setError('Ảnh vượt quá 5MB');

    const token = await auth.currentUser?.getIdToken();
    if (!token) return setError('Bạn cần đăng nhập');

    setBusy(true);
    try {
      // 1. Xin URL có chữ ký
      const signRes = await fetch(`${API}/api/v2/media/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ mimeType: file.type, size: file.size }),
      });
      if (!signRes.ok) throw new Error(`Ký URL thất bại (${signRes.status})`);
      const { uploadUrl, publicUrl } = (await signRes.json()) as { uploadUrl: string; publicUrl: string };

      // 2. Đẩy ảnh thẳng lên R2
      await putWithProgress(uploadUrl, file, setProgress);

      // 3. Lưu bài vào MongoDB
      const postRes = await fetch(`${API}/api/v2/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ caption, mediaUrl: publicUrl }),
      });
      if (!postRes.ok) throw new Error(`Lưu bài thất bại (${postRes.status})`);

      setFile(null);
      setCaption('');
      setProgress(0);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor={capId}>Mô tả bằng chứng</label>
      <input id={capId} value={caption} onChange={e => setCaption(e.target.value)} required />
      <label htmlFor={fileId}>Ảnh</label>
      <input id={fileId} type="file" accept={ALLOWED.join(',')}
        onChange={e => setFile(e.target.files?.[0] ?? null)} disabled={busy} />
      <progress value={progress} max={100} aria-label="Tiến trình tải lên" />
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy || !file}>{busy ? 'Đang tải…' : 'Đăng'}</button>
    </form>
  );
}
