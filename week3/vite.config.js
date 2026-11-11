import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createPubgArenaApiPlugin } from './server/pubgArenaApi.js';

export default defineConfig({
  plugins: [react(), createPubgArenaApiPlugin()],
  test: {
    environment: 'jsdom',
    restoreMocks: true,
    clearMocks: true,
  },
});
