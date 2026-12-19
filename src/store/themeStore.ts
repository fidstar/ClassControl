import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { cssVariables, DEFAULT_THEME_ID, themeSpecById, tokensFor } from '@/core/themes';
import type { ThemeMode } from '@/core/themes';

interface ThemeState {
  mode: ThemeMode;
  themeId: string;
  /** 自定义背景图（压缩后的 dataURL） */
  background: string | null;
  /** 背景模糊半径（px） */
  blur: number;

  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  setTheme: (id: string) => void;
  setBackground: (dataUrl: string | null) => void;
  setBlur: (value: number) => void;
  reset: () => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      mode: 'light',
      themeId: DEFAULT_THEME_ID,
      background: null,
      blur: 14,

      setMode: (mode) => {
        withThemeTransitionOff(() => {
          set({ mode });
          applyTheme();
        });
      },
      toggleMode: () => {
        withThemeTransitionOff(() => {
          set({ mode: get().mode === 'dark' ? 'light' : 'dark' });
          applyTheme();
        });
      },
      setTheme: (themeId) => {
        set({ themeId });
        applyTheme();
      },
      setBackground: (background) => {
        set({ background });
        applyTheme();
      },
      setBlur: (blur) => {
        set({ blur });
        applyTheme();
      },
      reset: () => {
        set({ mode: 'light', themeId: DEFAULT_THEME_ID, background: null, blur: 14 });
        applyTheme();
      },
    }),
    {
      name: 'classcontrol.theme.v1',
      version: 2,
      migrate: (state, version) => {
        const previous = (state ?? {}) as Partial<ThemeState>;
        // v1 的默认主题是「砖红米色」，升级后未主动选过配色的一律换成青瓷
        if (version < 2 && (!previous.themeId || previous.themeId === 'default')) {
          return { ...previous, themeId: DEFAULT_THEME_ID } as never;
        }
        return previous as never;
      },
    },
  ),
);

/**
 * 切换配色时短暂关闭全局过渡：
 * 否则几十个元素同时跑颜色过渡 + 背景模糊重绘，会明显卡顿。
 */
function withThemeTransitionOff(run: () => void): void {
  if (typeof document === 'undefined') {
    run();
    return;
  }
  const root = document.documentElement;
  root.classList.add('theme-switching');
  run();
  window.setTimeout(() => root.classList.remove('theme-switching'), 80);
}

/** 把当前主题写入 :root 的 CSS 变量 */
export function applyTheme(): void {
  if (typeof document === 'undefined') return;
  const { mode, themeId, background } = useThemeStore.getState();
  const root = document.documentElement;
  const tokens = tokensFor(themeSpecById(themeId), mode);
  Object.entries(cssVariables(tokens)).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
  root.dataset.theme = mode;
  root.dataset.hasBg = background ? 'true' : 'false';
  root.style.colorScheme = mode;
}

/**
 * 读取并压缩背景图：最长边压到 1600px、JPEG 0.82，
 * 超过 1.5MB 时自动降质量，避免 5MB 的 localStorage 被一张原图塞满。
 */
export function readBackgroundImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('请选择图片文件'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('图片读取失败'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('图片解析失败'));
      image.onload = () => {
        const max = 1600;
        const scale = Math.min(1, max / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('当前浏览器不支持图片处理'));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        let quality = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > MAX_BACKGROUND_CHARS && quality > 0.46) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** 背景图 dataURL 的长度上限（约 1.5MB 原图），给业务数据留出空间 */
const MAX_BACKGROUND_CHARS = 1_500_000;
