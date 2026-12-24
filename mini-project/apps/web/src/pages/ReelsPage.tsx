import { ReelListSchema, type Reel } from '@s3t/contracts';
import { useEffect, useRef } from 'react';
import { SampleNotice } from '../components/SampleNotice';
import { MAGAZINE, RECOIL_PATTERN, recoilPolyline, shotsAt } from '../lib/telemetry';
import { useApiData } from '../lib/useApiData';
import { usePageTitle } from '../lib/usePageTitle';
import { runVideoCommand, videoCommand } from '../lib/videoKeys';

type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: { presentedFrames: number; mediaTime: number }) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

/**
 * HUD 60fps: requestVideoFrameCallback chạy đúng nhịp khung hình video, không setState mỗi khung
 * (ghi thẳng vào DOM qua ref) để không làm React render lại 60 lần/giây.
 */
function ReelPlayer({ reel }: { reel: Reel }) {
  const videoRef = useRef<FrameVideo>(null);
  const hudRef = useRef<HTMLOutputElement>(null);
  const traceRef = useRef<SVGPolylineElement>(null);
  const recoilRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onKey = (e: KeyboardEvent) => {
      const cmd = videoCommand(e);
      if (!cmd) return;
      e.preventDefault();
      runVideoCommand(v, cmd);
    };
    v.addEventListener('keydown', onKey);
    return () => v.removeEventListener('keydown', onKey);
  }, [reel._id]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v?.requestVideoFrameCallback) {
      if (hudRef.current) hudRef.current.textContent = 'Trình duyệt không hỗ trợ đo khung hình';
      return;
    }
    let handle = 0;
    let last = { t: 0, frames: 0 };
    const tick = (now: number, meta: { presentedFrames: number; mediaTime: number }) => {
      // Đường giật cập nhật mỗi khung, ghi thẳng vào SVG.
      const shots = shotsAt(meta.mediaTime);
      traceRef.current?.setAttribute('points', recoilPolyline(shots));
      const point = RECOIL_PATTERN[shots - 1];
      if (recoilRef.current && point) recoilRef.current.textContent = `Viên ${shots}/${MAGAZINE} · ngang ${point.x.toFixed(2)}° · dọc ${point.y.toFixed(2)}°`;
      if (now - last.t >= 500) {
        const fps = last.t ? Math.round(((meta.presentedFrames - last.frames) * 1000) / (now - last.t)) : 0;
        if (hudRef.current) hudRef.current.textContent = `${fps} fps · khung ${meta.presentedFrames} · ${meta.mediaTime.toFixed(1)} s`;
        last = { t: now, frames: meta.presentedFrames };
      }
      handle = v.requestVideoFrameCallback?.(tick) ?? 0;
    };
    handle = v.requestVideoFrameCallback(tick);
    return () => v.cancelVideoFrameCallback?.(handle);
  }, [reel._id]);

  return (
    <figure className="reel">
      <video ref={videoRef} tabIndex={0} aria-describedby={`keys-${reel._id}`} src={reel.videoUrl} poster={reel.posterUrl} controls playsInline muted loop preload="metadata" width={360} height={640}>
        <track kind="captions" src="/media/reel-mau.vi.vtt" srcLang="vi" label="Tiếng Việt" default />
      </video>
      <div className="recoil">
        <svg viewBox="0 0 120 120" role="img" aria-label="Sơ đồ đường giật súng (dữ liệu mẫu)">
          <line x1="60" y1="8" x2="60" y2="112" className="recoil-axis" />
          <line x1="8" y1="108" x2="112" y2="108" className="recoil-axis" />
          <polyline ref={traceRef} points={recoilPolyline(1)} className="recoil-trace" />
        </svg>
        <p>
          <strong>Recoil Telemetry HUD</strong> (dữ liệu mẫu)
        </p>
        <p ref={recoilRef} className="recoil-read">
          Viên 1/{MAGAZINE} · ngang 0.00° · dọc 0.00°
        </p>
      </div>
      <figcaption>
        {/* aria-live off: số đổi liên tục, không để trình đọc màn hình đọc lại mỗi nửa giây */}
        {reel.title} <output ref={hudRef} className="hud" aria-live="off" aria-label="Thông số phát video">0 fps</output>
        <p id={`keys-${reel._id}`} className="muted">
          Khi đang chọn video: K phát hoặc dừng, J lùi 2 giây, L tới 2 giây, M bật tắt tiếng.
        </p>
      </figcaption>
    </figure>
  );
}

export default function ReelsPage() {
  usePageTitle('Reels');
  const { data: reels, error } = useApiData('/reels', ReelListSchema);
  return (
    <>
      <h1>Reels</h1>
      {reels?.some((r) => r.isSample) && <SampleNotice />}
      {error && <p role="alert" className="error">{error}</p>}
      {reels?.map((r) => <ReelPlayer key={r._id} reel={r} />)}
    </>
  );
}
