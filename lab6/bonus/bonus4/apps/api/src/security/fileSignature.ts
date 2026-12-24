// Bonus 4: nhận diện ảnh bằng "chữ ký byte" (magic bytes) ở đầu file.
// Không bao giờ tin file.mimetype hay đuôi .jpg mà trình duyệt gửi lên, vì đổi tên file là giả được.

export const IMAGE_SIGNATURES = [
  { mime: 'image/jpeg', ext: 'jpg', hex: 'FF D8 FF' },
  { mime: 'image/png', ext: 'png', hex: '89 50 4E 47 0D 0A 1A 0A' },
  { mime: 'image/webp', ext: 'webp', hex: '52 49 46 46 ?? ?? ?? ?? 57 45 42 50' }, // "RIFF" + 4 byte độ dài + "WEBP"
] as const;

export type ImageKind = (typeof IMAGE_SIGNATURES)[number];

// Đọc đủ 12 byte đầu là phân biệt được cả 3 loại.
export const SNIFF_BYTES = 12;

function matches(bytes: Uint8Array, hex: string): boolean {
  const parts = hex.split(' ');
  if (bytes.length < parts.length) return false;
  return parts.every((part, i) => part === '??' || bytes[i] === Number.parseInt(part, 16));
}

export function detectImageType(bytes: Uint8Array): ImageKind | null {
  return IMAGE_SIGNATURES.find((sig) => matches(bytes, sig.hex)) ?? null;
}

export class UnsupportedFileError extends Error {
  status = 415;
}

// Trả về loại ảnh THẬT. Tham số declaredMime chỉ để ghi log, không ảnh hưởng kết quả.
export function assertRealImage(bytes: Uint8Array, declaredMime?: string): ImageKind {
  const kind = detectImageType(bytes);
  if (!kind) {
    const head = Array.from(bytes.subarray(0, 8), (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
    console.warn(`[magic-bytes] từ chối file, khai báo ${declaredMime ?? 'không rõ'}, 8 byte đầu: ${head || '(rỗng)'}`);
    throw new UnsupportedFileError('File không phải ảnh JPEG, PNG hoặc WebP thật');
  }
  return kind;
}
