import { describe, expect, it, vi } from 'vitest';
import { MAGAZINE, RECOIL_PATTERN, recoilPolyline, shotsAt } from '../src/lib/telemetry';
import { runVideoCommand, videoCommand } from '../src/lib/videoKeys';

const key = (k: string, ctrlKey = false) => ({ key: k, ctrlKey, metaKey: false, altKey: false });

describe('phím tắt video', () => {
  it('K, J, L, M thành lệnh; phím khác và tổ hợp Ctrl thì bỏ qua', () => {
    expect(videoCommand(key('k'))).toEqual({ kind: 'toggle' });
    expect(videoCommand(key('J'))).toEqual({ kind: 'seek', seconds: -2 });
    expect(videoCommand(key('l'))).toEqual({ kind: 'seek', seconds: 2 });
    expect(videoCommand(key('m'))).toEqual({ kind: 'mute' });
    expect(videoCommand(key('Tab'))).toBeNull();
    expect(videoCommand(key('l', true))).toBeNull();
  });
  it('seek không lùi quá đầu video, toggle gọi play khi đang dừng', () => {
    const play = vi.fn(async () => undefined);
    const video = { currentTime: 1, muted: true, paused: true, play, pause: vi.fn() } as unknown as HTMLVideoElement;
    runVideoCommand(video, { kind: 'seek', seconds: -2 });
    runVideoCommand(video, { kind: 'mute' });
    runVideoCommand(video, { kind: 'toggle' });
    expect(video.currentTime).toBe(0);
    expect(video.muted).toBe(false);
    expect(play).toHaveBeenCalledOnce();
  });
});

describe('Recoil Telemetry HUD', () => {
  it('số viên chạy 1..30 rồi lặp lại theo thời gian video', () => {
    expect(shotsAt(0)).toBe(1);
    expect(shotsAt(1)).toBe(11);
    expect(shotsAt(3)).toBe(1);
    expect(shotsAt(-5)).toBe(1);
  });
  it('đường giật đủ một băng, nảy lên dần và nằm trong khung', () => {
    expect(RECOIL_PATTERN).toHaveLength(MAGAZINE);
    expect(RECOIL_PATTERN.every((p, i) => i === 0 || p.y >= (RECOIL_PATTERN[i - 1]?.y ?? 0))).toBe(true);
    const points = recoilPolyline(MAGAZINE).split(' ').map((p) => p.split(',').map(Number));
    expect(points.every(([x = -1, y = -1]) => x >= 0 && x <= 120 && y >= 0 && y <= 120)).toBe(true);
  });
});
