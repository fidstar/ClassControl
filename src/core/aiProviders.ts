export interface AiProviderDef {
  id: string;
  name: string;
  baseUrl: string;
  /** 常用模型，仅作输入建议，允许自由填写 */
  models: string[];
  /** 接口协议，决定服务端如何拼请求 */
  protocol: 'openai' | 'anthropic' | 'gemini';
  /** 参数说明，展示在选择器下方 */
  note?: string;
}

/**
 * 11 家厂商的接口信息（2026-12 核对官方文档）：
 * - OpenAI / DeepSeek / Kimi / MiMo / MiniMax / GLM / Qwen / Grok / OpenCode 走 OpenAI 兼容协议
 * - Claude 走 Anthropic Messages，Gemini 走 generateContent
 */
export const AI_PROVIDERS: AiProviderDef[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-6.3-astra', 'gpt-6.2-astra', 'gpt-6.2-sol'],
    protocol: 'openai',
    note: '当前旗舰为 GPT-6.3 Astra（2026-12 发布）。',
  },
  {
    id: 'claude',
    name: 'Claude',
    baseUrl: 'https://api.anthropic.com',
    models: ['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5', 'claude-fable-5-2'],
    protocol: 'anthropic',
    note: 'Opus 5.6 适合长程任务，Sonnet 5.6 速度与智能最均衡。',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com',
    models: ['deepseek-flash', 'deepseek-v4-pro'],
    protocol: 'openai',
    note: 'deepseek-chat / deepseek-reasoner 已在 2026-07 退役，改用 deepseek-flash。',
  },
  {
    id: 'kimi',
    name: 'Kimi（Moonshot）',
    baseUrl: 'https://api.moonshot.cn/v1',
    models: ['kimi-k2.7-code', 'kimi-k2.7-code-highspeed', 'kimi-k2.6'],
    protocol: 'openai',
    note: 'K2.7 Code 面向编程，K2.6 适合通用对话与多模态。',
  },
  {
    id: 'mimo',
    name: 'MiMo（小米）',
    baseUrl: 'https://api.xiaomimimo.com/v1',
    models: ['mimo-v2.6-pro', 'mimo-v2.6-flash', 'mimo-v2.6-pro-ultraspeed'],
    protocol: 'openai',
    note: 'V2.6 系列；Anthropic 协议端点为 /anthropic。',
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    baseUrl: 'https://api.minimaxi.com/v1',
    models: ['MiniMax-M3', 'MiniMax-M2.7', 'MiniMax-M2.7-highspeed'],
    protocol: 'openai',
    note: 'M3 支持 1M 上下文；海外账号改用 https://api.minimax.io/v1。',
  },
  {
    id: 'glm',
    name: 'GLM（智谱）',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    models: ['glm-5.3', 'glm-5.2', 'glm-5'],
    protocol: 'openai',
    note: 'GLM-5.3 为当前旗舰，编程与 Agent 能力提升明显。',
  },
  {
    id: 'qwen',
    name: 'Qwen（百炼）',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen4-max', 'qwen3.8-max', 'qwen3.7-plus'],
    protocol: 'openai',
    note: '专有部署可用 https://{你的业务空间ID}.cn-beijing.maas.aliyuncs.com/compatible-mode/v1。',
  },
  {
    id: 'grok',
    name: 'Grok（xAI）',
    baseUrl: 'https://api.x.ai/v1',
    models: ['grok-4.7', 'grok-4.3'],
    protocol: 'openai',
    note: 'Grok 4.7 是当前旗舰，支持可调推理强度。',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    models: ['gemini-4-argon', 'gemini-3.8-flash', 'gemini-3.6-flash'],
    protocol: 'gemini',
    note: 'Gemini 4 Argon 支持 low / medium / high 三档思考强度。',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    baseUrl: 'https://opencode.ai/zen/v1',
    models: ['qwen3.8-max', 'deepseek-v4-pro', 'minimax-m3'],
    protocol: 'openai',
    note: 'OpenCode Zen 提供 OpenAI 兼容端点；Go 订阅的端点见控制台。',
  },
];

export function providerById(id: string): AiProviderDef {
  return AI_PROVIDERS.find((item) => item.id === id) ?? AI_PROVIDERS[0];
}
