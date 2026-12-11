import { useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthProvider.jsx';

const timeFormat = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' });

export function MessageList({ messages, status, error }) {
  const { user } = useAuth();
  const endRef = useRef(null);

  // Có tin mới thì cuộn xuống cuối (đồng bộ DOM => đây là chỗ đúng để dùng useEffect)
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  return (
    // role="log" + aria-live: trình đọc màn hình tự đọc tin nhắn mới
    <div className="message-list" role="log" aria-live="polite" aria-label="Tin nhắn trong phòng">
      {status === 'loading' && <p className="chat-note">Đang tải tin nhắn…</p>}
      {status === 'error' && <p className="chat-note" role="alert">{error}</p>}
      {status === 'ready' && messages.length === 0 && (
        <p className="chat-note">Chưa có tin nhắn nào. Hãy là người đầu tiên!</p>
      )}

      <ol className="messages">
        {messages.map((m) => (
          <li
            key={m._id}
            className={`chat-bubble${m.senderUid === user?.uid ? ' chat-bubble--mine' : ''}`}
          >
            <p className="bubble-meta">
              <strong>{m.senderName}</strong>{' '}
              <time dateTime={m.createdAt}>{timeFormat.format(new Date(m.createdAt))}</time>
            </p>
            <p className="bubble-text">{m.text}</p>
          </li>
        ))}
      </ol>
      <div ref={endRef} />
    </div>
  );
}
