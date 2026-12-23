import { Check, Eye, EyeOff, Loader2, RefreshCw } from 'lucide-react';
import clsx from 'clsx';
import { useState } from 'react';
import { Button, Card, Chip, Segmented, Switch } from '@/components/ui/primitives';
import { Select } from '@/components/ui/Select';
import { serverApi, ServerError } from '@/api/server';
import { AI_PROVIDERS, providerById } from '@/core/aiProviders';
import { IS_DEMO } from '@/demo/config';
import { useAiStore } from '@/store/aiStore';
import type { AiThinking } from '@/store/aiStore';
import { useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';

/** 当前厂商的接口格式，按 parameters 里约定的协议展示 */
function protocolOf(provider: string): string {
  const protocol = providerById(provider).protocol;
  if (protocol === 'anthropic') return 'Anthropic Messages（/v1/messages）';
  if (protocol === 'responses') return 'Responses（/responses）';
  if (protocol === 'interactions') return 'Google Interactions（/interactions）';
  if (protocol === 'gemini') return 'Gemini generateContent';
  return 'Chat Completions（/chat/completions）';
}

/** 「自定义模型」在下拉里的占位值，避免出现第二个模型输入框 */
const CUSTOM_MODEL = '__custom__';

export function ModelSettings() {
  const provider = useAiStore((s) => s.provider);
  const configs = useAiStore((s) => s.configs);
  const thinking = useAiStore((s) => s.thinking);
  const enabled = useAiStore((s) => s.enabled);
  const setProvider = useAiStore((s) => s.setProvider);
  const updateConfig = useAiStore((s) => s.updateConfig);
  const setThinking = useAiStore((s) => s.setThinking);
  const setEnabled = useAiStore((s) => s.setEnabled);
  const token = useSessionStore((s) => s.token);
  const toast = useToastStore((s) => s.push);

  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  /** 哪个厂商处于「自定义模型」输入状态 */
  const [customFor, setCustomFor] = useState<string | null>(null);

  const def = providerById(provider);
  const config = configs[provider] ?? { baseUrl: def.baseUrl, model: def.models[0] ?? '', apiKey: '' };
  const customMode = customFor === provider;

  const test = async () => {
    if (IS_DEMO) {
      toast('演示环境使用内置样例输出，无需配置模型', { tone: 'warn' });
      return;
    }
    if (!config.apiKey || !config.model) {
      toast('请先填写 API Key 与模型', { tone: 'warn' });
      return;
    }
    if (!token) {
      toast('请先登录', { tone: 'warn' });
      return;
    }
    setBusy(true);
    try {
      await serverApi.aiChat(token, {
        provider,
        baseUrl: config.baseUrl.trim() || def.baseUrl,
        model: config.model.trim(),
        apiKey: config.apiKey.trim(),
        thinking,
        system: '你是连接测试助手，只回复四个字：连接成功。',
        messages: [{ role: 'user', content: '请回复：连接成功' }],
      });
      toast('连接成功', { tone: 'ok' });
    } catch (error) {
      toast('连接失败', {
        tone: 'danger',
        desc: error instanceof ServerError ? error.message : (error as Error).message,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[248px_1fr]">
      {/* 左：厂商列表 */}
      <Card padded={false} className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
          <span className="text-tiny font-medium uppercase tracking-[0.12em] text-faint">云端模型</span>
          <Chip tone="muted">{AI_PROVIDERS.length} 家</Chip>
        </div>
        <div className="p-1.5">
          {AI_PROVIDERS.map((item) => {
            const itemConfig = configs[item.id];
            const configured = Boolean(itemConfig?.apiKey);
            const active = item.id === provider;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setProvider(item.id)}
                className={clsx(
                  'flex w-full items-center gap-2 rounded-[10px] border px-2.5 py-2 text-left text-footnote transition-colors',
                  active
                    ? 'border-lineStrong bg-accentSoft font-medium text-ink'
                    : 'border-transparent text-muted hover:bg-[rgba(120,120,128,0.10)] hover:text-ink',
                )}
              >
                <span
                  aria-hidden
                  className={clsx(
                    'h-1.5 w-1.5 shrink-0 rounded-full',
                    configured ? 'bg-[color:var(--ok)]' : 'bg-[rgba(120,120,128,0.45)]',
                  )}
                />
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                {active && <Check size={13} className="shrink-0 text-accent" />}
              </button>
            );
          })}
        </div>
        <p className="border-t border-line px-3 py-2 text-tiny leading-relaxed text-faint">
          绿点表示已填写 API Key；密钥仅保存在本机，不写入班级数据。
        </p>
      </Card>

      {/* 右：厂商配置 */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-headline text-ink">{def.name}</h2>
              {enabled ? <Chip tone="ok">已启用</Chip> : <Chip tone="muted">已关闭</Chip>}
            </div>
            <p className="mt-1 text-footnote text-muted">{protocolOf(provider)}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-footnote text-muted">AI 助手总开关</span>
            <Switch checked={enabled} onChange={setEnabled} label="AI 助手开关" />
          </div>
        </div>

        <div className="mt-5 grid gap-4">
          {IS_DEMO && (
            <p className="rounded-field bg-accentSoft px-3 py-2 text-tiny leading-relaxed text-accent">
              演示环境不连接真实模型：这里可以浏览各厂商的配置项，生成时统一使用内置样例输出。
            </p>
          )}
          <label className="block">
            <span className="mb-1.5 block text-footnote text-muted">Base URL</span>
            <input
              value={config.baseUrl}
              onChange={(event) => updateConfig(provider, { baseUrl: event.target.value })}
              placeholder="https://api.example.com/v1"
              className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 font-mono text-tiny text-ink outline-none focus:border-accent focus:bg-surface"
            />
          </label>

          <div className="block">
            <span className="mb-1.5 block text-footnote text-muted">API 格式</span>
            <div className="flex h-[42px] items-center rounded-field border border-line bg-surface2 px-3 text-footnote text-muted">
              {protocolOf(provider)}
            </div>
          </div>

          <label className="block">
            <span className="mb-1.5 flex items-center justify-between text-footnote text-muted">
              API Key
              <span className="text-tiny text-faint">在厂商控制台创建后粘贴到这里</span>
            </span>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={config.apiKey}
                onChange={(event) => updateConfig(provider, { apiKey: event.target.value })}
                placeholder="仅保存在本机，不写入班级数据"
                className="h-[42px] w-full rounded-field border border-line bg-surface2 pl-3 pr-11 font-mono text-tiny text-ink outline-none focus:border-accent focus:bg-surface"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? '隐藏密钥' : '显示密钥'}
                className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-[8px] text-faint transition-colors hover:text-ink"
              >
                {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="block">
              <span className="mb-1.5 block text-footnote text-muted">模型</span>
              <Select
                value={customMode ? CUSTOM_MODEL : def.models.includes(config.model) ? config.model : CUSTOM_MODEL}
                options={[
                  ...def.models.map((model) => ({ value: model, label: model })),
                  { value: CUSTOM_MODEL, label: '自定义模型…' },
                ]}
                onChange={(value) => {
                  if (value === CUSTOM_MODEL) {
                    setCustomFor(provider);
                    if (def.models.includes(config.model)) updateConfig(provider, { model: '' });
                  } else {
                    setCustomFor(null);
                    updateConfig(provider, { model: value });
                  }
                }}
                placeholder="选择模型"
                ariaLabel="选择模型"
              />
              {(customMode || !def.models.includes(config.model)) && (
                <input
                  value={config.model}
                  onChange={(event) => updateConfig(provider, { model: event.target.value })}
                  placeholder="填写模型 ID"
                  className="mt-2 h-[38px] w-full rounded-field border border-line bg-surface2 px-3 font-mono text-tiny text-ink outline-none focus:border-accent focus:bg-surface"
                />
              )}
              {def.note && <p className="mt-2 text-tiny leading-relaxed text-faint">{def.note}</p>}
            </div>

            <div className="block">
              <span className="mb-1.5 block text-footnote text-muted">思考强度</span>
              <Segmented<AiThinking>
                value={thinking}
                onChange={setThinking}
                options={[
                  { value: 'off', label: '关闭' },
                  { value: 'low', label: '低' },
                  { value: 'medium', label: '中' },
                  { value: 'high', label: '高' },
                ]}
              />
              <p className="mt-2 text-tiny leading-relaxed text-faint">
                支持 reasoning_effort / thinking.budget_tokens 的模型会自动带上对应参数。
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <Button size="sm" variant="ghost" disabled={busy} onClick={test}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              {busy ? '测试中…' : '测试连接'}
            </Button>
            <span className="text-tiny text-faint">修改即时保存在本机，无需额外保存</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
