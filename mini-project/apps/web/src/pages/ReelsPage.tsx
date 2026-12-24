import { ReelListSchema, type Reel } from '@s3t/contracts';
import { useEffect, useRef, useState } from 'react';
import { SampleNotice } from '../components/SampleNotice';
import { apiFetch, errorMessage } from '../lib/api';
import { usePageTitle } from '../lib/usePageTitle';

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

  useEffect(() => {
    const v = videoRef.current;
    if (!v?.requestVideoFrameCallback) {
      if (hudRef.current) hudRef.current.textContent = 'Trình duyệt không hỗ trợ đo khung hình';
      return;
    }
    let handle = 0;
    let last = { t: 0, frames: 0 };
    const tick = (now: number, meta: { presentedFrames: number; mediaTime: number }) => {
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
      <video ref={videoRef} src={reel.videoUrl} poster={reel.posterUrl} controls playsInline muted loop preload="metadata" width={360} height={640}>
        <track kind="captions" src="/media/reel-mau.vi.vtt" srcLang="vi" label="Tiếng Việt" default />
      </video>
      <figcaption>
        {reel.title} <output ref={hudRef} className="hud" aria-label="Thông số phát video">0 fps</output>
      </figcaption>
    </figure>
  );
}

export default function ReelsPage() {
  usePageTitle('Reels');
  const [reels, setReels] = useState<Reel[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const ctrl = new AbortController();
    apiFetch('/reels', ReelListSchema, { signal: ctrl.signal })
      .then(setReels)
      .catch((err: unknown) => !ctrl.signal.aborted && setError(errorMessage(err)));
    return () => ctrl.abort();
  }, []);
  return (
    <>
      <h1>Reels</h1>
      {reels?.some((r) => r.isSample) && <SampleNotice />}
      {error && <p role="alert" className="error">{error}</p>}
      {reels?.map((r) => <ReelPlayer key={r._id} reel={r} />)}
    </>
  );
}
