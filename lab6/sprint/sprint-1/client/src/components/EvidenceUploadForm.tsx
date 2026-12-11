import { useId } from 'react';

// Sprint 1: chỉ dựng khung giao diện. Upload thật làm ở Sprint 2.
export function EvidenceUploadForm() {
  const capId = useId();
  const fileId = useId();
  return (
    <form onSubmit={e => e.preventDefault()}>
      <label htmlFor={capId}>Mô tả bằng chứng</label>
      <input id={capId} name="caption" />
      <label htmlFor={fileId}>Ảnh</label>
      <input id={fileId} type="file" accept="image/jpeg,image/png,image/webp" />
      <button type="submit">Đăng</button>
    </form>
  );
}
