import { ArrowRight, CalendarClock, CheckCircle2, Sparkles, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card, Chip, PageHeader, StatBlock } from '@/components/ui/primitives';
import { useVisibleNav } from '@/hooks/useVisibleNav';
import { canEdit, canView } from '@/core/permissions';
import { roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import { useClassMetrics } from '@/store/aggregate';
import { rosterName } from '@/core/roster';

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
  const metrics = useClassMetrics();

  const shortcuts = groups
    .flatMap((group) => group.items.map((item) => ({ ...item, group: group.label })))
    .filter((item) => item.module !== 'dashboard')
    .slice(0, 6);
  const canManageSettings = canView('settings', currentRole);
  const canImportRoster = canEdit('students', currentRole);

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}
        title={`${greeting()}，${roleName(currentRole)} ${rosterName(currentRole)}`}
        desc={`${className || '班级'} · 当前身份：${roleName(currentRole)}`}
        actions={
          <Chip tone="ok">
            <CheckCircle2 size={12} /> 本机数据实时更新
          </Chip>
        }
      />

      {metrics.studentCount === 0 && (
        <Card className="mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-accentSoft text-accent">
              <Users size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-subhead font-medium text-ink">先导入班级名册</p>
              <p className="text-footnote text-muted">导入后，岗位、点名、成绩与档案会自动按名册匹配。</p>
            </div>
            <Link to="/students">
              <Button size="sm">{canImportRoster ? '导入名册' : '查看名册'}</Button>
            </Link>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatBlock label="待我处理" value={metrics.myTodoCount} unit="项" hint="指派或共享给我" />
        <StatBlock label="已逾期" value={metrics.taskOverdue} unit="项" tone="danger" hint="逾期 2 天自动升级" />
        <StatBlock label="班级待办" value={metrics.openTodoCount} unit="项" hint="全班未完成" />
        <StatBlock label="班级人数" value={metrics.studentCount} unit="人" hint="来自班级名册" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-headline text-ink">我的工作区</h2>
              <p className="mt-0.5 text-footnote text-muted">按「{roleName(currentRole)}」权限装配</p>
            </div>
            {canManageSettings && (
              <Link to="/settings" className="text-footnote text-accent hover:underline">
                权限说明
              </Link>
            )}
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
            <Meter label="点名出勤率" value={metrics.attendanceRate} unit="%" />
            <Meter label="任务完成率" value={metrics.taskDoneRate} unit="%" />
            <Meter label="评价平均响应" value={metrics.ticketResponseHours} unit="小时" />
          </div>
          <div className="mt-5 flex items-start gap-2 rounded-panel bg-surface2 p-3">
            <Sparkles size={14} className="mt-0.5 shrink-0 text-accent" />
            <p className="text-tiny leading-relaxed text-muted">
              洞察先由本地规则生成：出勤、任务、卫生与回执四类结论已可在
              <Link to="/insights" className="mx-1 text-accent hover:underline">
                数据看板
              </Link>
              查看，配置 AI 模型后自动升级为模型结论。
            </p>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock size={17} className="text-accent" />
              <h2 className="text-headline text-ink">任务时间线</h2>
            </div>
            <Link to="/tasks" className="text-footnote text-accent hover:underline">
              全部任务
            </Link>
          </div>
          {metrics.upcoming.length === 0 ? (
            <p className="py-6 text-center text-footnote text-muted">
              当前没有进行中的任务，去任务中心指派一条即可出现在这里。
            </p>
          ) : (
            <ol className="relative ml-1 border-l border-line pl-5">
              {metrics.upcoming.map((entry) => (
                <li key={entry.title} className="relative pb-5 last:pb-0">
                  <span className="absolute -left-[25px] top-[6px] h-2 w-2 rounded-full bg-accent ring-4 ring-[var(--surface)]" />
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-subhead text-ink">{entry.title}</p>
                    <Chip tone={entry.when.startsWith('已逾期') ? 'danger' : 'muted'}>{roleName(entry.role)}</Chip>
                  </div>
                  <p className="mt-0.5 text-tiny text-faint">{entry.when}</p>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-headline text-ink">班级事务</h2>
            <span className="text-tiny text-faint">实时</span>
          </div>
          <div className="grid gap-2">
            {[
              { label: '待回执公告', value: metrics.receiptPending, unit: '条' },
              { label: '进行中任务', value: metrics.taskDoing, unit: '项' },
              { label: '逾期任务', value: metrics.taskOverdue, unit: '项' },
              { label: '我的待办', value: metrics.myTodoCount, unit: '项' },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-2.5 rounded-[10px] px-2 py-1.5">
                <span className="flex-1 text-footnote text-ink">{row.label}</span>
                <span className="text-subhead font-semibold tabular-nums text-ink">{row.value}</span>
                <span className="w-4 text-tiny text-faint">{row.unit}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 border-t border-line pt-3">
            {metrics.myTodoTitles.length > 0 ? (
              <ul className="grid gap-1.5">
                {metrics.myTodoTitles.map((title) => (
                  <li key={title} className="flex items-start gap-2 text-tiny leading-relaxed text-muted">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    <span className="line-clamp-1">{title}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-tiny leading-relaxed text-muted">当前身份没有待处理事项，可以去名册或公告看看。</p>
            )}
            <Link
              to="/todos"
              className="mt-2 inline-flex items-center gap-1 text-tiny font-medium text-accent"
            >
              打开待办清单 <ArrowRight size={12} />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
