import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-expect-error 本地 API 插件是无类型的 .mjs，仅开发期使用
import { localApiPlugin } from './vite-plugin-api.mjs';

export default defineConfig({
  plugins: [react(), localApiPlugin()],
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
