import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiProxyTarget = process.env.VITE_PROXY_TARGET || `http://localhost:${process.env.PORT_API || 4000}`;
const realtimeProxyTarget = `ws://localhost:${process.env.PORT_REALTIME || 4002}`;

export default defineConfig({
  envDir: '../..',
  plugins: [react()],
  server: {
    port: Number(process.env.PORT_WEB || 3000),
    proxy: {
      '/api': {
        target: apiProxyTarget,
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: realtimeProxyTarget,
        ws: true,
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'three-vendor': ['three', '@react-three/fiber', '@react-three/drei'],
          'motion-vendor': ['framer-motion', 'gsap'],
          'pdf-vendor': ['jspdf'],
        },
      },
    },
  },
});
