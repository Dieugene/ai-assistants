import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: {
    port: 8743,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8742',
        changeOrigin: false,
      },
    },
  },
});
