import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { AuthUserView } from '../lib/auth';
import type { FeedAction } from '../lib/feedState';
import { useServices } from '../lib/servicesContext';
import { checkUploadFile } from '../lib/uploadGuard';
import type { PendingPost } from '../types/post';
import type { Story } from '../types/story';
import { UploadFormSchema, type MediaPurpose } from '../types/upload';

interface EvidenceUploadFormProps {
  viewer: AuthUserView;
  dispatchFeed: (action: FeedAction) => void;
  onStoryCreated: (story: Story) => void;
}

type Phase = { kind: 'idle' } | { kind: 'uploading'; progress: number } | { kind: 'done'; message: string } | { kind: 'error'; message: string };

// Sign -> direct upload with a live progress bar -> save the CDN URL. Feed posts appear at once as an
// optimistic card that is replaced by the server copy (or removed if anything fails).
export function EvidenceUploadForm({ viewer, dispatchFeed, onStoryCreated }: EvidenceUploadFormProps) {
  const { api, upload } = useServices();
  const ids = { file: useId(), caption: useId(), error: useId() };
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [caption, setCaption] = useState('');
  const [purpose, setPurpose] = useState<MediaPurpose>('post');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [fieldError, setFieldError] = useState<'file' | 'caption' | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const fail = (message: string, field: 'file' | 'caption' | null = null) => {
    setFieldError(field);
    setPhase({ kind: 'error', message });
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const file = fileRef.current?.files?.[0];
    const guard = checkUploadFile(file);
    if (!guard.ok || !file) return fail(guard.ok ? 'Choose an image to upload.' : guard.message, 'file');
    const form = UploadFormSchema.safeParse({ caption, purpose });
    if (!form.success) return fail(form.error.issues[0]?.message ?? 'Check the form.', 'caption');

    setFieldError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    const tempId = `temp-${crypto.randomUUID()}`;
    const preview = URL.createObjectURL(file);
    const isPost = form.data.purpose === 'post';
    if (isPost) {
      const optimistic: PendingPost = {
        _id: tempId,
        authorUid: viewer.uid,
        username: viewer.displayName,
        caption: form.data.caption,
        mediaUrl: preview,
        createdAt: new Date().toISOString(),
        verifyCount: 0,
        verifiedByMe: false,
        pending: true,
        progress: 0,
      };
      dispatchFeed({ type: 'optimistic', post: optimistic });
    }
    setPhase({ kind: 'uploading', progress: 0 });

    try {
      const signed = await api.signUpload({ mimeType: guard.mimeType, size: file.size, purpose: form.data.purpose });
      const mediaUrl = await upload(
        file,
        signed,
        (progress) => {
          setPhase({ kind: 'uploading', progress });
          if (isPost) dispatchFeed({ type: 'progress', tempId, progress });
        },
        controller.signal,
      );
      if (isPost) {
        const post = await api.createPost({ caption: form.data.caption, mediaUrl });
        dispatchFeed({ type: 'confirmed', tempId, post });
      } else {
        onStoryCreated(await api.createStory({ label: form.data.caption, mediaUrl }));
      }
      setCaption('');
      if (fileRef.current) fileRef.current.value = '';
      setPhase({ kind: 'done', message: isPost ? 'Evidence posted.' : 'Story posted for 24 hours.' });
    } catch (err) {
      if (isPost) dispatchFeed({ type: 'failed', tempId });
      if (!controller.signal.aborted) fail(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      URL.revokeObjectURL(preview);
    }
  };

  const uploading = phase.kind === 'uploading';
  return (
    <section aria-labelledby="upload-heading" className="upload">
      <h2 id="upload-heading">Post evidence</h2>
      <form onSubmit={onSubmit} noValidate>
        <fieldset disabled={uploading}>
          <legend>Where should it appear?</legend>
          <label>
            <input type="radio" name="purpose" value="post" checked={purpose === 'post'} onChange={() => setPurpose('post')} /> Feed post
          </label>
          <label>
            <input type="radio" name="purpose" value="story" checked={purpose === 'story'} onChange={() => setPurpose('story')} /> 24-hour story
          </label>
        </fieldset>

        <label htmlFor={ids.file}>Evidence image (JPEG, PNG or WebP, max 5 MB)</label>
        <input
          id={ids.file}
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={uploading}
          aria-invalid={fieldError === 'file'}
          {...(fieldError === 'file' ? { 'aria-describedby': ids.error } : {})}
        />

        <label htmlFor={ids.caption}>{purpose === 'post' ? 'Caption' : 'Story label'}</label>
        <textarea
          id={ids.caption}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={purpose === 'post' ? 500 : 80}
          rows={3}
          disabled={uploading}
          aria-invalid={fieldError === 'caption'}
          {...(fieldError === 'caption' ? { 'aria-describedby': ids.error } : {})}
        />

        {uploading && (
          <>
            <progress max={100} value={phase.progress} aria-label="Upload progress" />
            <p role="status">Uploading {phase.progress}%</p>
          </>
        )}
        {phase.kind === 'error' && (
          <p id={ids.error} role="alert" className="error">
            {phase.message}
          </p>
        )}
        {phase.kind === 'done' && <p role="status">{phase.message}</p>}

        <button type="submit" disabled={uploading}>
          {uploading ? 'Uploading…' : 'Upload'}
        </button>
      </form>
    </section>
  );
}
