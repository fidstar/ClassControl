import { ArrowUpRight, Loader2, Send, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Chip } from '@/components/ui/primitives';
import { serverApi, ServerError } from '@/api/server';
import { canView } from '@/core/permissions';
import { IS_DEMO } from '@/demo/config';
import { demoCommandPlan } from '@/demo/aiSamples';
import { providerById } from '@/core/aiProviders';
import { useAiStore } from '@/store/aiStore';
import { useAppStore } from '@/store/appStore';
import { useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';
import { buildOverviewContext } from '@/pages/ai/context';
import {
  COMMAND_PROMPT,
  executeCommandPlan,
  parseCommandPlan,
  type CommandOutcome,
} from '@/pages/ai/commands';

interface Message {
  id: number;
  role: 'user' | 'ai';
  text: string;
  outcomes?: CommandOutcome[];
  blocked?: string[];
}

const QUICK_COMMANDS = [
  '把这周的班级事务拆成待办',
  '起草一条期末复习安排公告',
  '给学委派一个汇总材料的任务',
  '帮我搭一个团日活动流程',
];

let seq = 0;

/** 常驻 AI 执行助手：一句话说明要办的事，AI 直接落库，不用逐页点按钮 */
export function AiCommander() {
  const navigate = useNavigate();
  const currentRole = useAppStore((s) => s.currentRole);
  const enabled = useAiStore((s) => s.enabled);
  const provider = useAiStore((s) => s.provider);
  const thinking = useAiStore((s) => s.thinking);
  const configs = useAiStore((s) => s.configs);
  const token = useSessionStore((s) => s.token);
  const toast = useToastStore((s) => s.push);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const def = providerById(provider);
  const config = configs[provider] ?? { baseUrl: def.baseUrl, model: def.models[0] ?? '', apiKey: '' };
  const ready = IS_DEMO || Boolean(config.apiKey && config.model);

  useEffect(() => {
    if (!open) return;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy, open]);

  // 普通同学没有 AI 权限，常驻入口不渲染
  if (!canView('ai', currentRole)) return null;

  const pushAi = (message: Omit<Message, 'id' | 'role'>) => {
    setMessages((prev) => [...prev, { id: (seq += 1), role: 'ai', ...message }]);
  };

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || busy) return;
    if (!enabled) {
      toast('AI 助手还没开启', { tone: 'warn', desc: '点右上角开关或到 AI 助手页面开启' });
      return;
    }
    if (!ready) {
      toast('先配置模型', { tone: 'warn', desc: '到 AI 助手 → 模型设置填写 API Key' });
      return;
    }
    setInput('');
    setMessages((prev) => [...prev, { id: (seq += 1), role: 'user', text }]);
    setBusy(true);

    // 带上最近几轮对话，才能理解「再加一条」「改成明天」这类追问
    const history = messages.slice(-6).map((item) => ({
      role: item.role === 'user' ? ('user' as const) : ('assistant' as const),
      content: item.text,
    }));

    try {
      const content = await ask(text, history);
      const plan = parseCommandPlan(content, currentRole);
      if (!plan) {
        pushAi({ text: content.slice(0, 800) });
        return;
      }
      const { outcomes, blocked } = executeCommandPlan(plan, currentRole);
      pushAi({
        text: plan.reply || '已按你的要求处理。',
        outcomes: outcomes.length ? outcomes : undefined,
        blocked: blocked.length ? blocked : undefined,
      });
      if (outcomes.length) toast('执行完成', { tone: 'ok', desc: plan.reply });
    } catch (error) {
      pushAi({ text: `执行失败：${error instanceof ServerError || error instanceof Error ? error.message : '未知错误'}` });
    } finally {
      setBusy(false);
    }
  };

  const ask = async (
    text: string,
    history: { role: 'user' | 'assistant'; content: string }[],
  ): Promise<string> => {
    if (IS_DEMO) {
      await new Promise((resolve) => {
        window.setTimeout(resolve, 650);
      });
      return demoCommandPlan(text);
    }
    if (!token) throw new Error('请先登录');
    const response = await serverApi.aiChat(token, {
      provider,
      baseUrl: config.baseUrl.trim() || def.baseUrl,
      model: config.model.trim(),
      apiKey: config.apiKey.trim(),
      thinking,
      system: COMMAND_PROMPT,
      messages: [
        ...history,
        { role: 'user', content: `班级现状：${buildOverviewContext()}\n我的指令：${text}` },
      ],
    });
    return response.text;
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="AI 执行助手"
        className="fixed bottom-5 right-4 z-[60] flex h-12 items-center gap-2 rounded-full border border-line bg-surface pl-3.5 pr-4 text-subhead font-medium text-ink shadow-lg transition-transform hover:-translate-y-0.5 sm:bottom-6 sm:right-6"
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-accentSoft text-accent">
          <Sparkles size={15} />
        </span>
        <span className="hidden sm:inline">一句话安排</span>
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="AI 执行助手"
          className="animate-sheet fixed bottom-20 right-4 z-[70] flex h-[520px] max-h-[calc(100vh-7rem)] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-card border border-line bg-surface shadow-lg sm:bottom-24 sm:right-6"
        >
          <header className="flex items-start justify-between gap-2 border-b border-line px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-subhead font-semibold text-ink">AI 执行助手</h2>
                <Chip tone="muted">{IS_DEMO ? '演示' : def.name}</Chip>
              </div>
              <p className="mt-1 text-tiny leading-relaxed text-faint">
                一句话说明要办的事，AI 直接写入待办、任务、公告与流程。
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label="清空对话"
                onClick={() => setMessages([])}
                className="icon-btn h-8 w-8 border-transparent text-faint hover:text-ink"
              >
                <Trash2 size={14} />
              </button>
              <button
                type="button"
                aria-label="收起"
                onClick={() => setOpen(false)}
                className="icon-btn h-8 w-8 border-transparent text-faint hover:text-ink"
              >
                <X size={15} />
              </button>
            </div>
          </header>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
            {messages.length === 0 && (
              <div className="space-y-2">
                <p className="text-footnote leading-relaxed text-muted">
                  例如：「把这周的班级事务拆成待办」「起草一条期末复习公告」。AI 会读取班级现状后直接落库。
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_COMMANDS.map((command) => (
                    <button
                      key={command}
                      type="button"
                      onClick={() => send(command)}
                      className="rounded-pill border border-line px-2.5 py-1 text-tiny text-muted transition-colors hover:border-accent hover:text-accent"
                    >
                      {command}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) =>
              message.role === 'user' ? (
                <div key={message.id} className="flex justify-end">
                  <p className="max-w-[85%] rounded-panel bg-accentSoft px-3 py-2 text-footnote leading-relaxed text-ink">
                    {message.text}
                  </p>
                </div>
              ) : (
                <div key={message.id} className="space-y-2">
                  <p className="whitespace-pre-wrap break-words rounded-panel border border-line bg-surface2 px-3 py-2 text-footnote leading-relaxed text-ink">
                    {message.text}
                  </p>
                  {message.outcomes && (
                    <div className="flex flex-wrap gap-1.5">
                      {message.outcomes.map((outcome) => (
                        <button
                          key={`${message.id}-${outcome.label}-${outcome.path}`}
                          type="button"
                          onClick={() => {
                            navigate(outcome.path);
                            setOpen(false);
                          }}
                          className="chip chip-ok gap-1 transition-opacity hover:opacity-80"
                        >
                          {outcome.label} {outcome.count} 条 <ArrowUpRight size={11} />
                        </button>
                      ))}
                    </div>
                  )}
                  {message.blocked?.map((reason) => (
                    <p key={reason} className="rounded-field bg-[rgba(255,149,0,0.12)] px-2.5 py-1.5 text-tiny text-warn">
                      {reason}
                    </p>
                  ))}
                </div>
              ),
            )}

            {busy && (
              <div className="flex items-center gap-2 text-tiny text-faint">
                <Loader2 size={13} className="animate-spin" /> 正在理解并执行…
              </div>
            )}
          </div>

          <div className="border-t border-line px-3 py-2.5">
            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
                placeholder="例如：明天下班前提醒各寝室交整改照片"
                className="max-h-24 min-h-[38px] flex-1 resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-footnote leading-relaxed text-ink outline-none focus:border-accent focus:bg-surface"
              />
              <Button size="sm" onClick={() => void send()} disabled={busy || !input.trim()}>
                <Send size={14} />
              </Button>
            </div>
            <p className="mt-1.5 text-tiny text-faint">Enter 发送 · Shift+Enter 换行 · 执行结果可在对应模块查看</p>
          </div>
        </section>
      )}
    </>
  );
}
