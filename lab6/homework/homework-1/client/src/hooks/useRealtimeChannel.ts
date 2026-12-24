import { useEffect, useRef } from 'react';
import { useServices } from '../lib/servicesContext';

export type EventHandlers = Record<string, (data: unknown) => void>;

// One subscription per mounted component, with full cleanup (unbind_all + unsubscribe + disconnect)
// so StrictMode's double mount and route changes never leave a second live socket behind.
export function useRealtimeChannel(channelName: string, handlers: EventHandlers): void {
  const { realtime } = useServices();
  // Latest handlers live in a ref: the socket is not re-created when a handler identity changes,
  // and handlers never read stale state (no stale closure).
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!realtime) return undefined;
    const client = realtime();
    const channel = client.subscribe(channelName);
    for (const event of Object.keys(handlersRef.current)) {
      channel.bind(event, (data) => handlersRef.current[event]?.(data));
    }
    return () => {
      channel.unbind_all();
      client.unsubscribe(channelName);
      client.disconnect();
    };
  }, [realtime, channelName]);
}
