import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const previewUrl = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/';
const chromePath = process.env.CHROME_PATH
  || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const previewResponse = await fetch(previewUrl);
if (!previewResponse.ok) throw new Error(`Preview is not reachable: ${previewResponse.status}`);

const profileDir = await mkdtemp(join(tmpdir(), 'week3-devtools-'));
const chrome = spawn(chromePath, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--remote-allow-origins=*',
  '--remote-debugging-port=0',
  '--autoplay-policy=no-user-gesture-required',
  `--user-data-dir=${profileDir}`,
  previewUrl,
], { stdio: 'ignore', windowsHide: true });

let socket;

try {
  const portFile = join(profileDir, 'DevToolsActivePort');
  let port;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      [port] = (await readFile(portFile, 'utf8')).trim().split(/\r?\n/);
      break;
    } catch {
      if (chrome.exitCode !== null) throw new Error('Chrome exited before DevTools became ready.');
      await delay(100);
    }
  }
  if (!port) throw new Error('Timed out waiting for Chrome DevTools.');

  const targetsResponse = await fetch(`http://127.0.0.1:${port}/json/list`);
  const targets = await targetsResponse.json();
  const page = targets.find((target) => target.type === 'page' && target.url.startsWith(previewUrl));
  if (!page) throw new Error('The preview page was not exposed by Chrome DevTools.');

  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (!message.id) return;
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.error) entry.reject(new Error(message.error.message));
    else entry.resolve(message.result);
  });

  function call(method, params = {}) {
    const id = ++nextId;
    socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  }

  async function evaluate(expression, awaitPromise = false) {
    const response = await call('Runtime.evaluate', {
      expression,
      awaitPromise,
      returnByValue: true,
    });
    if (response.exceptionDetails) {
      throw new Error(response.exceptionDetails.text || 'DevTools evaluation failed.');
    }
    return response.result.value;
  }

  await call('Runtime.enable');
  await evaluate(`new Promise((resolve) => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', resolve, { once: true });
  })`, true);

  await evaluate(`(() => {
    const button = [...document.querySelectorAll('.site-nav button')]
      .find((item) => item.textContent.includes('Drum kit'));
    if (!button) throw new Error('Drum kit navigation was not found.');
    button.click();
    return true;
  })()`);
  await delay(80);

  await evaluate(`(() => {
    const button = document.querySelector('.audio-start-button');
    if (!button) throw new Error('Audio start button was not found.');
    button.click();
    return true;
  })()`);

  let audioStatus = '';
  for (let attempt = 0; attempt < 80; attempt += 1) {
    audioStatus = await evaluate(`document.querySelector('.audio-state')?.textContent.trim() || ''`);
    if (audioStatus.includes('Samples loaded')) break;
    await delay(100);
  }
  if (!audioStatus.includes('Samples loaded')) {
    throw new Error(`Audio samples did not load in preview: ${audioStatus}`);
  }

  const keyboardDown = await evaluate(`(async () => {
    const pad = document.querySelector('[aria-label="Tom 1 pad, W key"]');
    const event = new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true, cancelable: true });
    window.dispatchEvent(event);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return {
      pressed: pad.getAttribute('aria-pressed'),
      prevented: event.defaultPrevented,
      hits: document.querySelectorAll('.hit-list li').length,
      liveText: document.querySelector('.latest-hit')?.textContent.trim(),
    };
  })()`, true);

  const overlapAfterPointerRelease = await evaluate(`(async () => {
    const pad = document.querySelector('[aria-label="Tom 1 pad, W key"]');
    pad.click();
    await new Promise((resolve) => setTimeout(resolve, 190));
    return {
      pressed: pad.getAttribute('aria-pressed'),
      hits: document.querySelectorAll('.hit-list li').length,
    };
  })()`, true);

  const release = await evaluate(`(async () => {
    const pad = document.querySelector('[aria-label="Tom 1 pad, W key"]');
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return pad.getAttribute('aria-pressed');
  })()`, true);

  const isolation = await evaluate(`(async () => {
    const before = document.querySelectorAll('.hit-list li').length;
    const input = document.createElement('input');
    input.setAttribute('aria-label', 'DevTools text isolation fixture');
    document.body.append(input);
    input.focus();
    input.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true, cancelable: true }));

    const editor = document.createElement('div');
    editor.contentEditable = 'true';
    const child = document.createElement('span');
    editor.append(child);
    document.body.append(editor);
    editor.focus();
    child.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true, cancelable: true }));

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true, cancelable: true, isComposing: true }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const after = document.querySelectorAll('.hit-list li').length;
    input.remove();
    editor.remove();
    return { before, after };
  })()`, true);

  const proof = {
    pageTitle: await evaluate('document.title'),
    audioStatus,
    keyboardDown,
    overlapAfterPointerRelease,
    keyboardRelease: release,
    focusAndImeIsolation: isolation,
  };

  await evaluate(`(() => {
    const button = [...document.querySelectorAll('.site-nav button')]
      .find((item) => item.textContent.includes('PVS arena'));
    button.click();
    return true;
  })()`);

  let pvsSnapshot;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    pvsSnapshot = await evaluate(`(() => {
      const card = document.querySelector('.pvs-drop-card');
      return card ? {
        cards: document.querySelectorAll('.pvs-drop-card').length,
        stock: card.querySelectorAll('.pvs-drop-facts dd')[1]?.textContent.trim(),
        buttonDisabled: card.querySelector('.pvs-button--claim')?.disabled,
        virtualRows: document.querySelectorAll('[data-virtual-row]').length,
      } : null;
    })()`);
    if (pvsSnapshot?.cards === 2) break;
    await delay(100);
  }
  if (!pvsSnapshot?.cards) throw new Error('PVS drops did not load from the preview API.');

  await evaluate(`document.querySelector('.pvs-drop-card .pvs-button--claim').click()`);
  let claimAfter;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    claimAfter = await evaluate(`(() => {
      const card = document.querySelector('.pvs-drop-card');
      return {
        stock: card.querySelectorAll('.pvs-drop-facts dd')[1]?.textContent.trim(),
        button: card.querySelector('.pvs-button--claim')?.textContent.trim(),
      };
    })()`);
    if (claimAfter.button === 'Đã nhận') break;
    await delay(100);
  }
  proof.pvsArena = {
    loaded: pvsSnapshot,
    claimAfter,
  };

  await evaluate(`(() => {
    const button = [...document.querySelectorAll('.site-nav button')]
      .find((item) => item.textContent.includes('Grand piano'));
    button.click();
    return true;
  })()`);
  await delay(120);
  proof.grandPiano = await evaluate(`({
    keys: document.querySelectorAll('.piano-key').length,
    whiteKeys: document.querySelectorAll('.piano-key--white').length,
    blackKeys: document.querySelectorAll('.piano-key--black').length,
  })`);

  if (proof.keyboardDown.pressed !== 'true' || !proof.keyboardDown.prevented || proof.keyboardDown.hits !== 1) {
    throw new Error(`Keyboard trigger proof failed: ${JSON.stringify(proof.keyboardDown)}`);
  }
  if (proof.overlapAfterPointerRelease.pressed !== 'true' || proof.keyboardRelease !== 'false') {
    throw new Error(`Multi-source release proof failed: ${JSON.stringify(proof)}`);
  }
  if (proof.focusAndImeIsolation.after !== proof.focusAndImeIsolation.before) {
    throw new Error(`Typing/IME isolation proof failed: ${JSON.stringify(proof.focusAndImeIsolation)}`);
  }
  if (proof.pvsArena.loaded.cards !== 2 || proof.pvsArena.claimAfter.button !== 'Đã nhận') {
    throw new Error(`PVS API proof failed: ${JSON.stringify(proof.pvsArena)}`);
  }
  if (proof.grandPiano.keys !== 88 || proof.grandPiano.whiteKeys !== 52 || proof.grandPiano.blackKeys !== 36) {
    throw new Error(`Grand piano key-count proof failed: ${JSON.stringify(proof.grandPiano)}`);
  }

  process.stdout.write(`${JSON.stringify(proof, null, 2)}\n`);
} finally {
  if (socket && socket.readyState === WebSocket.OPEN) socket.close();
  chrome.kill();
}
