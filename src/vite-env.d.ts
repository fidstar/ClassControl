/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** mock | http —— 决定 apiClient 走向 */
  readonly VITE_API_MODE?: 'mock' | 'http';
  /** 真实后端前缀，默认 /api/v1 */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
