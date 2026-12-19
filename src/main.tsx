import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppRouter } from '@/router';
import { IS_DEMO } from '@/demo/config';
import { ensureDemoSeed } from '@/demo/seed';
import { applyTheme } from '@/store/themeStore';
import '@/styles/index.css';

// 首屏前先落一次主题 token，避免刷新时闪一下默认蓝色
applyTheme();

// 演示站点：先写入示例班级，再渲染路由，避免工作台闪空数据
if (IS_DEMO) ensureDemoSeed();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppRouter />
  </StrictMode>,
);
