import react from '@vitejs/plugin-react';
import { defineProject } from 'vitest/config';

export default defineProject({
  plugins: [react()],
  test: { name: 'web', environment: 'jsdom', env: { VITE_AUTH_MODE: 'stub', VITE_API_URL: 'http://api.test' }, setupFiles: ['./test/setup.ts'], include: ['test/**/*.test.{ts,tsx}'] },
});
