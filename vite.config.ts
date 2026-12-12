import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // 使用项目根目录绝对路径，避免额外引入 Node 类型
    alias: {
      '@': '/src',
    },
  },
  // 产物与缓存全部留在工作区内
  cacheDir: './.cache/vite',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  server: {
    port: 5180,
    strictPort: false,
    host: '127.0.0.1',
  },
});
