import { useEffect } from 'react';

const TYPING_SELECTOR = [
  'input',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="textbox"]',
].join(', ');

function isTypingTarget(target) {
  return target instanceof Element && Boolean(target.closest(TYPING_SELECTOR));
}

export function useDrumKeyboard(padMap, onTriggerPad, onReleasePad, isEnabled = true) {
  useEffect(() => {
    if (!isEnabled) return undefined;

    const pressedCodes = new Set();

    const releaseAll = () => {
      for (const code of pressedCodes) {
        const pad = padMap.get(code);
        if (pad) onReleasePad(pad.id);
      }
      pressedCodes.clear();
    };

    const onKeyDown = (event) => {
      if (event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
      if (isTypingTarget(event.target)) return;

      const pad = padMap.get(event.code);
      if (!pad || pressedCodes.has(event.code)) return;

      event.preventDefault();
      pressedCodes.add(event.code);
      onTriggerPad(pad.id);
    };

    const onKeyUp = (event) => {
      const pad = padMap.get(event.code);
      if (!pad || !pressedCodes.delete(event.code)) return;
      onReleasePad(pad.id);
    };

    const onVisibilityChange = () => {
      if (document.hidden) releaseAll();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      releaseAll();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [padMap, onTriggerPad, onReleasePad, isEnabled]);
}
