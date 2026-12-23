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
      version: 3,
      migrate: (persisted, version) => {
        const state = persisted as { configs?: Record<string, ProviderConfig> } & Record<string, unknown>;
        if (version >= 3 || !state?.configs) return state as never;
        // 接口参数整体更新：地址与模型回到最新默认值，API Key 与提示词保留
        const configs: Record<string, ProviderConfig> = { ...state.configs };
        AI_PROVIDERS.forEach((provider) => {
          const current = configs[provider.id];
          configs[provider.id] = {
            baseUrl: provider.baseUrl,
            model: provider.models[0] ?? '',
            apiKey: current?.apiKey ?? '',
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
