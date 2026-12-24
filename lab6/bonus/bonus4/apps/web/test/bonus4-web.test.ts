// @vitest-environment node
// Bonus 4: test phía web (chạy trong Node, không cần trình duyệt).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildWebCsp, webSecurityHeaders } from '../security-headers';
import { contrastRatio } from '../src/lib/contrast';
import { detectImageMime, sniffFile } from '../src/lib/fileSignature';
import { createFrameBatcher } from '../src/lib/frameBatcher';
import { readText } from '../src/lib/readText';

describe('1. Soi chữ ký byte trên trình duyệt (chỉ để báo lỗi sớm)', () => {
  it('file .exe đổi tên thành anh.png, type "image/png" vẫn bị nhận ra', async () => {
    const fake = new Blob([Uint8Array.from([0x4d, 0x5a, 0x90, 0x00, 1, 2, 3, 4, 5, 6, 7, 8])], { type: 'image/png' });
    expect(fake.type).toBe('image/png'); // trình duyệt tin đuôi file
    expect(await sniffFile(fake)).toBeNull(); // nhưng chữ ký byte nói không phải ảnh
  });

  it('ảnh thật được nhận đúng loại, kể cả khi type bị khai sai', async () => {
    const png = new Blob([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])], { type: 'image/jpeg' });
    expect(await sniffFile(png)).toBe('image/png');
    expect(detectImageMime(Uint8Array.from([0xff, 0xd8, 0xff, 0xdb]))).toBe('image/jpeg');
  });
});

describe('2. Header bảo mật của trang web', () => {
  const env = {
    VITE_FIREBASE_AUTH_DOMAIN: 'demo-lab6.firebaseapp.com',
    VITE_PUSHER_CLUSTER: 'ap1',
    VITE_SENTRY_DSN: 'https://abc123@o000000.ingest.us.sentry.io/0000000',
  };
  const csp = buildWebCsp(env);

  it('mở đúng các dịch vụ app đang dùng', () => {
    expect(csp).toContain('img-src');
    expect(csp).toContain('https://res.cloudinary.com');
    expect(csp).toContain('https://api.cloudinary.com');
    expect(csp).toContain('https://identitytoolkit.googleapis.com');
    expect(csp).toContain('frame-src https://demo-lab6.firebaseapp.com');
    expect(csp).toContain('wss://ws-ap1.pusher.com');
    expect(csp).toContain('https://o000000.ingest.us.sentry.io');
  });

  it('không có unsafe-inline, unsafe-eval, không cho nhúng iframe', () => {
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });

  it('HSTS preload, nosniff và COOP vẫn cho popup đăng nhập Google', () => {
    const h = webSecurityHeaders(env);
    expect(h['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains; preload');
    expect(h['X-Content-Type-Options']).toBe('nosniff');
    expect(h['Cross-Origin-Opener-Policy']).toBe('same-origin-allow-popups');
  });
});

describe('3. Gộp token theo khung hình (chống giật INP)', () => {
  it('500 token trong 1 khung hình chỉ tạo 1 lần cập nhật', () => {
    const queue: (() => void)[] = [];
    const flushed: string[][] = [];
    const b = createFrameBatcher<string>(
      (items) => flushed.push(items),
      (run) => queue.push(run),
      () => {},
    );
    for (let i = 0; i < 500; i++) b.push('a');
    expect(queue.length).toBe(1); // chỉ hẹn 1 lần vẽ
    queue.shift()!();
    expect(flushed.length).toBe(1);
    expect(flushed[0]!.length).toBe(500);
  });

  it('flush() xả phần còn lại ngay khi stream kết thúc, cancel() bỏ hết', () => {
    const flushed: number[][] = [];
    const b = createFrameBatcher<number>((items) => flushed.push(items), () => 1, () => {});
    b.push(1);
    b.push(2);
    b.flush();
    expect(flushed).toEqual([[1, 2]]);
    b.push(3);
    b.cancel();
    b.flush();
    expect(flushed).toEqual([[1, 2]]);
    expect(b.pending).toBe(0);
  });

  it('giải mã UTF-8 đúng khi chữ tiếng Việt bị cắt giữa 2 gói mạng', async () => {
    const bytes = new TextEncoder().encode('Đã xác minh');
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(bytes.slice(0, 1)); // cắt đôi chữ "Đ" (2 byte)
        c.enqueue(bytes.slice(1));
        c.close();
      },
    });
    let text = '';
    for await (const piece of readText(body)) text += piece;
    expect(text).toBe('Đã xác minh');
  });
});

describe('4. Độ tương phản màu đạt WCAG 2.2 AA', () => {
  const css = readFileSync(new URL('../src/styles/a11y.css', import.meta.url), 'utf8');
  const v = (name: string) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,6})`))![1]!;
  const dark = css.slice(css.indexOf('prefers-color-scheme: dark'));
  const darkFocus = dark.match(/--focus-ring:\s*(#[0-9a-fA-F]{6})/)![1]!;

  const textPairs: [string, string, string][] = [
    ['chữ chính / nền trắng (giao diện sáng)', '#1d2433', '#ffffff'],
    ['chữ phụ #4b5668 / thẻ trắng', '#4b5668', '#ffffff'],
    ['chữ trắng / thanh tiêu đề #12305c', '#ffffff', '#12305c'],
    ['nút #12305c / nền trắng', '#12305c', '#ffffff'],
    ['nhãn #7c2d12 / nền #fde8d8', '#7c2d12', '#fde8d8'],
    ['chữ lỗi #a31515 / thẻ trắng', '#a31515', '#ffffff'],
    ['tối: chữ / nền', v('text'), v('bg')],
    ['tối: chữ / thẻ', v('text'), v('surface')],
    ['tối: chữ phụ / thẻ', v('muted'), v('surface')],
    ['tối: nút / nền nút', v('accent'), v('surface-2')],
    ['tối: chữ nút chính / nền nhấn', v('accent-text'), v('accent')],
    ['tối: chữ lỗi / thẻ', v('danger'), v('surface')],
    ['tối: nhãn', v('badge-text'), v('badge-bg')],
    ['tối: chữ / thanh tiêu đề', v('text'), v('topbar')],
  ];
  it.each(textPairs)('%s >= 4.5:1', (_name, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  const uiPairs: [string, string, string][] = [
    ['vòng focus / nền trắng', v('focus-ring'), '#ffffff'],
    ['vòng focus / thanh tiêu đề', v('focus-ring-on-dark'), '#12305c'],
    ['viền ô nhập #6b7688 / trắng', '#6b7688', '#ffffff'],
    ['tối: viền ô nhập / nền', v('field-border'), v('bg')],
    ['tối: vòng focus / thẻ', darkFocus, v('surface')],
  ];
  it.each(uiPairs)('%s >= 3:1 (thành phần giao diện)', (_name, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(3);
  });
});
