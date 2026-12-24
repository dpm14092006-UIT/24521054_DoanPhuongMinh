import { useCallback, useEffect, useReducer, useState } from 'react';
import { ApiError } from '../lib/api';
import { feedReducer, initialFeed, type FeedAction } from '../lib/feedState';
import { useServices } from '../lib/servicesContext';
import { PostSchema, VerifyEventSchema } from '../types/post';
import { useRealtimeChannel } from './useRealtimeChannel';

export const POSTS_CHANNEL = 'hw1-posts';

export function useSocialFeed(viewerUid: string | null) {
  const { api } = useServices();
  const [state, dispatch] = useReducer(feedReducer, initialFeed);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);

  // Initial page once (and again when the viewer changes, to refresh verifiedByMe). Aborted on unmount.
  useEffect(() => {
    const controller = new AbortController();
    api
      .listPosts(controller.signal)
      .then((posts) => {
        dispatch({ type: 'loaded', posts });
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof ApiError ? err.message : 'Could not load the feed.');
        setStatus('error');
      });
    return () => controller.abort();
  }, [api, viewerUid]);

  // Delta sync: one inserted document or one new count at a time, validated by Zod, deduplicated by _id.
  useRealtimeChannel(POSTS_CHANNEL, {
    inserted: (raw) => {
      const parsed = PostSchema.safeParse(raw);
      if (parsed.success) dispatch({ type: 'inserted', post: { ...parsed.data, verifiedByMe: false } });
    },
    verified: (raw) => {
      const parsed = VerifyEventSchema.safeParse(raw);
      if (parsed.success) dispatch({ type: 'verified', event: parsed.data });
    },
  });

  const run = useCallback((action: FeedAction) => dispatch(action), []);
  return { items: state.items, status, error, dispatch: run };
}
