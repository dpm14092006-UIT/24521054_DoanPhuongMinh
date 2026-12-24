import { CloudinaryUploadSchema, MAX_UPLOAD_BYTES, SignResponseSchema, type AllowedMime } from '@s3t/contracts';
import { env } from '../env';
import { apiFetch } from './api';
import { sniffFile } from './mime';

export class UploadRejected extends Error {}

/** Kiểm tra trên máy trước khi xin chữ ký: kích thước và loại ảnh thật (magic bytes). */
export async function precheck(file: File): Promise<AllowedMime> {
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadRejected('Ảnh lớn hơn 5 MB. Hãy chọn ảnh nhỏ hơn.');
  const mime = await sniffFile(file);
  if (!mime) throw new UploadRejected('File này không phải ảnh JPG, PNG hoặc WebP.');
  return mime;
}

/**
 * Tải ảnh THẲNG lên Cloudinary bằng chữ ký từ API. Byte ảnh không bao giờ đi qua server của mình,
 * nên RAM của API không phụ thuộc kích thước ảnh (slide 30).
 */
export async function uploadDirect(file: File, token: string, signal?: AbortSignal): Promise<string> {
  const mimeType = await precheck(file);
  const sig = await apiFetch('/media/sign', SignResponseSchema, { method: 'POST', token, body: { mimeType, size: file.size }, signal });
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);
  form.append('allowed_formats', sig.allowedFormats);
  const res = await fetch(`${env.VITE_CLOUDINARY_UPLOAD_BASE}/${sig.cloudName}/image/upload`, { method: 'POST', body: form, signal: signal ?? null });
  if (!res.ok) throw new UploadRejected(`Cloudinary từ chối ảnh (mã ${res.status}).`);
  return CloudinaryUploadSchema.parse(await res.json()).secure_url;
}
