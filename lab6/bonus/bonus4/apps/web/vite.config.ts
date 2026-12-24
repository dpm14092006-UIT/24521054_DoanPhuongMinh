import { previewSecurityHeaders } from './security-headers';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  preview: { headers: previewSecurityHeaders() },
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:4000' } },
});
