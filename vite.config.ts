import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  const proxy = {
    '/api': {
      target: 'http://127.0.0.1:4100',
      changeOrigin: true,
      secure: false,
    },
    '/uploads': {
      target: 'http://127.0.0.1:4100',
      changeOrigin: true,
      secure: false,
    },
    '/socket.io': {
      target: 'http://127.0.0.1:4100',
      changeOrigin: true,
      secure: false,
      ws: true,
    },
  };

  return {
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    preview: {
      proxy,
    },
    server: {
      proxy,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
