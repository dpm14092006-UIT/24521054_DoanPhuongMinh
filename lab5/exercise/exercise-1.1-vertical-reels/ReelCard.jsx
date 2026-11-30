import { useEffect, useRef, useState } from "react";
import { Heart, Pause, Play, VolumeX } from "lucide-react";

function paintPreview(context, time, clip) {
  const { canvas } = context;
  const width = canvas.width;
  const height = canvas.height;
  const phase = (time / 5200) % 1;

  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#18241d");
  background.addColorStop(0.52, clip.tag === "Himass" ? "#2c472b" : "#1e3e3c");
  background.addColorStop(1, "#101617");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  context.strokeStyle = "rgba(195, 235, 153, 0.16)";
  context.lineWidth = 1;
  const drift = (phase * 48) % 48;
  for (let x = -48 + drift; x < width + 48; x += 48) {
    context.beginPath(); context.moveTo(x, 0); context.lineTo(x - 96, height); context.stroke();
  }
  for (let y = 0; y < height; y += 48) {
    context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke();
  }

  const centerX = width * (0.48 + Math.sin(phase * Math.PI * 2) * 0.035);
  const centerY = height * 0.48;
  context.strokeStyle = "rgba(209, 242, 155, 0.72)";
  context.beginPath(); context.arc(centerX, centerY, 48 + Math.sin(phase * Math.PI * 2) * 5, 0, Math.PI * 2); context.stroke();
  context.beginPath(); context.moveTo(centerX - 76, centerY); context.lineTo(centerX + 76, centerY); context.stroke();
  context.beginPath(); context.moveTo(centerX, centerY - 76); context.lineTo(centerX, centerY + 76); context.stroke();

  context.fillStyle = "rgba(238, 245, 228, 0.78)";
  context.font = "500 18px monospace";
  context.fillText("SYNTHETIC PREVIEW", 28, 46);
  context.fillStyle = "rgba(238, 245, 228, 0.48)";
  context.font = "14px monospace";
  context.fillText(`SAMPLE ${clip._id.slice(-2)}  /  NOT RECORDED FOOTAGE`, 28, height - 34);
}

export default function ReelCard({ clip, onEndorse }) {
  const videoRef = useRef(null);
  const cardRef = useRef(null);
  const canvasRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackMessage, setPlaybackMessage] = useState("");

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || clip.videoUrl || !canvas.captureStream) return undefined;

    const context = canvas.getContext("2d");
    if (context) paintPreview(context, 0, clip);
    const stream = canvas.captureStream(60);
    video.srcObject = stream;
    return () => {
      video.pause();
      video.srcObject = null;
      stream.getTracks().forEach((track) => track.stop());
    };
  }, [clip.videoUrl]);

  useEffect(() => {
    if (!clip.isDemo || !isPlaying) return undefined;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!context) return undefined;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    paintPreview(context, 0, clip);
    if (reducedMotion) return undefined;

    let frameId;
    function draw(time) {
      paintPreview(context, time, clip);
      frameId = requestAnimationFrame(draw);
    }
    frameId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frameId);
  }, [clip, isPlaying]);

  useEffect(() => {
    const video = videoRef.current;
    const card = cardRef.current;
    if (!video || !card) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduceMotion && entry.isIntersecting && entry.intersectionRatio >= 0.75) {
        video.play().then(() => setPlaybackMessage("")).catch(() => {
          setPlaybackMessage("Playback was blocked. Use the play control to start this reel.");
        });
      } else {
        video.pause();
      }
    }, { threshold: [0, 0.75, 1] });

    observer.observe(card);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, []);

  function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(() => setPlaybackMessage("")).catch(() => {
        setPlaybackMessage("This browser could not start the preview.");
      });
    } else {
      video.pause();
    }
  }

  return (
    <article ref={cardRef} className="reel-card" aria-label={`${clip.title}, ${clip.tag}`}>
      <canvas ref={canvasRef} className="reel-card__canvas" width="540" height="960" aria-hidden="true" />
      <video
        ref={videoRef}
        className="reel-card__video"
        src={clip.videoUrl || undefined}
        muted
        loop
        playsInline
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onError={() => setPlaybackMessage("Video unavailable. Add a licensed clip URL to preview footage.")}
        aria-label={clip.isDemo ? "Synthetic motion preview, not recorded match footage" : clip.title}
      />
      <div className="reel-card__shade" />
      <div className="reel-card__metadata">
        <p className="reel-card__eyebrow"><span className="live-dot" /> EVIDENCE REVIEW / {clip.tag.toUpperCase()}</p>
        <h3>{clip.title}</h3>
        <p className="reel-card__caption">{clip.isDemo ? "Generated preview · sample values only" : "Uploaded review footage"}</p>
        <div className="reel-card__marquee" aria-label="Review copy, 60 frames per second target">
          <div className="reel-card__marquee-track" aria-hidden="true">REVIEW COPY&nbsp;&nbsp; · &nbsp;&nbsp;60 FPS TARGET&nbsp;&nbsp; · &nbsp;&nbsp;SAMPLE DATA&nbsp;&nbsp; · &nbsp;&nbsp;REVIEW COPY&nbsp;&nbsp; · &nbsp;&nbsp;60 FPS TARGET&nbsp;&nbsp; · &nbsp;&nbsp;SAMPLE DATA</div>
        </div>
        <div className="reel-card__readouts"><span>{clip.fps} <small>FPS TARGET</small></span><span>{clip.verticalRecoilDeg}° <small>SAMPLE OFFSET</small></span></div>
      </div>
      <div className="reel-card__controls">
        <button className="reel-control" type="button" onClick={togglePlayback} aria-pressed={isPlaying} aria-label={isPlaying ? "Pause reel" : "Play reel"}>
          {isPlaying ? <Pause aria-hidden="true" size={18} /> : <Play aria-hidden="true" size={18} />}
        </button>
        <span className="reel-control reel-control--static" aria-label="Muted video"><VolumeX aria-hidden="true" size={17} /></span>
        <button className="reel-control reel-control--endorse" type="button" onClick={() => onEndorse(clip._id)} aria-label={`Endorse ${clip.title}`}>
          <Heart aria-hidden="true" size={17} /><span>{clip.endorsements}</span>
        </button>
      </div>
      {playbackMessage && <p className="reel-card__message" role="status">{playbackMessage}</p>}
      <span className="reel-card__demo">{clip.isDemo ? "DEMO · NOT EVIDENCE" : "LOCAL REVIEW COPY"}</span>
    </article>
  );
}
