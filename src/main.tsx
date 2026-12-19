import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppRouter } from '@/router';
import { applyTheme } from '@/store/themeStore';
import '@/styles/index.css';

// 首屏前先落一次主题 token，避免刷新时闪一下默认蓝色
applyTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppRouter />
  </StrictMode>,
);
