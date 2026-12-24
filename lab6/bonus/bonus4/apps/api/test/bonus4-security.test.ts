// @vitest-environment node
// Bonus 4: test bảo mật phía API. Không cần Mongo, Firebase hay Cloudinary thật (fetch được giả lập).
import express, { type ErrorRequestHandler } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { captionStream } from '../src/lib/aiCaption';
import { assertRealImage, detectImageType } from '../src/security/fileSignature';
import { corsAllowlist, parseOrigins, securityHeaders } from '../src/security/httpHeaders';
import { verifyUploadedImage } from '../src/security/verifyUploadedImage';

const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const WEBP = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
const EXE = Uint8Array.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00]); // "MZ" của file .exe
const HTML = new TextEncoder().encode('<svg onload=alert(1)>');

const CLOUD = 'https://res.cloudinary.com/demo-cloud/image/upload/v1/evidence-feed/demo-uid/a1';

function fakeFetch(bytes: Uint8Array, status = 206, contentType = 'image/png') {
  return vi.fn(async () => new Response(Uint8Array.from(bytes), { status, headers: { 'content-type': contentType } })) as unknown as typeof fetch;
}

afterEach(() => vi.restoreAllMocks());

describe('1. Soi chữ ký byte (magic bytes)', () => {
  it('nhận đúng JPEG, PNG, WebP', () => {
    expect(detectImageType(JPEG)?.mime).toBe('image/jpeg');
    expect(detectImageType(PNG)?.mime).toBe('image/png');
    expect(detectImageType(WEBP)?.mime).toBe('image/webp');
  });

  it('từ chối file .exe dù client khai là image/png', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() => assertRealImage(EXE, 'image/png')).toThrow(/không phải ảnh/);
    try {
      assertRealImage(EXE, 'image/png');
    } catch (err) {
      expect((err as { status: number }).status).toBe(415);
    }
  });

  it('từ chối SVG/HTML, file rỗng và file quá ngắn', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(detectImageType(HTML)).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
    expect(detectImageType(Uint8Array.from([0xff, 0xd8]))).toBeNull();
  });

  it('RIFF nhưng không phải WEBP (ví dụ file WAV) bị từ chối', () => {
    const wav = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]);
    expect(detectImageType(wav)).toBeNull();
  });
});

describe('2. Kiểm lại ảnh đã nằm trên Cloudinary trước khi lưu bài', () => {
  it('ảnh PNG thật: cho qua, chỉ xin 12 byte đầu', async () => {
    const f = fakeFetch(PNG);
    await expect(verifyUploadedImage(`${CLOUD}.png`, f)).resolves.toMatchObject({ mime: 'image/png' });
    const init = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![1] as RequestInit;
    expect((init.headers as Record<string, string>).Range).toBe('bytes=0-11');
    expect(init.redirect).toBe('error');
  });

  it('file .exe đổi tên thành .png: chặn 415', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(verifyUploadedImage(`${CLOUD}.png`, fakeFetch(EXE))).rejects.toMatchObject({ status: 415 });
  });

  it('đuôi .png nhưng nội dung là JPEG: chặn 415', async () => {
    await expect(verifyUploadedImage(`${CLOUD}.png`, fakeFetch(JPEG))).rejects.toMatchObject({ status: 415 });
  });

  it('URL ngoài res.cloudinary.com: chặn 400 và KHÔNG gọi ra ngoài (chống SSRF)', async () => {
    const f = fakeFetch(PNG);
    await expect(verifyUploadedImage('http://169.254.169.254/latest/meta-data', f)).rejects.toMatchObject({ status: 400 });
    await expect(verifyUploadedImage('https://evil.example/x.png', f)).rejects.toMatchObject({ status: 400 });
    expect(f).not.toHaveBeenCalled();
  });

  it('Cloudinary trả 404 hoặc mạng lỗi: báo 400, không lưu bài', async () => {
    await expect(verifyUploadedImage(`${CLOUD}.png`, fakeFetch(new Uint8Array(), 404))).rejects.toMatchObject({ status: 400 });
    const broken = vi.fn(async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    await expect(verifyUploadedImage(`${CLOUD}.png`, broken)).rejects.toMatchObject({ status: 400 });
  });

  it('chặn credentials, đường dẫn không phải image/upload và URL sai trước khi fetch', async () => {
    const f = fakeFetch(PNG);
    for (const url of ['not a url', 'https://u:p@res.cloudinary.com/demo/image/upload/a.png', 'https://res.cloudinary.com/demo/raw/upload/a.png']) {
      await expect(verifyUploadedImage(url, f)).rejects.toMatchObject({ status: 400 });
    }
    expect(f).not.toHaveBeenCalled();
  });

  it('hủy body sau đủ 12 byte và không tải hết file khi Range bị bỏ qua', async () => {
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(PNG); }, cancel });
    const f = vi.fn(async () => new Response(body, { status: 200 })) as unknown as typeof fetch;
    await expect(verifyUploadedImage(`${CLOUD}.png`, f)).resolves.toMatchObject({ mime: 'image/png' });
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('hết giờ khi máy chủ gửi headers rồi không gửi body: 400 và hủy stream', async () => {
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({ cancel });
    const f = vi.fn(async () => new Response(body, { status: 206 })) as unknown as typeof fetch;
    await expect(verifyUploadedImage(`${CLOUD}.png`, f, 20)).rejects.toMatchObject({ status: 400 });
    expect(cancel).toHaveBeenCalledOnce();
  });
});

function miniApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders());
  app.use(corsAllowlist(['http://localhost:5173']));
  app.get('/api/health', (_req, res) => void res.json({ ok: true }));
  const onError: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) return next(err);
    const status = Number(err?.status ?? 500);
    res.status(status).json({ error: status >= 500 ? 'Lỗi máy chủ' : String(err.message) });
  };
  app.use(onError);
  return app;
}

describe('3. Header bảo mật của API (Express 5 + Helmet)', () => {
  it('có CSP chặt, HSTS preload, nosniff, chống nhúng iframe, ẩn X-Powered-By', async () => {
    const res = await request(miniApp()).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(200);
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['strict-transport-security']).toBe('max-age=63072000; includeSubDomains; preload');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('CORS: origin trong danh sách được trả Access-Control-Allow-Origin đúng origin đó', async () => {
    const res = await request(miniApp()).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('CORS: origin lạ bị 403 và không có Access-Control-Allow-Origin', async () => {
    const res = await request(miniApp()).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('CORS preflight (OPTIONS) từ origin hợp lệ: 204, cho Authorization', async () => {
    const res = await request(miniApp())
      .options('/api/health')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-headers']).toMatch(/Authorization/);
  });

  it('không có header Origin (curl, máy chủ gọi máy chủ): vẫn chạy', async () => {
    const res = await request(miniApp()).get('/api/health');
    expect(res.status).toBe(200);
  });

  it('WEB_ORIGINS đọc được nhiều origin, bỏ dấu / cuối', () => {
    expect(parseOrigins('https://a.vercel.app/, http://localhost:5173')).toEqual(['https://a.vercel.app', 'http://localhost:5173']);
    expect(parseOrigins(undefined)).toEqual(['http://localhost:5173', 'http://localhost:4173']);
  });
});

describe('4. Nguồn chữ AI dạng stream', () => {
  it('chế độ demo phát nhiều mẩu nhỏ và dừng ngay khi bị huỷ', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const stop = new AbortController();
    const pieces: string[] = [];
    for await (const piece of captionStream('Ảnh cổng trường', stop.signal)) {
      pieces.push(piece);
      if (pieces.length === 50) stop.abort();
    }
    expect(pieces.length).toBe(50);
    expect(pieces[0]!.length).toBeLessThanOrEqual(3);
    vi.unstubAllEnvs();
  });
});
