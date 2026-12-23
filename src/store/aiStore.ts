import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AI_PROVIDERS, providerById } from '@/core/aiProviders';
import type { RoleId } from '@/types';

export type AiThinking = 'off' | 'low' | 'medium' | 'high';

export type AiModuleKey =
  | 'todos'
  | 'tasks'
  | 'announcements'
  | 'rollcall'
  | 'grades'
  | 'dorm'
  | 'tickets'
  | 'care'
  | 'workflow'
  | 'insights';

export interface ProviderConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
}

interface AiState {
  /** AI 助手总开关 */
  enabled: boolean;
  provider: string;
  thinking: AiThinking;
  configs: Record<string, ProviderConfig>;
  /** 每个岗位可自定义各模块的系统提示词 */
  rolePrompts: Partial<Record<RoleId, Partial<Record<AiModuleKey, string>>>>;

  setEnabled: (enabled: boolean) => void;
  setProvider: (provider: string) => void;
  setThinking: (thinking: AiThinking) => void;
  updateConfig: (provider: string, patch: Partial<ProviderConfig>) => void;
  setPrompt: (role: RoleId, module: AiModuleKey, text: string) => void;
  clearPrompt: (role: RoleId, module: AiModuleKey) => void;
}

function defaultConfigs(): Record<string, ProviderConfig> {
  return Object.fromEntries(
    AI_PROVIDERS.map((provider) => [
      provider.id,
      { baseUrl: provider.baseUrl, model: provider.models[0] ?? '', apiKey: '' },
    ]),
  );
}

/** 旧版内置的默认地址，仅用于迁移时替换 */
const LEGACY_BASE: Record<string, string[]> = {
  deepseek: ['https://api.deepseek.com/v1'],
  minimax: ['https://api.minimax.chat/v1'],
  opencode: ['https://api.opencode.ai/v1'],
};

/** 已退役或过时的模型名，迁移时换成当前默认模型 */
const LEGACY_MODELS = new Set([
  'gpt-4.1',
  'gpt-4.1-mini',
  'o3',
  'o4-mini',
  'gpt-5-codex',
  'claude-sonnet-4-5',
  'claude-opus-4-1',
  'claude-haiku-4-5',
  'deepseek-chat',
  'deepseek-reasoner',
  'kimi-k2-0711-preview',
  'moonshot-v1-32k',
  'mimo-7b-rl',
  'MiniMax-M1',
  'abab6.5s-chat',
  'glm-4.5',
  'glm-4-plus',
  'glm-4-flash',
  'qwen3-max',
  'qwen-plus',
  'qwen-max',
  'grok-4',
  'grok-3',
  'gemini-2.5-pro',
  'gemini-2.5-flash',
]);

export const useAiStore = create<AiState>()(
  persist(
    (set) => ({
      enabled: false,
      provider: AI_PROVIDERS[0].id,
      thinking: 'medium',
      configs: defaultConfigs(),
      rolePrompts: {},

      setEnabled: (enabled) => set({ enabled }),
      setProvider: (provider) => set({ provider }),
      setThinking: (thinking) => set({ thinking }),

      updateConfig: (provider, patch) =>
        set((state) => {
          const def = providerById(provider);
          const current = state.configs[provider] ?? {
            baseUrl: def.baseUrl,
            model: def.models[0] ?? '',
            apiKey: '',
          };
          return { configs: { ...state.configs, [provider]: { ...current, ...patch } } };
        }),

      setPrompt: (role, module, text) =>
        set((state) => ({
          rolePrompts: {
            ...state.rolePrompts,
            [role]: { ...(state.rolePrompts[role] ?? {}), [module]: text },
          },
        })),

      clearPrompt: (role, module) =>
        set((state) => {
          const roleMap = { ...(state.rolePrompts[role] ?? {}) };
          delete roleMap[module];
          return { rolePrompts: { ...state.rolePrompts, [role]: roleMap } };
        }),
    }),
    {
      name: 'classcontrol.ai.v1',
      version: 2,
      migrate: (persisted, version) => {
        const state = persisted as { configs?: Record<string, ProviderConfig> } & Record<string, unknown>;
        if (version >= 2 || !state?.configs) return state as never;
        // 2026-12 官方接口调整：把旧的默认地址与已退役模型换成新的，用户自填的保持不变
        const configs: Record<string, ProviderConfig> = { ...state.configs };
        AI_PROVIDERS.forEach((provider) => {
          const def = providerById(provider.id);
          const current = configs[provider.id];
          if (!current) {
            configs[provider.id] = { baseUrl: def.baseUrl, model: def.models[0] ?? '', apiKey: '' };
            return;
          }
          const legacyBase = LEGACY_BASE[provider.id] ?? [];
          configs[provider.id] = {
            ...current,
            baseUrl: legacyBase.includes(current.baseUrl) ? def.baseUrl : current.baseUrl,
            model: LEGACY_MODELS.has(current.model) || !current.model ? (def.models[0] ?? '') : current.model,
          };
        });
        return { ...state, configs } as never;
      },
    },
  ),
);

/** 当前激活厂商的配置（补全默认值） */
export function activeAiConfig(): ProviderConfig {
  const { provider, configs } = useAiStore.getState();
  const def = providerById(provider);
  return configs[provider] ?? { baseUrl: def.baseUrl, model: def.models[0] ?? '', apiKey: '' };
}
