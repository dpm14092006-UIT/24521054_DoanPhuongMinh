import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useDrumKeyboard } from './useDrumKeyboard.js';
import { PADS } from '../data/pads.js';

afterEach(cleanup);

const padMap = new Map([['KeyW', PADS[0]], ['KeyJ', PADS[4]]]);

function TestHarness({ onHit, onRelease, enabled = true }) {
  useDrumKeyboard(padMap, onHit, onRelease, enabled);

  return (
    <main>
      <label>
        Text field
        <input aria-label="Text field" />
      </label>
      <section contentEditable="true" suppressContentEditableWarning aria-label="Rich text editor">
        <span data-testid="editable-child">Editable text</span>
      </section>
    </main>
  );
}

describe('useDrumKeyboard', () => {
  it('maps physical e.code values to the matching pad', () => {
    const onHit = vi.fn();
    render(<TestHarness onHit={onHit} onRelease={vi.fn()} />);

    fireEvent.keyDown(window, { code: 'KeyW', key: 'z' });

    expect(onHit).toHaveBeenCalledExactlyOnceWith('tom1');
  });

  it('blocks operating-system repeats and duplicate keydowns until keyup', () => {
    const onHit = vi.fn();
    render(<TestHarness onHit={onHit} onRelease={vi.fn()} />);

    fireEvent.keyDown(window, { code: 'KeyW', repeat: false });
    fireEvent.keyDown(window, { code: 'KeyW', repeat: true });
    fireEvent.keyDown(window, { code: 'KeyW', repeat: false });

    expect(onHit).toHaveBeenCalledTimes(1);
  });

  it('ignores text fields and descendants of contenteditable regions', () => {
    const onHit = vi.fn();
    render(<TestHarness onHit={onHit} onRelease={vi.fn()} />);

    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Text field' }), { code: 'KeyW' });
    fireEvent.keyDown(screen.getByTestId('editable-child'), { code: 'KeyW' });

    expect(onHit).not.toHaveBeenCalled();
  });

  it('ignores key events while an IME composition is active', () => {
    const onHit = vi.fn();
    render(<TestHarness onHit={onHit} onRelease={vi.fn()} />);

    fireEvent.keyDown(window, { code: 'KeyW', isComposing: true });

    expect(onHit).not.toHaveBeenCalled();
  });

  it('releases a held pad after keyup even if focus moved into an input', () => {
    const onHit = vi.fn();
    const onRelease = vi.fn();
    render(<TestHarness onHit={onHit} onRelease={onRelease} />);
    const input = screen.getByRole('textbox', { name: 'Text field' });

    fireEvent.keyDown(window, { code: 'KeyW' });
    input.focus();
    fireEvent.keyUp(input, { code: 'KeyW' });

    expect(onHit).toHaveBeenCalledTimes(1);
    expect(onRelease).toHaveBeenCalledExactlyOnceWith('tom1');
  });

  it('releases all held pads when the window loses focus', () => {
    const onRelease = vi.fn();
    render(<TestHarness onHit={vi.fn()} onRelease={onRelease} />);

    fireEvent.keyDown(window, { code: 'KeyW' });
    fireEvent.keyDown(window, { code: 'KeyJ' });
    fireEvent.blur(window);

    expect(onRelease).toHaveBeenCalledTimes(2);
    expect(onRelease).toHaveBeenCalledWith('tom1');
    expect(onRelease).toHaveBeenCalledWith('snare');
  });

  it('does not register shortcuts when they are disabled', () => {
    const onHit = vi.fn();
    render(<TestHarness onHit={onHit} onRelease={vi.fn()} enabled={false} />);

    fireEvent.keyDown(window, { code: 'KeyW' });

    expect(onHit).not.toHaveBeenCalled();
  });
});
