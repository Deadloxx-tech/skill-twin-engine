import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const proxyConfig = {
  '/api': {
    target: 'http://127.0.0.1:5050',
    changeOrigin: true,
  },
  '/socket.io': {
    target: 'http://127.0.0.1:5050',
    ws: true,
  },
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    strictPort: true,
    allowedHosts: true,
    proxy: proxyConfig,
  },
  preview: {
    port: 5175,
    strictPort: true,
    allowedHosts: true,
    proxy: proxyConfig,
  },
});
