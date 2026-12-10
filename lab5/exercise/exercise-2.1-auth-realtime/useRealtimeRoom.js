import { useEffect } from "react";
import Pusher from "pusher-js";
import { useAppDispatch } from "../exercise-0.1-split-context/AppProvider.jsx";

const key = import.meta.env.VITE_PUSHER_KEY;
const cluster = import.meta.env.VITE_PUSHER_CLUSTER;

export function useRealtimeRoom(roomId) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!roomId || !key || !cluster) return undefined;

    const client = new Pusher(key, { cluster, forceTLS: true });
    const channelName = `room-${roomId}`;
    const channel = client.subscribe(channelName);
    const handleMessage = (message) => dispatch({ type: "APPEND_MESSAGE", payload: message });

    channel.bind("chat-message", handleMessage);
    return () => {
      channel.unbind("chat-message", handleMessage);
      client.unsubscribe(channelName);
      client.disconnect();
    };
  }, [roomId, dispatch]);
}
