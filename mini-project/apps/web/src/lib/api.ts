import { ApiErrorSchema } from '@s3t/contracts';
import type { z } from 'zod';
import { env } from '../env';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
}

/** fetch có kiểm tra res.ok và parse kết quả bằng Zod. Không có `any` lọt ra ngoài. */
export async function apiFetch<S extends z.ZodType>(path: string, schema: S, opts: ApiOptions = {}): Promise<z.infer<S>> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  const res = await fetch(`${env.VITE_API_URL}/api/v2${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body === undefined ? null : JSON.stringify(opts.body),
    signal: opts.signal ?? null,
  });
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ApiErrorSchema.safeParse(json);
    throw new ApiError(parsed.success ? parsed.data.error : `Lỗi máy chủ (${res.status})`, res.status);
  }
  return schema.parse(json);
}

export function errorMessage(err: unknown): string {
  if (err instanceof DOMException && err.name === 'AbortError') return 'Đã huỷ.';
  if (err instanceof ApiError) return err.message;
  if (err instanceof TypeError) return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
  return err instanceof Error ? err.message : 'Có lỗi không xác định.';
}
