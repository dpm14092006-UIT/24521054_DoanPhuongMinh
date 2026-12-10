import { useEffect, useRef, useState } from 'react';
import { useAppDispatch } from '../context/AppProvider.jsx';
import { endorseReel } from '../api/reels.js';
import { RecoilTelemetryHud } from './RecoilTelemetryHud.jsx';
import { TelemetryTicker } from './TelemetryTicker.jsx';
import { AppealDialog } from './AppealDialog.jsx';

export function ReelCard({ reel }) {
  const dispatch = useAppDispatch();
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(true); // tắt tiếng sẵn để trình duyệt cho tự phát
  const [sending, setSending] = useState(false);
  const [appealOpen, setAppealOpen] = useState(false); // HW2

  // Tự phát khi clip hiện >= 75% màn hình, tự dừng khi lướt qua
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        const video = videoRef.current;
        if (!video) return;
        if (entry.isIntersecting) {
          // play() trả về Promise, có thể bị chặn -> phải .catch()
          video.play().catch(() => {
            video.muted = true;
            setMuted(true);
          });
        } else {
          video.pause();
        }
      },
      { threshold: 0.75 }
    );
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect(); // dọn dẹp: tránh rò rỉ bộ nhớ
  }, []);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  }

  // Bước 9: ký tên, phân biệt 200 / 409 / lỗi khác
  async function handleEndorse() {
    setSending(true);
    try {
      const { status, data } = await endorseReel(reel._id);
      if (status === 200) dispatch({ type: 'ENDORSE_SUCCESS', payload: data });
      else if (status === 409) dispatch({ type: 'ENDORSE_DUPLICATE', payload: reel._id });
      else dispatch({ type: 'ENDORSE_ERROR', payload: data.error ?? `Lỗi HTTP ${status}` });
    } catch {
      dispatch({ type: 'ENDORSE_ERROR', payload: 'Không kết nối được server' });
    } finally {
      setSending(false);
    }
  }

  return (
    <article className="reel" ref={containerRef} aria-label={reel.title}>
      <video
        ref={videoRef}
        className="reel-video"
        src={reel.videoUrl}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      <RecoilTelemetryHud telemetry={reel} zone={reel.serverZone} />

      <div className="reel-info">
        <p className="reel-tag">#{reel.player} · {reel.stage}</p>
        <h2 className="reel-title">{reel.title}</h2>
        {reel.caseNote && <p className="reel-note">{reel.caseNote}</p>}
      </div>

      <div className="reel-actions">
        <button type="button" className="icon-btn" aria-pressed={isPlaying}
          aria-label="Phát / tạm dừng clip" onClick={togglePlay}>
          {isPlaying ? '❚❚' : '▶'}
        </button>
        <button type="button" className="icon-btn" aria-pressed={!muted}
          aria-label="Bật / tắt tiếng" onClick={toggleMute}>
          {muted ? '🔇' : '🔊'}
        </button>
        <button type="button" className="icon-btn endorse-btn"
          aria-pressed={reel.endorsedByMe}
          aria-label={`Ký tên ủng hộ, hiện có ${reel.endorsements} chữ ký`}
          disabled={sending} onClick={handleEndorse}>
          ✊<span className="endorse-count">{reel.endorsements}</span>
        </button>
        <button type="button" className="icon-btn" aria-label="Soạn kháng nghị"
          aria-haspopup="dialog" onClick={() => setAppealOpen(true)}>
          📝
        </button>
      </div>

      <TelemetryTicker
        items={[
          `fps ${reel.fps}`,
          `verticalRecoilDeg ${reel.verticalRecoilDeg}°`,
          `syncOffsetMs ${reel.syncOffsetMs}`,
          '#JusticeForHimassTanVuu',
        ]}
      />
      <AppealDialog reel={reel} open={appealOpen} onClose={() => setAppealOpen(false)} />
    </article>
  );
}
