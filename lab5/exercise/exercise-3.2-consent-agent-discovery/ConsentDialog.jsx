import { useRef } from "react";
import { ShieldAlert, X } from "lucide-react";
import styles from "./ConsentDialog.module.css";

export default function ConsentDialog({ request, dialogRef, onDecision }) {
  const rejectRef = useRef(null);
  const previewOnly = Boolean(request?.preview);

  const roomName = request?.roomId === "telemetry" ? "Telemetry room" : "Community room";

  return (
    <dialog
      className={styles.dialog}
      ref={dialogRef}
      aria-labelledby="consent-title"
      aria-describedby="consent-description"
      onCancel={(event) => {
        event.preventDefault();
        onDecision(false);
      }}
    >
      {request && (
        <div className={styles.content}>
          <div className={styles.topline}>
            <span className={styles.icon}><ShieldAlert aria-hidden="true" size={20} /></span>
            <button className={styles.close} type="button" aria-label="Reject and close" onClick={() => onDecision(false)}>
              <X aria-hidden="true" size={18} />
            </button>
          </div>
          <p className={styles.eyebrow}>{previewOnly ? "PREVIEW ONLY · NO REQUEST WILL BE SENT" : "AGENT ACTION · REVIEW REQUIRED"}</p>
          <h2 id="consent-title">{previewOnly ? "Consent preview" : "Send this message?"}</h2>
          <p className={styles.description} id="consent-description">
            {previewOnly
              ? <>This local preview shows the review step for a message to <strong>{roomName}</strong>. Either choice only closes the preview.</>
              : <>An AI agent wants to post to <strong>{roomName}</strong>. Review the exact text before it is sent.</>}
          </p>
          <blockquote className={styles.message}>{request.message}</blockquote>
          {previewOnly ? (
            <div className={styles.actions}>
              <button ref={rejectRef} data-consent-reject="true" className={styles.reject} type="button" onClick={() => onDecision(false)}>Dismiss preview</button>
              <button className={styles.approve} type="button" onClick={() => onDecision(true)}>Close preview</button>
            </div>
          ) : (
            <div className={styles.actions}>
              <button ref={rejectRef} data-consent-reject="true" className={styles.reject} type="button" onClick={() => onDecision(false)}>Reject</button>
              <button className={styles.approve} type="button" onClick={() => onDecision(true)}>Approve and send</button>
            </div>
          )}
          <p className={styles.footer}>{previewOnly ? "Preview only · no message will be sent." : "Nothing is sent until you approve."}</p>
        </div>
      )}
    </dialog>
  );
}
