import { Inbox, MessageSquareWarning, Send, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, Chip, PageHeader } from '@/components/ui/primitives';
import { serverApi, ServerError } from '@/api/server';
import { IS_DEMO } from '@/demo/config';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useSessionStore } from '@/store/sessionStore';
import { pullNow } from '@/store/sync';
import { useToastStore } from '@/store/toastStore';
import { ROLES, roleName } from '@/core/roles';
import { AiAssistButton } from '@/pages/ai/AiDrawer';

const CATEGORIES = ['工作方式', '沟通时效', '公平性', '其他'];

/** 本地限流：同一浏览器 24 小时内最多 5 条，键名与其他数据一样带 classcontrol. 前缀 */
const RATE_KEY = 'classcontrol.ticket.rate';
const RATE_LIMIT = 5;

function recentSubmissions(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RATE_KEY) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    const now = Date.now();
    return raw.filter((item): item is number => typeof item === 'number' && now - item < 86_400_000);
  } catch {
    return [];
  }
}

const STATUS_LABEL: Record<string, string> = {
  open: '待处理',
  doing: '处理中',
  replied: '已回复',
  closed: '已关闭',
};

export function TicketsPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const tickets = useDataStore((s) => s.tickets);
  const addTicket = useDataStore((s) => s.addTicket);
  const replyTicket = useDataStore((s) => s.replyTicket);
  const closeTicket = useDataStore((s) => s.closeTicket);
  const toast = useToastStore((s) => s.push);

  const isMonitor = currentRole === 'monitor';
  const enabledRoles = useAppStore((s) => s.enabledRoles);
  const targetOptions = ['整体', ...ROLES.filter((role) => enabledRoles.includes(role.id)).map((role) => role.name)];
  const [target, setTarget] = useState('整体');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [content, setContent] = useState('');
  const [reply, setReply] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const classId = useSessionStore((s) => s.classId);

  const submit = async () => {
    const recent = recentSubmissions();
    if (recent.length >= RATE_LIMIT) {
      toast('今日提交已达上限', { tone: 'warn', desc: '同一设备 24 小时最多提交 5 条，请明天再来' });
      return;
    }
    if (content.trim().length < 10) {
      toast('内容至少 10 个字', { tone: 'warn', desc: '写清楚具体场景更容易被采纳' });
      return;
    }
    const payload = { target, category, content: content.trim() };
    setBusy(true);
    try {
      if (IS_DEMO) {
        addTicket({ ...payload, escalated: target === '班长' });
      } else {
        // 走匿名通道：请求里不带任何身份信息，服务端也不记录来源
        if (!classId) {
          toast('登录状态异常', { tone: 'danger', desc: '请重新登录后再提交' });
          return;
        }
        await serverApi.submitTicket(classId, payload);
        // 立刻拉一次，让这条匿名评价出现在班长视角
        await pullNow(true);
      }
      localStorage.setItem(RATE_KEY, JSON.stringify([...recent, Date.now()]));
      setContent('');
      toast('评价已提交', { tone: 'ok', desc: '服务端不记录提交人、IP 与设备信息' });
    } catch (error) {
      toast('提交失败', {
        tone: 'danger',
        desc: error instanceof ServerError ? error.message : '请检查网络后重试',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 评价"
        title="匿名评价"
        desc="所有岗位与同学都可提交，仅班长可见并处理。"
        actions={
          <>
            <AiAssistButton module="tickets" />
            <Chip tone={isMonitor ? 'accent' : 'muted'}>
              {isMonitor ? '班长 · 可处理' : `${roleName(currentRole)} · 仅可提交`}
            </Chip>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
        <Card>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-accentSoft text-accent">
              <MessageSquareWarning size={17} />
            </span>
            <div>
              <h2 className="text-headline text-ink">提交评价</h2>
              <p className="text-footnote text-muted">走独立匿名通道，数据与日志都不含提交人</p>
            </div>
          </div>

          <div className="mt-4 grid gap-3">
            <div>
              <span className="mb-1.5 block text-footnote text-muted">评价对象</span>
              <div className="flex flex-wrap gap-1.5">
                {targetOptions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setTarget(item)}
                    className={`rounded-pill border px-2.5 py-1 text-tiny transition-colors ${
                      target === item
                        ? 'border-transparent bg-accent text-white'
                        : 'border-line text-muted hover:text-ink'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-footnote text-muted">分类</span>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    className={`rounded-pill border px-2.5 py-1 text-tiny transition-colors ${
                      category === item
                        ? 'border-transparent bg-accentSoft text-accent'
                        : 'border-line text-muted hover:text-ink'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="mb-1 block text-footnote text-muted">内容</span>
              <textarea
                rows={5}
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="具体描述发生了什么、你希望怎么改进（至少 10 字）"
                className="w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-subhead leading-relaxed text-ink outline-none focus:border-accent focus:bg-surface"
              />
              <span className="mt-1 block text-tiny text-faint">{content.trim().length} / 最少 10 字</span>
            </label>

            <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => void submit()} disabled={busy}>
                <Send size={14} /> {busy ? '提交中…' : '匿名提交'}
              </Button>
              <span className="flex items-center gap-1 text-tiny text-faint">
                <ShieldCheck size={12} /> 不记录提交人
              </span>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-headline text-ink">{isMonitor ? '收到的评价' : '处理说明'}</h2>
            {isMonitor && <span className="text-tiny text-faint">{tickets.length} 条</span>}
          </div>

          {isMonitor ? (
            <div className="mt-3 grid gap-2.5">
              {tickets.map((ticket) => (
                <div key={ticket.id} className="rounded-panel border border-line bg-surface p-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Chip tone={ticket.status === 'closed' ? 'muted' : ticket.status === 'replied' ? 'ok' : 'warn'}>
                      {STATUS_LABEL[ticket.status]}
                    </Chip>
                    <Chip tone="muted">{ticket.target}</Chip>
                    <Chip tone="muted">{ticket.category}</Chip>
                    {ticket.escalated && <Chip tone="danger">涉及班长 · 升级</Chip>}
                    <span className="ml-auto text-tiny text-faint">
                      {new Date(ticket.createdAt).toLocaleString('zh-CN', { hour12: false })}
                    </span>
                  </div>
                  <p className="mt-2 text-subhead leading-relaxed text-ink">{ticket.content}</p>

                  {ticket.reply ? (
                    <div className="mt-2.5 rounded-panel bg-accentSoft px-3 py-2">
                      <p className="text-tiny text-accent">班长回复</p>
                      <p className="mt-0.5 text-footnote leading-relaxed text-ink">{ticket.reply}</p>
                    </div>
                  ) : (
                    <div className="mt-2.5 flex gap-2">
                      <input
                        value={reply[ticket.id] ?? ''}
                        onChange={(event) => setReply({ ...reply, [ticket.id]: event.target.value })}
                        placeholder="写下处理说明…"
                        className="h-9 flex-1 rounded-field border border-line bg-surface2 px-2.5 text-footnote outline-none focus:border-accent focus:bg-surface"
                      />
                      <Button
                        size="sm"
                        onClick={() => {
                          const text = (reply[ticket.id] ?? '').trim();
                          if (!text) {
                            toast('请先填写回复', { tone: 'warn' });
                            return;
                          }
                          replyTicket(ticket.id, text);
                          toast('已回复', { tone: 'ok' });
                        }}
                      >
                        回复
                      </Button>
                    </div>
                  )}

                  {ticket.status !== 'closed' && (
                    <button
                      type="button"
                      onClick={() => closeTicket(ticket.id)}
                      className="mt-2 text-tiny text-muted underline-offset-2 hover:text-ink hover:underline"
                    >
                      标记为已关闭
                    </button>
                  )}
                </div>
              ))}
              {tickets.length === 0 && (
                <div className="grid place-items-center gap-2 py-12 text-center">
                  <Inbox size={20} className="text-faint" />
                  <p className="text-subhead text-muted">还没有收到评价</p>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-3 rounded-panel bg-surface2 p-4">
              <p className="text-subhead leading-relaxed text-muted">
                评价提交后只有班长可见。系统不记录提交人身份，也不会在页面展示「谁提交了什么」。
              </p>
              <ul className="mt-3 grid gap-2 text-footnote leading-relaxed text-muted">
                <li>· 涉及班长本人的评价会自动进入升级通道</li>
                <li>· 同一设备 24 小时最多提交 5 条</li>
                <li>· 班长回复后，可在公示区查看处理结果（不含身份）</li>
              </ul>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
