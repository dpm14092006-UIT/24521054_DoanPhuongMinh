import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DrumMachine } from './DrumMachine.jsx';

const audioMock = vi.hoisted(() => ({ playPad: vi.fn() }));

vi.mock('./hooks/useDrumAudio.js', () => ({
  useDrumAudio: () => ({
    status: 'ready',
    error: '',
    levelDb: -24,
    startAudio: vi.fn(),
    playPad: audioMock.playPad,
  }),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('DrumMachine', () => {
  it('keeps a pad active until both keyboard and pointer activation end', () => {
    vi.useFakeTimers();
    render(<DrumMachine />);

    const tomPad = screen.getByRole('button', { name: 'Tom 1 pad, W key' });
    fireEvent.keyDown(window, { code: 'KeyW' });
    fireEvent.click(tomPad);
    expect(tomPad.getAttribute('aria-pressed')).toBe('true');

    act(() => vi.advanceTimersByTime(151));
    expect(tomPad.getAttribute('aria-pressed')).toBe('true');

    fireEvent.keyUp(window, { code: 'KeyW' });
    expect(tomPad.getAttribute('aria-pressed')).toBe('false');
    expect(audioMock.playPad).toHaveBeenCalledTimes(2);
  });
});
