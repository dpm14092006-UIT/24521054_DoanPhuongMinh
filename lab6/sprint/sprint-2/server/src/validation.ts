import { z } from 'zod';

// size phải là số byte nguyên dương, tối đa 5MB; giá trị này được ký vào URL (ContentLength).
export const SignSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  size: z.number().int().positive().max(5 * 1024 * 1024),
});

// So sánh origin và đường dẫn sau khi parse, không dùng startsWith trên chuỗi
// (https://cdn.example.com.evil.test cũng bắt đầu bằng https://cdn.example.com).
export function isOwnMedia(mediaUrl: string, cdnBase: string): boolean {
  try {
    const url = new URL(mediaUrl);
    const base = new URL(cdnBase);
    const prefix = base.pathname.endsWith('/') ? base.pathname : `${base.pathname}/`;
    return url.origin === base.origin && url.pathname.startsWith(prefix) && !url.username && !url.password;
  } catch {
    return false; // CDN chưa cấu hình hoặc URL sai: từ chối
  }
}
