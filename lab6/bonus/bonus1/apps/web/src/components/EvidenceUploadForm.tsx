import type { User } from 'firebase/auth';
import { type FormEvent, useId, useState } from 'react';
import { createPost, uploadImage } from '../lib/api';
import { CaptionSchema, type FeedPost, ImageSchema } from '../types/post';

interface Props {
  user: User | null;
  upsert: (post: FeedPost) => void;
  rollback: (clientRequestId: string) => void;
}

export function EvidenceUploadForm({ user, upsert, rollback }: Props) {
  const captionId = useId();
  const fileId = useId();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const caption = CaptionSchema.safeParse(data.get('caption'));
    const image = ImageSchema.safeParse(data.get('image'));
    if (!caption.success) return setError(caption.error.issues[0]?.message ?? 'Mô tả không hợp lệ');
    if (!image.success) return setError(image.error.issues[0]?.message ?? 'Ảnh không hợp lệ');
    if (!user) return setError('Bạn cần đăng nhập trước khi đăng bài');

    setError('');
    setProgress(0);
    const clientRequestId = crypto.randomUUID();
    const preview = URL.createObjectURL(image.data);
    // Optimistic update: hiện bài ngay, đánh dấu "đang gửi"
    upsert({
      _id: clientRequestId, clientRequestId, authorUid: user.uid, username: user.displayName ?? 'Bạn',
      caption: caption.data, mediaUrl: preview, createdAt: new Date().toISOString(), pending: true,
    });
    try {
      const mediaUrl = await uploadImage(image.data, setProgress);
      upsert(await createPost({ caption: caption.data, mediaUrl, clientRequestId }));
      form.reset();
    } catch (err) {
      rollback(clientRequestId); // hỏng thì gỡ bài tạm xuống
      setError(err instanceof Error ? err.message : 'Đăng bài thất bại');
    } finally {
      URL.revokeObjectURL(preview);
      setProgress(null);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} noValidate>
      <h2>Gửi minh chứng</h2>
      <label htmlFor={captionId}>Mô tả</label>
      <textarea id={captionId} name="caption" rows={3} maxLength={500} />
      <label htmlFor={fileId}>Ảnh (JPEG, PNG, WebP, tối đa 5MB)</label>
      <input id={fileId} name="image" type="file" accept="image/jpeg,image/png,image/webp" />
      <button type="submit" disabled={progress !== null}>
        {progress === null ? 'Đăng bài' : 'Đang gửi…'}
      </button>
      {progress !== null && (
        <p>
          <progress aria-label="Tiến độ tải ảnh" max={100} value={progress} /> {progress}%
        </p>
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}
