// Bonus 4: kiểm tra chữ ký byte ngay trên trình duyệt, TRƯỚC khi xin chữ ký upload.
// Đây chỉ là lớp tiện cho người dùng (báo lỗi sớm). Lớp bảo vệ thật nằm ở server: verifyUploadedImage.
export type RealImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

const SIGNATURES: [RealImageMime, string][] = [
  ['image/jpeg', 'FF D8 FF'],
  ['image/png', '89 50 4E 47 0D 0A 1A 0A'],
  ['image/webp', '52 49 46 46 ?? ?? ?? ?? 57 45 42 50'],
];

export function detectImageMime(bytes: Uint8Array): RealImageMime | null {
  for (const [mime, hex] of SIGNATURES) {
    const parts = hex.split(' ');
    if (bytes.length >= parts.length && parts.every((p, i) => p === '??' || bytes[i] === Number.parseInt(p, 16))) {
      return mime;
    }
  }
  return null;
}

// Chỉ đọc 12 byte đầu, không đọc cả file 5MB.
export async function sniffFile(file: Blob): Promise<RealImageMime | null> {
  return detectImageMime(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
}
