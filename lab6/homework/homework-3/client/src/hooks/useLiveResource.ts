// Fetch-once + realtime + polling safety net, shared by the tracker and the stories feed.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../lib/api';

export interface LiveResource<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
  /** Apply a value pushed over realtime or returned by a write. */
  apply: (updater: (current: T | null) => T) => void;
}

function message(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong while loading. Try again.';
}

export function useLiveResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  merge: (current: T | null, incoming: T) => T,
  pollMs: number,
): LiveResource<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  const mergeRef = useRef(merge);
  useEffect(() => {
    loadRef.current = load;
    mergeRef.current = merge;
  });

  const run = useCallback(async (signal: AbortSignal) => {
    try {
      const value = await loadRef.current(signal);
      if (signal.aborted) return;
      setData((current) => mergeRef.current(current, value));
      setError(null);
    } catch (err) {
      if (signal.aborted) return;
      setError(message(err));
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  const reload = useCallback(() => run(new AbortController().signal), [run]);

  useEffect(() => {
    const controller = new AbortController();
    void run(controller.signal);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void run(controller.signal);
    }, pollMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void run(controller.signal);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [run, pollMs]);

  const apply = useCallback((updater: (current: T | null) => T) => {
    setData(updater);
    setError(null);
    setLoading(false);
  }, []);

  return { data, error, loading, reload, apply };
}
