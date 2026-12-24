import { auth } from './firebase';
import { readText } from './readText';

export interface CaptionStream {
  mode: string; // 'gemini' hoặc 'demo'
  pieces: AsyncIterable<string>;
}

export async function openCaptionStream(draft: string, signal: AbortSignal): Promise<CaptionStream> {
  const token = await auth?.currentUser?.getIdToken();
  if (!token) throw new Error('Bạn cần đăng nhập trước');
  const res = await fetch('/api/v2/ai/caption', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ draft }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(`Máy chủ trả về lỗi ${res.status}`);
  return { mode: res.headers.get('X-AI-Mode') ?? 'gemini', pieces: readText(res.body) };
}
