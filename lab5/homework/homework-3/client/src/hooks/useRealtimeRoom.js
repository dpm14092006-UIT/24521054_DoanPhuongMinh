import { useEffect } from 'react';
import Pusher from 'pusher-js';
import { useAppDispatch } from '../context/AppProvider.jsx';

// Nghe tin nhắn mới của 1 phòng qua Pusher.
// Dependency CHỈ [roomId, dispatch]: KHÔNG đưa mảng messages vào, nếu không
// mỗi tin nhắn đến sẽ đóng rồi mở lại WebSocket (lỗi rò rỉ của slide 16).
export function useRealtimeRoom(roomId) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const key = import.meta.env.VITE_PUSHER_KEY;
    if (!key) {
      console.warn('Thiếu VITE_PUSHER_KEY trong client/.env: tắt realtime');
      return;
    }

    const wsHost = import.meta.env.VITE_PUSHER_HOST; // tuỳ chọn, chỉ để test cục bộ
    const pusher = new Pusher(key, {
      cluster: import.meta.env.VITE_PUSHER_CLUSTER,
      ...(wsHost && { wsHost, wsPort: Number(import.meta.env.VITE_PUSHER_PORT), forceTLS: false, enabledTransports: ['ws'] }),
    });
    const channelName = `room-${roomId}`;
    const channel = pusher.subscribe(channelName);
    channel.bind('new-message', (data) => {
      dispatch({ type: 'APPEND_MESSAGE', payload: data });
    });

    // Bắt buộc dọn dẹp: không để socket cũ tồn tại khi đổi phòng / rời trang
    return () => {
      channel.unbind_all();
      pusher.unsubscribe(channelName);
      pusher.disconnect();
    };
  }, [roomId, dispatch]);
}
