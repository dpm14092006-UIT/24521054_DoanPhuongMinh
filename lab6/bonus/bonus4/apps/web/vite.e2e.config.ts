import { previewSecurityHeaders } from './security-headers';
// Chỉ dùng cho test offline: thay lib/firebase bằng người dùng giả, vì đăng nhập Google không tự động hóa được.
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const fake = fileURLToPath(new URL('../../tests/e2e/fakeFirebase.ts', import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [
    react(),
    { name: 'fake-firebase', enforce: 'pre', resolveId: (id) => (/^(\.\/|\.\.\/lib\/|\.\/lib\/)firebase$/.test(id) ? fake : null) },
  ],
  build: { outDir: 'dist-e2e' },
  preview: { headers: previewSecurityHeaders(), port: Number(process.env.E2E_AUTH_PORT ?? 4574), strictPort: true },
});
