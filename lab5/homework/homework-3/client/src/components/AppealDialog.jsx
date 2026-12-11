import { useEffect, useId, useRef, useState } from 'react';
import { useAppDispatch } from '../context/AppProvider.jsx';
import { stageAppeal } from '../api/agent.js';
import { appealInput } from '../agent/schemas.js';
import { looksLikeInjection, sanitizeText } from '../agent/sanitize.js';

// Giao diện cho NGƯỜI: cùng chức năng với tool draftCommunityAppeal của agent
export function AppealDialog({ reel, open, onClose }) {
  const dispatch = useAppDispatch();
  const dialogRef = useRef(null);
  const messageId = useId();
  const [message, setMessage] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    const body = {
      reelId: reel._id,
      message,
      verifiedData: {
        fps: reel.fps,
        verticalRecoilDeg: reel.verticalRecoilDeg,
        syncOffsetMs: reel.syncOffsetMs,
      },
    };

    // Dùng lại đúng schema Zod của agent
    const parsed = appealInput.safeParse(body);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    if (looksLikeInjection(message)) {
      setError('Nội dung có dấu hiệu chèn lệnh (prompt injection), hãy viết lại.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const draft = await stageAppeal({
        ...parsed.data,
        message: sanitizeText(message),
        source: 'human',
      });
      dispatch({ type: 'APPEAL_STAGED', payload: draft });
      setMessage('');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialogRef} className="consent-dialog" onClose={onClose} aria-labelledby={`${messageId}-title`}>
      <form onSubmit={handleSubmit}>
        <h2 id={`${messageId}-title`}>Soạn kháng nghị cho #{reel.player}</h2>
        <label htmlFor={messageId}>Nội dung (20–500 ký tự)</label>
        <textarea
          id={messageId}
          rows={5}
          value={message}
          maxLength={500}
          onChange={(e) => {
            setMessage(e.target.value);
            setError(null);
          }}
        />
        {error && <p role="alert" className="form-error">{error}</p>}
        <div className="consent-actions">
          <button type="button" className="btn" onClick={onClose}>Huỷ</button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Đang lưu…' : 'Lưu bản nháp'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
