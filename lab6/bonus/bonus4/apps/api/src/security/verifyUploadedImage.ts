// Bonus 4: ảnh đi thẳng từ trình duyệt lên Cloudinary nên API không cầm được file lúc upload.
// Vì vậy trước khi lưu bài, API tự tải vài byte đầu của ảnh vừa nằm trên Cloudinary và soi chữ ký byte.
import { type ImageKind, SNIFF_BYTES, UnsupportedFileError, assertRealImage } from './fileSignature';

export class UploadCheckError extends Error {
  status = 400;
}

const ALLOWED_ORIGIN = 'https://res.cloudinary.com';

async function readHead(body: ReadableStream<Uint8Array>, size: number, signal: AbortSignal): Promise<Uint8Array> {
  const reader = body.getReader();
  const out = new Uint8Array(size);
  let filled = 0;
  let rejectAbort: (error: Error) => void = () => {};
  const aborted = new Promise<never>((_resolve, reject) => { rejectAbort = reject; });
  const onAbort = () => {
    void reader.cancel().catch(() => {});
    rejectAbort(new UploadCheckError('Đọc ảnh quá thời gian cho phép'));
  };
  signal.addEventListener('abort', onAbort, { once: true });
  try {
    signal.throwIfAborted();
    while (filled < size) {
      const { done, value } = await Promise.race([reader.read(), aborted]);
      signal.throwIfAborted();
      if (done) break;
      const take = value.subarray(0, size - filled);
      out.set(take, filled);
      filled += take.length;
    }
  } finally {
    signal.removeEventListener('abort', onAbort);
    await reader.cancel().catch(() => {}); // đủ byte rồi thì ngắt, không tải hết ảnh
  }
  return out.subarray(0, filled);
}

export async function verifyUploadedImage(
  mediaUrl: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5000,
): Promise<ImageKind> {
  let url: URL;
  try { url = new URL(mediaUrl); } catch { throw new UploadCheckError('mediaUrl không hợp lệ'); }
  // Chỉ gọi ra đúng máy chủ ảnh của Cloudinary, không cho client bắt API gọi tới địa chỉ khác (SSRF).
  if (url.origin !== ALLOWED_ORIGIN || url.username || url.password || !/^\/[^/]+\/image\/upload\//.test(url.pathname)) {
    throw new UploadCheckError('mediaUrl phải nằm trong kho ảnh upload trên res.cloudinary.com');
  }
  const signal = AbortSignal.timeout(timeoutMs);

  let res: Response;
  try {
    res = await fetchImpl(url, {
      headers: { Range: `bytes=0-${SNIFF_BYTES - 1}` },
      redirect: 'error',
      signal,
    });
  } catch {
    throw new UploadCheckError('Không đọc được ảnh vừa tải lên, hãy thử lại');
  }
  if (!(res.status === 200 || res.status === 206) || !res.body) {
    await res.body?.cancel().catch(() => {});
    throw new UploadCheckError(`Không đọc được ảnh vừa tải lên (mã ${res.status})`);
  }

  let bytes: Uint8Array;
  try { bytes = await readHead(res.body, SNIFF_BYTES, signal); }
  catch { throw new UploadCheckError('Không đọc được ảnh vừa tải lên, hãy thử lại'); }
  const kind = assertRealImage(bytes, res.headers.get('content-type') ?? undefined);

  // Đuôi trong URL (do Cloudinary đặt theo định dạng) phải khớp với nội dung thật.
  const ext = url.pathname.match(/\.(jpe?g|png|webp)$/i)?.[1]?.toLowerCase().replace('jpeg', 'jpg');
  if (ext && ext !== kind.ext) throw new UnsupportedFileError(`Đuôi .${ext} không khớp nội dung ${kind.mime}`);
  return kind;
}
