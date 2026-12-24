import { useCallback, useEffect, useState } from 'react';
import type { z } from 'zod';
import { apiFetch, errorMessage } from './api';

interface Result<T> {
  path: string;
  data: T | null;
  error: string;
}

/**
 * Hook tải dữ liệu dùng chung: parse bằng Zod, huỷ request bằng AbortController khi đổi đường dẫn
 * hoặc rời trang, và không trả dữ liệu cũ của đường dẫn trước. `schema` phải là hằng khai báo ngoài component.
 */
export function useApiData<S extends z.ZodType>(path: string, schema: S) {
  const [result, setResult] = useState<Result<z.infer<S>>>({ path, data: null, error: '' });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    apiFetch(path, schema, { signal: ctrl.signal })
      .then((data) => setResult({ path, data, error: '' }))
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) setResult({ path, data: null, error: errorMessage(err) });
      });
    return () => ctrl.abort();
  }, [path, schema, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = result.path === path;
  return { data: current ? result.data : null, error: current ? result.error : '', reload };
}
