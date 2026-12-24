import type { User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type Draft, NetworkError, submitDraft } from '../lib/api';
import { deleteDraft, listDrafts, saveDraft } from '../lib/offlineQueue';
import type { FeedPost } from '../types/post';

export function useOfflineQueue(user: User | null, upsert: (post: FeedPost) => void) {
  const uid = user?.uid;
  const [queued, setQueued] = useState<FeedPost[]>([]);
  const urls = useRef(new Map<string, string>());
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    const drafts = uid ? await listDrafts(uid) : [];
    const alive = new Set(drafts.map((d) => d.clientRequestId));
    for (const [id, url] of urls.current) {
      if (!alive.has(id)) {
        URL.revokeObjectURL(url);
        urls.current.delete(id);
      }
    }
    setQueued(drafts.map((d) => {
      const url = urls.current.get(d.clientRequestId) ?? URL.createObjectURL(d.file);
      urls.current.set(d.clientRequestId, url);
      return {
        _id: d.clientRequestId, clientRequestId: d.clientRequestId, authorUid: d.uid, username: d.username,
        caption: d.caption, mediaUrl: url, createdAt: d.createdAt, queued: true, queueError: d.error,
      };
    }));
  }, [uid]);

  const flush = useCallback(async () => {
    if (!uid || busy.current) return;
    busy.current = true;
    try {
      for (const draft of await listDrafts(uid)) {
        try {
          upsert(await submitDraft(draft));
          await deleteDraft(draft.clientRequestId);
        } catch (err) {
          if (err instanceof NetworkError) break;
          await saveDraft({ ...draft, error: err instanceof Error ? err.message : 'Lỗi không rõ' });
        }
      }
    } finally {
      busy.current = false;
      await refresh();
    }
  }, [uid, upsert, refresh]);

  useEffect(() => {
    const go = () => void flush().catch(() => {});
    void refresh().then(go, () => {});
    window.addEventListener('online', go);
    return () => window.removeEventListener('online', go);
  }, [flush, refresh]);

  const enqueue = useCallback(async (draft: Draft) => {
    await saveDraft(draft);
    await refresh();
  }, [refresh]);

  const discard = useCallback(async (id: string) => {
    await deleteDraft(id);
    await refresh();
  }, [refresh]);

  return { queued, enqueue, flush, discard };
}
