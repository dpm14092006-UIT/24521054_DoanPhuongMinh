import { useId, useState } from 'react';
import { useAppDispatch } from '../../context/AppProvider.jsx';
import { useAuth } from '../../context/AuthProvider.jsx';
import { postMessage } from '../../api/chat.js';

export function MessageComposer({ roomId }) {
  const { user, canSignIn, signIn } = useAuth();
  const dispatch = useAppDispatch();
  const inputId = useId();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  // Chưa đăng nhập: chỉ được đọc, không được gửi
  if (!user) {
    return (
      <div className="composer composer--guest">
        <p>Đăng nhập để gửi tin nhắn.</p>
        {canSignIn && (
          <button type="button" className="btn btn--primary" onClick={() => signIn().catch(() => {})}>
            Đăng nhập Google
          </button>
        )}
      </div>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    setSending(true);
    setError(null);
    try {
      const idToken = await user.getIdToken(); // token mới nhất, Firebase tự làm mới khi sắp hết hạn
      const message = await postMessage(roomId, trimmed, idToken);
      dispatch({ type: 'APPEND_MESSAGE', payload: message });
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <label htmlFor={inputId} className="visually-hidden">Tin nhắn</label>
      <input
        id={inputId}
        className="composer-input"
        value={text}
        maxLength={1000}
        autoComplete="off"
        placeholder="Nhập tin nhắn…"
        onChange={(e) => setText(e.target.value)}
      />
      <button
        type="submit"
        className="chat-send-btn"
        aria-label="Gửi tin nhắn"
        disabled={sending || !text.trim()}
      >
        ➤
      </button>
      {error && <p role="alert" className="form-error composer-error">{error}</p>}
    </form>
  );
}
