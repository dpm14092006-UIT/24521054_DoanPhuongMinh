import type { User } from 'firebase/auth';
import { type FormEvent, startTransition, useId, useState } from 'react';
import { type Draft, NetworkError, submitDraft } from '../lib/api';
import { CaptionSchema, type FeedPost, ImageSchema } from '../types/post';

interface Props {
  user: User | null;
  addOptimistic: (post: FeedPost) => void;
  upsert: (post: FeedPost) => void;
  enqueue: (draft: Draft) => Promise<void>;
}

export function EvidenceUploadForm({ user, addOptimistic, upsert, enqueue }: Props) {
  const captionId = useId();
  const fileId = useId();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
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
    const draft: Draft = {
      clientRequestId: crypto.randomUUID(), uid: user.uid, username: user.displayName ?? 'Bạn',
      caption: caption.data, file: image.data, createdAt: new Date().toISOString(),
    };
    const preview = URL.createObjectURL(draft.file);
    startTransition(async () => {
      addOptimistic({
        _id: draft.clientRequestId, clientRequestId: draft.clientRequestId, authorUid: draft.uid, username: draft.username,
        caption: draft.caption, mediaUrl: preview, createdAt: draft.createdAt, pending: true,
      });
      try {
        const saved = await submitDraft(draft, setProgress);
        startTransition(() => upsert(saved));
        form.reset();
      } catch (err) {
        if (err instanceof NetworkError) {
          await enqueue(draft).then(
            () => form.reset(),
            () => setError('Mất mạng và không lưu được bài vào máy, hãy thử lại'),
          );
        } else {
          setError(err instanceof Error ? err.message : 'Đăng bài thất bại');
        }
      } finally {
        URL.revokeObjectURL(preview);
        setProgress(null);
      }
    });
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
