/** 演示模式开关：用 `npm run build:demo` 构建时注入，正式构建恒为 false */
export const IS_DEMO = import.meta.env.VITE_DEMO === '1';
