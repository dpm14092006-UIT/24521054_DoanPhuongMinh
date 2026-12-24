import { sniffFile } from './fileSignature';
import { z } from 'zod';
import { type Post, PostSchema } from '../types/post';
import { auth } from './firebase';

export class NetworkError extends Error {}
export class AccountChangedError extends Error {}

function draftOwner(uid: string) {
  const user = auth?.currentUser;
  if (!user || user.uid !== uid) throw new AccountChangedError('Tài khoản đã thay đổi; bản nháp vẫn được giữ cho chủ sở hữu');
  return user;
}

async function request(path: string, init: RequestInit = {}): Promise<unknown> {
  const res = await fetch(path, init).catch((e: unknown) => {
    throw init.signal?.aborted ? e : new NetworkError('Mất kết nối mạng');
  });
  if (res.status >= 502 && res.status <= 504) throw new NetworkError('Máy chủ tạm thời không phản hồi');
  if (!res.ok) throw new Error(`Máy chủ trả về lỗi ${res.status}`);
  return res.json();
}

async function authedPost(path: string, body: unknown, uid: string): Promise<unknown> {
  const token = await draftOwner(uid).getIdToken().catch((e: { code?: string }) => {
    throw e.code === 'auth/network-request-failed' ? new NetworkError('Mất kết nối mạng') : e;
  });
  draftOwner(uid); // token vừa nhận vẫn phải thuộc tài khoản đang xử lý bản nháp
  if (!token) throw new Error('Bạn cần đăng nhập trước');
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

export async function fetchPosts(signal: AbortSignal): Promise<Post[]> {
  return z.array(PostSchema).parse(await request('/api/v2/posts', { signal }));
}

export async function createPost(body: { caption: string; mediaUrl: string; clientRequestId: string }, uid: string) {
  return PostSchema.parse(await authedPost('/api/v2/posts', body, uid));
}

const SignSchema = z.object({
  uploadUrl: z.url(),
  fields: z.record(z.string(), z.union([z.string(), z.number()])),
});

export async function uploadImage(file: File, onProgress: (percent: number) => void, uid: string): Promise<string> {
  const realMime = await sniffFile(file);
  if (!realMime) throw new Error('File không phải ảnh JPEG/PNG/WebP thật');
  const signed = SignSchema.parse(await authedPost('/api/v2/media/sign', { mimeType: realMime, size: file.size }, uid));
  draftOwner(uid); // không dùng chữ ký cũ để tải ảnh sau khi đổi tài khoản
  const form = new FormData();
  for (const [key, value] of Object.entries(signed.fields)) form.append(key, String(value));
  form.append('file', file);

  // Dùng XMLHttpRequest vì fetch chưa báo được % đã tải lên.
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', signed.uploadUrl);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onerror = () => reject(new NetworkError('Mất mạng khi tải ảnh'));
    xhr.onload = () => {
      if (xhr.status !== 200) return reject(new Error(`Kho ảnh từ chối (${xhr.status})`));
      resolve(z.object({ secure_url: z.url() }).parse(JSON.parse(xhr.responseText)).secure_url);
    };
    xhr.send(form);
  });
}

export interface Draft {
  clientRequestId: string;
  uid: string;
  username: string;
  caption: string;
  file: File;
  createdAt: string;
  error?: string;
}

export async function submitDraft(draft: Draft, onProgress: (percent: number) => void = () => {}): Promise<Post> {
  const mediaUrl = await uploadImage(draft.file, onProgress, draft.uid);
  return createPost({ caption: draft.caption, mediaUrl, clientRequestId: draft.clientRequestId }, draft.uid);
}
