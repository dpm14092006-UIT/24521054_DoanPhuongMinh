import { useState } from "react";
import { Hash, MessageCircle, Send, ShieldCheck, Wifi, WifiOff } from "lucide-react";
import { useAppDispatch, useAppState } from "../exercise-0.1-split-context/AppProvider.jsx";
import { useRealtimeRoom } from "../exercise-2.1-auth-realtime/useRealtimeRoom.js";
import chatStyles from "./ChatWorkspace.module.css";
import { postMessageToApi } from "./chatApi.js";

const roomOptions = [
  { id: "telemetry", name: "Telemetry room", description: "Discuss clip review notes" },
  { id: "community", name: "Community room", description: "Coordinate appeal follow-up" },
];

export default function ChatWorkspace({ onPreviewConsent }) {
  const { activeRoom, messages, user } = useAppState();
  const dispatch = useAppDispatch();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pusherConfigured = Boolean(import.meta.env.VITE_PUSHER_KEY && import.meta.env.VITE_PUSHER_CLUSTER);
  const room = roomOptions.find((option) => option.id === activeRoom) || roomOptions[0];
  const roomMessages = messages.filter((message) => message.roomId === activeRoom);

  useRealtimeRoom(activeRoom);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    if (!user) {
      setError("Sign in with Google before sending a message.");
      return;
    }

    setError("");
    setNotice("");
    setSending(true);
    try {
      const savedMessage = await postMessageToApi(activeRoom, draft, undefined);
      dispatch({ type: "APPEND_MESSAGE", payload: savedMessage });
      setDraft("");
      if (!pusherConfigured) setNotice("Saved to MongoDB. Configure Pusher to receive cross-tab live updates.");
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className={chatStyles.workspace} aria-labelledby="chat-title">
      <div className={chatStyles.heading}>
        <div>
          <p className="eyebrow">03 / COMMUNITY REVIEW</p>
          <h2 id="chat-title"><MessageCircle aria-hidden="true" size={23} /> Community workspace</h2>
        </div>
        <span className={`${chatStyles.connection} ${pusherConfigured ? chatStyles.connectionLive : ""}`}>
          {pusherConfigured ? <Wifi aria-hidden="true" size={14} /> : <WifiOff aria-hidden="true" size={14} />}
          {pusherConfigured ? "PUSHER CLIENT READY" : "REALTIME OFFLINE"}
        </span>
      </div>

      {!user && import.meta.env.DEV && onPreviewConsent && (
        <div className={chatStyles.previewControl}>
          <span>Firebase is not configured in this preview.</span>
          <button className="quiet-button" type="button" onClick={onPreviewConsent}>Preview consent gate</button>
        </div>
      )}

      <div className={chatStyles.layout}>
        <aside className={chatStyles.rail} aria-label="Chat rooms">
          <p className={chatStyles.railLabel}>ROOMS <span>02</span></p>
          {roomOptions.map((option) => (
            <button
              className={`${chatStyles.roomButton} ${activeRoom === option.id ? chatStyles.roomButtonActive : ""}`}
              key={option.id}
              type="button"
              aria-pressed={activeRoom === option.id}
              onClick={() => {
                dispatch({ type: "SET_ROOM", payload: option.id });
                setError(""); setNotice("");
              }}
            >
              <Hash aria-hidden="true" size={15} />
              <span><strong>{option.name}</strong><small>{option.description}</small></span>
            </button>
          ))}
          <div className={chatStyles.privacyNote}>
            <ShieldCheck aria-hidden="true" size={16} />
            <p>Sending requires Google sign-in. Messages are stored with the verified account ID.</p>
          </div>
        </aside>

        <div className={chatStyles.panel}>
          <header className={chatStyles.roomHeader}>
            <div><p className={chatStyles.roomKicker}>CURRENT CHANNEL</p><h3>{room.name}</h3></div>
            <span className={chatStyles.messageCount}>{roomMessages.length} {roomMessages.length === 1 ? "message" : "messages"}</span>
          </header>

          <div className={chatStyles.messageLog} role="log" aria-live="polite" aria-relevant="additions text" aria-label={`${room.name} messages`}>
            {roomMessages.length === 0 ? (
              <div className={chatStyles.emptyLog}>
                <span><MessageCircle aria-hidden="true" size={20} /></span>
                <p>No new messages in this room.</p>
                <small>Messages appear here after they are sent or arrive through the live channel.</small>
              </div>
            ) : roomMessages.map((message) => {
              const mine = message.senderUid && message.senderUid === user?.uid;
              return (
                <article className={`${chatStyles.message} ${mine ? chatStyles.messageMine : ""}`} key={message._id}>
                  <div className={chatStyles.messageAvatar} aria-hidden="true">{(message.senderName || "U").trim().slice(0, 1).toUpperCase()}</div>
                  <div className={chatStyles.messageBody}>
                    <div className={chatStyles.messageMeta}><strong>{message.senderName || "Community member"}</strong><time>{message.createdAt ? new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "now"}</time></div>
                    <p>{message.text}</p>
                  </div>
                </article>
              );
            })}
          </div>

          <form className={chatStyles.composer} onSubmit={handleSubmit}>
            {error && <p className={chatStyles.formError} role="alert">{error}</p>}
            {notice && <p className={chatStyles.formNotice} role="status">{notice}</p>}
            <label className="visually-hidden" htmlFor="chat-message">Write a message</label>
            <textarea id="chat-message" value={draft} maxLength={2000} rows={2} placeholder={user ? "Share a review note…" : "Sign in to write a message…"} onChange={(event) => setDraft(event.target.value)} disabled={!user || sending} />
            <div className={chatStyles.composerFooter}>
              <span>{draft.length} / 2000 <i>·</i> Be respectful; message text is public in this demo.</span>
              <button className="primary-button" type="submit" disabled={!user || sending || !draft.trim()}>
                <Send aria-hidden="true" size={15} /> {sending ? "Sending…" : "Send message"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
