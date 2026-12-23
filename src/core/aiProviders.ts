export type AiProtocol = 'openai' | 'anthropic' | 'responses' | 'gemini' | 'interactions';

export interface AiProviderDef {
  id: string;
  name: string;
  baseUrl: string;
  /** 常用模型，仅作输入建议，允许自由填写 */
  models: string[];
  /** 接口协议，决定服务端如何拼请求 */
  protocol: AiProtocol;
  /** 参数说明，展示在选择器下方 */
  note?: string;
}

/**
 * 11 家厂商的接口参数（2026-12 核对，与用户提供的中转站/官方参数一致）：
 * - OpenAI / xAI 走 Responses（/responses）
 * - Anthropic、DeepSeek、MiMo、MiniMax、阿里云百炼走 Anthropic Messages
 * - Kimi Code、BigModel、OpenCode Go 走 OpenAI Chat Completions
 * - Gemini 走 Google Interactions（/interactions），不可用时服务端回退 generateContent
 */
export const AI_PROVIDERS: AiProviderDef[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://ai98pro.xyz/v1',
    models: [
      'gpt-6.1-sol',
      'gpt-6.1-terra',
      'gpt-6-luna',
      'gpt-6-astra',
      'gpt-5.6-sol',
      'gpt-5.6-terra',
      'gpt-5.6-luna',
      'gpt-5.6',
      'gpt-5.4',
      'gpt-5.4-pro',
      'gpt-5.4-mini',
      'gpt-5.4-nano',
      'gpt-5.3-codex',
    ],
    protocol: 'responses',
    note: '统一走中转站 ai98pro.xyz；如需官方直连改成 https://api.openai.com/v1。',
  },
  {
    id: 'claude',
    name: 'Anthropic',
    baseUrl: 'https://ai98pro.xyz/v1',
    models: [
      'claude-opus-5-5',
      'claude-sonnet-5-5',
      'claude-haiku-5-5',
      'claude-fable-5-1',
      'claude-fable-5',
      'claude-opus-5',
      'claude-sonnet-5',
      'claude-haiku-4-5-20251001',
    ],
    protocol: 'anthropic',
    note: 'Anthropic Messages 协议；官方直连用 https://api.anthropic.com。',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/anthropic',
    models: ['deepseek-flash', 'deepseek-v4-pro'],
    protocol: 'anthropic',
    note: '走 Anthropic 兼容端点；OpenAI 格式可用 https://api.deepseek.com。',
  },
  {
    id: 'kimi',
    name: 'Kimi Code（国内）',
    baseUrl: 'https://api.kimi.com/coding/v1',
    models: ['k3.1-pro', 'k3.1-pro-highspeed', 'k3', 'k3-256k', 'kimi-for-coding', 'kimi-for-coding-highspeed'],
    protocol: 'openai',
    note: 'Kimi Code 订阅专用端点，兼容 OpenAI Chat Completions。',
  },
  {
    id: 'mimo',
    name: 'Xiaomi MiMo',
    baseUrl: 'https://api.xiaomimimo.com/anthropic',
    models: ['mimo-v2.6-pro', 'mimo-v2.6-flash', 'mimo-v2.5-pro', 'mimo-v2.5'],
    protocol: 'anthropic',
    note: 'V2.6 系列；OpenAI 格式端点把路径换成 /v1。',
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    baseUrl: 'https://api.minimaxi.com/anthropic',
    models: [
      'MiniMax-M4',
      'MiniMax-M3.1-Flash',
      'MiniMax-M3',
      'MiniMax-M2.7',
      'MiniMax-M2.7-highspeed',
      'MiniMax-M2.5',
      'MiniMax-M2.5-highspeed',
    ],
    protocol: 'anthropic',
    note: 'Anthropic 兼容端点；海外账号域名改为 api.minimax.io。',
  },
  {
    id: 'glm',
    name: 'BigModel（GLM）',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    models: [
      'GLM-5.4',
      'GLM-5.3',
      'GLM-5.3-Flash',
      'GLM-5V-Turbo',
      'GLM-5.1',
      'GLM-5.1-Highspeed',
      'GLM-5',
      'GLM-5-Turbo',
      'GLM-4.7',
    ],
    protocol: 'openai',
    note: 'Chat Completions 协议；编码套餐需使用专属 Coding 端点。',
  },
  {
    id: 'qwen',
    name: '阿里云百炼（中国）',
    baseUrl: 'https://dashscope.aliyuncs.com/apps/anthropic',
    models: [
      'qwen3.8-max',
      'qwen3.8-flash',
      'qwen3.7-max',
      'qwen3.7-plus',
      'qwen3.7-flash',
      'qwen3.6-plus',
      'qwen3.6-flash',
      'qwen3.5-plus',
      'qwen3.5-flash',
      'qwen3-max',
      'qwen-plus',
      'qwen-flash',
      'qwen3-vl-plus',
    ],
    protocol: 'anthropic',
    note: '百炼 Anthropic 兼容端点；OpenAI 兼容用 /compatible-mode/v1。',
  },
  {
    id: 'grok',
    name: 'xAI',
    baseUrl: 'https://ai98pro.xyz/v1',
    models: ['grok-4.7', 'grok-4.6', 'grok-build-0.1', 'grok-4.3'],
    protocol: 'responses',
    note: '官方直连为 https://api.x.ai/v1，同样走 Responses 协议。',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    models: ['gemini-4-carbon', 'gemini-4-neon', 'gemini-4-hydrogen', 'gemini-4-argon'],
    protocol: 'interactions',
    note: '优先 Google Interactions；网关不支持时自动回退 generateContent。',
  },
  {
    id: 'opencode',
    name: 'OpenCode Go（Chat）',
    baseUrl: 'https://opencode.ai/zen/go/v1',
    models: [
      'minimax-m3.1-flash',
      'kimi-k3.1-pro',
      'glm-5.3-flash',
      'glm-5.3',
      'kimi-k3',
      'kimi-k2.7-code',
      'deepseek-v4.1-flash',
      'deepseek-v4-pro',
      'mimo-v2.6-pro',
      'mimo-v2.6-flash',
      'mimo-v2.5',
      'mimo-v2.5-pro',
      'glm-5.2',
      'glm-5.1',
      'kimi-k2.6',
      'deepseek-v4-flash',
      'deepseek-v4-flash-vision-exp',
      'hy4-preview',
      'hy3',
    ],
    protocol: 'openai',
    note: 'OpenCode Go 的 Chat 端点，兼容 OpenAI Chat Completions。',
  },
];

export function providerById(id: string): AiProviderDef {
  return AI_PROVIDERS.find((item) => item.id === id) ?? AI_PROVIDERS[0];
}
