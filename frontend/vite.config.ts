import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // The browser only ever talks to this origin in development, so the backend needs no CORS setup.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    mockReset: true,
    unstubGlobals: true,
    // Form tests that type through every field take 2 to 5 s on a busy machine or a small CI runner,
    // so the 5 s default fails them for being slow, not for being wrong.
    testTimeout: 20_000,
  },
});
