import { afterEach, describe, expect, it, vi } from 'vitest';
import { uploadDirect } from '../lib/directUpload';
import { SIGNED } from './testUtils';

// Scriptable stand-in for XMLHttpRequest.
class FakeXhr {
  static last: FakeXhr | null = null;
  method = '';
  url = '';
  body: FormData | null = null;
  status = 0;
  responseText = '';
  upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  aborted = false;
  constructor() {
    FakeXhr.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  send(body: FormData) {
    this.body = body;
  }
  abort() {
    this.aborted = true;
    this.onabort?.();
  }
}

describe('uploadDirect (native FormData + XHR progress)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('posts the file with exactly the signed params and reports progress', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    const progress: number[] = [];
    const file = new File(['img'], 'a.png', { type: 'image/png' });
    const done = uploadDirect(file, SIGNED, (p) => progress.push(p));
    const xhr = FakeXhr.last!;
    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe(SIGNED.uploadUrl);
    expect(xhr.body?.get('file')).toBeInstanceOf(File);
    expect(xhr.body?.get('api_key')).toBe(SIGNED.apiKey);
    expect(xhr.body?.get('signature')).toBe(SIGNED.signature);
    expect(xhr.body?.get('timestamp')).toBe(String(SIGNED.params.timestamp));
    expect(xhr.body?.get('public_id')).toBe(SIGNED.params.public_id);
    expect(xhr.body?.get('allowed_formats')).toBe('jpg,png,webp');
    expect(xhr.body?.has('api_secret')).toBe(false);

    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 200 });
    xhr.status = 200;
    xhr.responseText = JSON.stringify({ secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/x.png', bytes: 3 });
    xhr.onload?.();
    await expect(done).resolves.toBe('https://res.cloudinary.com/demo/image/upload/v1/x.png');
    expect(progress).toEqual([25, 100]);
  });

  it('rejects on an HTTP error, a network error and an unexpected body', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    const file = new File(['img'], 'a.png', { type: 'image/png' });

    const p1 = uploadDirect(file, SIGNED, () => undefined);
    FakeXhr.last!.status = 401;
    FakeXhr.last!.onload?.();
    await expect(p1).rejects.toThrow('Upload failed (401)');

    const p2 = uploadDirect(file, SIGNED, () => undefined);
    FakeXhr.last!.onerror?.();
    await expect(p2).rejects.toThrow('Network error');

    const p3 = uploadDirect(file, SIGNED, () => undefined);
    FakeXhr.last!.status = 200;
    FakeXhr.last!.responseText = JSON.stringify({ secure_url: 'http://insecure/x.png' });
    FakeXhr.last!.onload?.();
    await expect(p3).rejects.toThrow('not understood');
  });

  it('aborts the request when the signal fires', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    const controller = new AbortController();
    const p = uploadDirect(new File(['x'], 'a.jpg', { type: 'image/jpeg' }), SIGNED, () => undefined, controller.signal);
    controller.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    expect(FakeXhr.last!.aborted).toBe(true);
  });
});
