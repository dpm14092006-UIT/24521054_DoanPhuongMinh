import { useEffect, useState } from 'react';
import { useServices } from '../lib/servicesContext';
import { StorySchema, type Story } from '../types/story';
import { useRealtimeChannel } from './useRealtimeChannel';

export const STORIES_CHANNEL = 'hw1-stories';

export function useStories() {
  const { api } = useServices();
  const [stories, setStories] = useState<Story[]>([]);
  const [failed, setFailed] = useState(false);
  // Re-evaluated once a minute so a story disappears when its 24 hours are up, without a reload.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api
      .listStories(controller.signal)
      .then((list) => setStories((prev) => mergeStories(prev, list)))
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [api]);

  useRealtimeChannel(STORIES_CHANNEL, {
    inserted: (raw) => {
      const parsed = StorySchema.safeParse(raw);
      if (parsed.success) setStories((prev) => mergeStories(prev, [parsed.data]));
    },
  });

  const add = (story: Story) => setStories((prev) => mergeStories(prev, [story]));
  const active = stories.filter((s) => Date.parse(s.expiresAt) > now);
  return { stories: active, failed, add };
}

export function mergeStories(prev: Story[], incoming: Story[]): Story[] {
  const map = new Map(prev.map((s) => [s._id, s]));
  for (const s of incoming) map.set(s._id, s);
  return [...map.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
