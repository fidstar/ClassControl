import { ArrowRight, CalendarClock, CheckCircle2, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Card, Chip, PageHeader, Skeleton, StatBlock } from '@/components/ui/primitives';
import { useVisibleNav } from '@/hooks/useVisibleNav';
import { api } from '@/api/client';
import { roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import { nameOfRole } from '@/mocks/seed';
import type { OverviewStats } from '@/types';

const TIMELINE = [
  { time: '今天 18:00', title: '评奖助学金 · 材料收集截止', who: '学习委员', tone: 'warn' as const },
  { time: '明天 09:30', title: '团日活动 · 场地确认', who: '组织委员', tone: 'accent' as const },
  { time: '周四 20:00', title: '班级周报生成', who: '班长', tone: 'accent' as const },
  { time: '本周日', title: '宿舍卫生检查', who: '生活委员', tone: 'muted' as const },
];

const PARTS = [
  { id: 1, label: '地基与骨架', done: true },
  { id: 2, label: '名册与岗位', done: false },
  { id: 3, label: '事务闭环', done: false },
  { id: 4, label: '数据与洞察', done: false },
  { id: 5, label: '增强与交付', done: false },
];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return '凌晨好';
  if (hour < 12) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

function Meter({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-footnote text-muted">{label}</span>
        <span className="text-subhead font-semibold tabular-nums text-ink">
          {value}
          <span className="ml-0.5 text-tiny font-normal text-faint">{unit}</span>
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[rgba(120,120,128,0.16)]">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-700 ease-apple"
          style={{ width: `${Math.min(100, value)}%` }}
        />
      </div>
    </div>
  );
}

export function Dashboard() {
  const currentRole = useAppStore((s) => s.currentRole);
  const className = useAppStore((s) => s.className);
  const groups = useVisibleNav();
  const [stats, setStats] = useState<OverviewStats | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .overview()
      .then((data) => {
        if (alive) setStats(data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const shortcuts = groups
    .flatMap((group) => group.items.map((item) => ({ ...item, group: group.label })))
    .filter((item) => item.module !== 'dashboard')
    .slice(0, 6);

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}
        title={`${greeting()}，${roleName(currentRole)} ${nameOfRole(currentRole)}`}
        desc={`${className} · 当前以「${roleName(currentRole)}」身份查看，所有卡片与入口均按该岗位权限装配。`}
        actions={
          <Chip tone="ok">
            <CheckCircle2 size={12} /> 第一部分已就绪
          </Chip>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats ? (
          <>
            <StatBlock label="待我处理" value={stats.pending} unit="项" hint="含审批与待验收" />
            <StatBlock label="已逾期" value={stats.overdue} unit="项" tone="danger" hint="逾期 2 天自动升级" />
            <StatBlock label="班级待办" value={stats.totalTodos} unit="项" hint="全班进行中" />
            <StatBlock label="班级人数" value={stats.studentCount} unit="人" hint="化名种子数据" />
          </>
        ) : (
          Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[92px]" />)
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-headline text-ink">我的工作区</h2>
              <p className="mt-0.5 text-footnote text-muted">按「{roleName(currentRole)}」权限装配的可用入口</p>
            </div>
            <Link to="/settings" className="text-footnote text-accent hover:underline">
              权限说明
            </Link>
          </div>

          {shortcuts.length === 0 ? (
            <p className="py-8 text-center text-subhead text-muted">当前身份暂无可用模块</p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {shortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className="group flex items-center gap-3 rounded-panel border border-line bg-surface2 px-3.5 py-3 transition-all duration-300 ease-apple hover:-translate-y-0.5 hover:border-lineStrong hover:bg-surface hover:shadow-sm"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-accentSoft text-accent">
                      <Icon size={17} strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-subhead font-medium text-ink">{item.label}</span>
                      <span className="block truncate text-tiny text-faint">{item.group}</span>
                    </span>
                    <ArrowRight
                      size={14}
                      className="shrink-0 text-faint transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-accent"
                    />
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-headline text-ink">班级健康度</h2>
          <p className="mt-0.5 text-footnote text-muted">聚合指标，不含个人明细</p>
          <div className="mt-5 grid gap-5">
            {stats ? (
              <>
                <Meter label="本周出勤率" value={stats.attendanceRate} unit="%" />
                <Meter label="任务按时完成率" value={stats.taskDoneRate} unit="%" />
                <Meter label="工单平均响应" value={stats.ticketResponseHours} unit="小时" />
              </>
            ) : (
              <>
                <Skeleton className="h-9" />
                <Skeleton className="h-9" />
                <Skeleton className="h-9" />
              </>
            )}
          </div>
          <div className="mt-5 flex items-start gap-2 rounded-panel bg-surface2 p-3">
            <Sparkles size={14} className="mt-0.5 shrink-0 text-accent" />
            <p className="text-tiny leading-relaxed text-muted">
              AI 洞察将在第四部分接入：结合出勤、任务与活动数据生成自然语言结论。
            </p>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <div className="mb-4 flex items-center gap-2">
            <CalendarClock size={17} className="text-accent" />
            <h2 className="text-headline text-ink">本周时间线</h2>
          </div>
          <ol className="relative ml-1 border-l border-line pl-5">
            {TIMELINE.map((entry) => (
              <li key={entry.title} className="relative pb-5 last:pb-0">
                <span className="absolute -left-[25px] top-[6px] h-2 w-2 rounded-full bg-accent ring-4 ring-[var(--surface)]" />
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-subhead text-ink">{entry.title}</p>
                  <Chip tone={entry.tone}>{entry.who}</Chip>
                </div>
                <p className="mt-0.5 text-tiny text-faint">{entry.time}</p>
              </li>
            ))}
          </ol>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-headline text-ink">构建进度</h2>
            <span className="text-tiny text-faint">5 个部分</span>
          </div>
          <div className="grid gap-2">
            {PARTS.map((part) => (
              <div
                key={part.id}
                className="flex items-center gap-2.5 rounded-[10px] px-2 py-1.5"
                style={{ opacity: part.done ? 1 : 0.62 }}
              >
                <span
                  className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-semibold ${
                    part.done ? 'bg-ok text-white' : 'bg-[rgba(120,120,128,0.16)] text-muted'
                  }`}
                >
                  {part.done ? <CheckCircle2 size={13} /> : part.id}
                </span>
                <span className="flex-1 text-footnote text-ink">{part.label}</span>
                {part.done && <span className="text-tiny text-ok">完成</span>}
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
            <Avatar name="演示账号" size="sm" />
            <p className="text-tiny leading-relaxed text-muted">
              当前为骨架版本：导航、权限、侧边栏装配与设计系统已可用，业务模块将按部分逐步填充。
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
