/** Phím tắt của trình phát reel. Chỉ có tác dụng khi video đang được focus (WCAG 2.1.4). */
export type VideoCommand = { kind: 'toggle' } | { kind: 'seek'; seconds: number } | { kind: 'mute' };

export function videoCommand(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>): VideoCommand | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  switch (e.key.toLowerCase()) {
    case 'k':
      return { kind: 'toggle' };
    case 'j':
      return { kind: 'seek', seconds: -2 };
    case 'l':
      return { kind: 'seek', seconds: 2 };
    case 'm':
      return { kind: 'mute' };
    default:
      return null;
  }
}

export function runVideoCommand(video: HTMLVideoElement, cmd: VideoCommand): void {
  if (cmd.kind === 'mute') video.muted = !video.muted;
  else if (cmd.kind === 'seek') video.currentTime = Math.max(0, video.currentTime + cmd.seconds);
  else if (video.paused) void video.play();
  else video.pause();
}
