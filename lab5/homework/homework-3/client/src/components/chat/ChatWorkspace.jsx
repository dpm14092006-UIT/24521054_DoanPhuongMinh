import { useEffect, useState } from 'react';
import { useAppDispatch, useAppState } from '../../context/AppProvider.jsx';
import { useRealtimeRoom } from '../../hooks/useRealtimeRoom.js';
import { fetchMessages } from '../../api/chat.js';
import { ROOMS } from '../../lib/rooms.js';
import { MessageList } from './MessageList.jsx';
import { MessageComposer } from './MessageComposer.jsx';
import '../../styles/ChatWorkspace.css';

export function ChatWorkspace() {
  const { activeRoom, messages, chatStatus, chatError } = useAppState();
  const dispatch = useAppDispatch();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useRealtimeRoom(activeRoom); // 1 WebSocket cho phòng đang mở

  // Tải lịch sử khi đổi phòng; huỷ request cũ nếu đổi phòng giữa chừng
  useEffect(() => {
    const controller = new AbortController();
    dispatch({ type: 'MESSAGES_LOADING' });
    fetchMessages(activeRoom, controller.signal)
      .then((data) =>
        dispatch({ type: 'MESSAGES_LOADED', payload: { roomId: activeRoom, messages: data } })
      )
      .catch((err) => {
        if (err.name !== 'AbortError') dispatch({ type: 'MESSAGES_ERROR', payload: err.message });
      });
    return () => controller.abort();
  }, [activeRoom, dispatch]);

  const room = ROOMS.find((r) => r.id === activeRoom);

  function selectRoom(roomId) {
    dispatch({ type: 'SET_ROOM', payload: roomId });
    setDrawerOpen(false);
  }

  return (
    <div className="chat-workspace-container">
      <div className="chat-workspace">
        {/* Nút mở danh sách phòng: chỉ hiện khi khung chat hẹp hơn 600px */}
        <button
          type="button"
          className="drawer-toggle"
          aria-expanded={drawerOpen}
          aria-controls="room-drawer"
          onClick={() => setDrawerOpen((open) => !open)}
        >
          ☰ Phòng chat
        </button>

        <nav id="room-drawer" className="chat-drawer" data-open={drawerOpen} aria-label="Danh sách phòng">
          <ul className="room-list">
            {ROOMS.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className="room-btn"
                  aria-current={r.id === activeRoom ? 'true' : undefined}
                  onClick={() => selectRoom(r.id)}
                >
                  <span className="room-name">{r.name}</span>
                  <span className="room-desc">{r.description}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <section className="chat-main" aria-labelledby="room-title">
          <header className="chat-room-header">
            <h2 id="room-title">{room.name}</h2>
            <p>{room.description}</p>
          </header>
          <MessageList messages={messages} status={chatStatus} error={chatError} />
          <MessageComposer roomId={activeRoom} />
        </section>
      </div>
    </div>
  );
}
