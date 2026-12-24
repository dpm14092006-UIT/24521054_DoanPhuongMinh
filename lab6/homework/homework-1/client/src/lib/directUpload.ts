import { CloudinaryUploadResultSchema, type SignedUpload } from '../types/upload';

export type UploadFn = (file: File, signed: SignedUpload, onProgress: (percent: number) => void, signal?: AbortSignal) => Promise<string>;

// Browser-native direct upload: standard FormData + XMLHttpRequest (fetch has no upload progress).
// No Node 'form-data' package and no storage secret in the bundle: only the signed params.
export const uploadDirect: UploadFn = (file, signed, onProgress, signal) =>
  new Promise<string>((resolve, reject) => {
    const form = new FormData();
    form.append('file', file);
    form.append('api_key', signed.apiKey);
    form.append('signature', signed.signature);
    for (const [key, value] of Object.entries(signed.params)) form.append(key, String(value));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', signed.uploadUrl);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`Upload failed (${xhr.status})`));
        return;
      }
      try {
        const parsed = CloudinaryUploadResultSchema.safeParse(JSON.parse(xhr.responseText));
        if (!parsed.success) throw new Error('bad body');
        onProgress(100);
        resolve(parsed.data.secure_url);
      } catch {
        reject(new Error('Upload response was not understood'));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
    signal?.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(form);
  });
