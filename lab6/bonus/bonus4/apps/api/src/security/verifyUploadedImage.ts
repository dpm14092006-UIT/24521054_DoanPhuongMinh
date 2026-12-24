// Bonus 4: ảnh đi thẳng từ trình duyệt lên Cloudinary nên API không cầm được file lúc upload.
// Vì vậy trước khi lưu bài, API tự tải vài byte đầu của ảnh vừa nằm trên Cloudinary và soi chữ ký byte.
import { type ImageKind, SNIFF_BYTES, UnsupportedFileError, assertRealImage } from './fileSignature';

export class UploadCheckError extends Error {
  status = 400;
}

const ALLOWED_ORIGIN = 'https://res.cloudinary.com';

async function readHead(body: ReadableStream<Uint8Array>, size: number): Promise<Uint8Array> {
  const reader = body.getReader();
  const out = new Uint8Array(size);
  let filled = 0;
  try {
    while (filled < size) {
      const { done, value } = await reader.read();
      if (done) break;
      const take = value.subarray(0, size - filled);
      out.set(take, filled);
      filled += take.length;
    }
  } finally {
    await reader.cancel().catch(() => {}); // đủ byte rồi thì ngắt, không tải hết ảnh
  }
  return out.subarray(0, filled);
}

export async function verifyUploadedImage(
  mediaUrl: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5000,
): Promise<ImageKind> {
  const url = new URL(mediaUrl);
  // Chỉ gọi ra đúng máy chủ ảnh của Cloudinary, không cho client bắt API gọi tới địa chỉ khác (SSRF).
  if (url.origin !== ALLOWED_ORIGIN) throw new UploadCheckError('mediaUrl phải nằm trên res.cloudinary.com');

  let res: Response;
  try {
    res = await fetchImpl(url, {
      headers: { Range: `bytes=0-${SNIFF_BYTES - 1}` },
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new UploadCheckError('Không đọc được ảnh vừa tải lên, hãy thử lại');
  }
  if (!(res.status === 200 || res.status === 206) || !res.body) {
    throw new UploadCheckError(`Không đọc được ảnh vừa tải lên (mã ${res.status})`);
  }

  const kind = assertRealImage(await readHead(res.body, SNIFF_BYTES), res.headers.get('content-type') ?? undefined);

  // Đuôi trong URL (do Cloudinary đặt theo định dạng) phải khớp với nội dung thật.
  const ext = url.pathname.match(/\.(jpe?g|png|webp)$/i)?.[1]?.toLowerCase().replace('jpeg', 'jpg');
  if (ext && ext !== kind.ext) throw new UnsupportedFileError(`Đuôi .${ext} không khớp nội dung ${kind.mime}`);
  return kind;
}
