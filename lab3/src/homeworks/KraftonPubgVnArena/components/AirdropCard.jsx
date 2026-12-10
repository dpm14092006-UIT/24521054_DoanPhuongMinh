import { usePubgAirdropTimer } from '../hooks/usePubgAirdropTimer.js';
import { getDropPhase } from '../utils/dropPhase.js';
import { formatCountdown, formatVnd } from '../utils/format.js';

const phaseLabels = {
  WARMUP: 'Chuẩn bị thả',
  AIRDROP_LIVE: 'Đang mở',
  LOOTED_OUT: 'Đã hết hàng',
  EXPIRED: 'Đã kết thúc',
};

export function AirdropCard({ drop, serverOffsetMs, claimState, onClaim }) {
  const opening = usePubgAirdropTimer(drop.dropEpochMs, serverOffsetMs);
  const closing = usePubgAirdropTimer(drop.expiresAtEpochMs, serverOffsetMs);
  const phase = getDropPhase(drop, Date.now() + serverOffsetMs);
  const timeLeft = phase === 'WARMUP' ? opening.remainingMs : closing.remainingMs;
  const pending = claimState?.status === 'pending';
  const claimed = claimState?.status === 'success';
  const disabled = phase !== 'AIRDROP_LIVE' || pending || claimed;

  return (
    <article className={`pvs-drop-card pvs-drop-card--${drop.kind}`}>
      <header className="pvs-drop-card__header">
        <span className="pvs-drop-card__icon" aria-hidden="true">
          {drop.kind === 'ticket' ? '✦' : '▦'}
        </span>
        <span className={`pvs-phase pvs-phase--${phase.toLowerCase()}`}>
          <span aria-hidden="true" />
          {phaseLabels[phase]}
        </span>
      </header>

      <p className="pvs-overline">{drop.kind === 'ticket' ? 'PVS FINALS ACCESS' : 'CONTRABAND DROP'}</p>
      <h3>{drop.title}</h3>
      <p className="pvs-drop-reward">{drop.reward}</p>

      <dl className="pvs-drop-facts">
        <div>
          <dt>{phase === 'WARMUP' ? 'Mở sau' : phase === 'EXPIRED' ? 'Trạng thái' : 'Thời gian còn lại'}</dt>
          <dd className="pvs-drop-timer" aria-live="off">
            {phase === 'LOOTED_OUT' ? '0 còn lại' : phase === 'EXPIRED' ? 'Đã đóng' : formatCountdown(timeLeft)}
          </dd>
        </div>
        <div>
          <dt>Còn lại</dt>
          <dd>{drop.remainingStock} <span>phần thưởng</span></dd>
        </div>
      </dl>

      <footer className="pvs-drop-card__footer">
        <p className="pvs-price">{formatVnd(drop.priceVnd)}</p>
        <button
          className="pvs-button pvs-button--claim"
          type="button"
          disabled={disabled}
          onClick={() => onClaim(drop.id)}
        >
          {pending ? 'Đang nhận…' : claimed ? 'Đã nhận' : phase === 'WARMUP' ? 'Sắp mở' : phase === 'LOOTED_OUT' ? 'Hết hàng' : phase === 'EXPIRED' ? 'Đã đóng' : 'Claim drop'}
        </button>
      </footer>

      {claimState?.message && (
        <p className={`pvs-claim-message pvs-claim-message--${claimState.status}`} role={claimState.status === 'error' ? 'alert' : 'status'}>
          {claimState.message}
        </p>
      )}
    </article>
  );
}
