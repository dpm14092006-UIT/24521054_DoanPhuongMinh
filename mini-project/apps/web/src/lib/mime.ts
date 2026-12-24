import type { AllowedMime } from '@s3t/contracts';

/**
 * Đọc "magic bytes" để biết loại ảnh thật. Không tin phần đuôi file hay file.type
 * vì người dùng có thể đổi tên file .exe thành .jpg.
 */
export function sniffImageMime(bytes: Uint8Array): AllowedMime | null {
  const b = (i: number) => bytes[i] ?? -1;
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return 'image/jpeg';
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return 'image/png';
  const riff = b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46;
  const webp = b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50;
  if (riff && webp) return 'image/webp';
  return null;
}

export async function sniffFile(file: Blob): Promise<AllowedMime | null> {
  return sniffImageMime(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
}
