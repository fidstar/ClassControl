import { Activity, BarChart3, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Card, Chip, EmptyState, PageHeader, Skeleton, StatBlock } from '@/components/ui/primitives';
import { api } from '@/api/client';
import { roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useClassMetrics } from '@/store/aggregate';
import type { OverviewStats } from '@/types';
import { RateBars, StatusBars, WeeklyLine } from './insights/charts';

/** 卫生达标线（与宿舍模块的分数口径一致） */
const HYGIENE_LINE = 90;

function weekNum(label: string): number {
  const match = label.match(/\d+/);
  return match ? Number(match[0]) : 0;
}

export function InsightsPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const metrics = useClassMetrics();
  const rollcalls = useDataStore((s) => s.rollcalls);
  const todos = useDataStore((s) => s.todos);
  const inspections = useDataStore((s) => s.inspections);
  const tickets = useDataStore((s) => s.tickets);

  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [overviewFailed, setOverviewFailed] = useState(false);
  const [studentCount, setStudentCount] = useState(30);

  useEffect(() => {
    let alive = true;
    api
      .overview()
      .then((data) => {
        if (alive) setOverview(data);
      })
      .catch(() => {
        if (alive) setOverviewFailed(true);
      });
    api
      .listStudents()
      .then((list) => {
        if (alive && list.length) setStudentCount(list.length);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const attendanceItems = useMemo(
    () =>
      rollcalls.map((task) => ({
        label: task.name,
        rate: ((studentCount - task.dimmed.length) / studentCount) * 100,
        hint: `${studentCount - task.dimmed.length}/${studentCount} 人已点`,
      })),
    [rollcalls, studentCount],
  );

  const attendanceRate = attendanceItems.length
    ? attendanceItems.reduce((sum, item) => sum + item.rate, 0) / attendanceItems.length
    : overview?.attendanceRate ?? 0;

  const doneCount = todos.filter((todo) => todo.done).length;
  const taskDoneRate = todos.length ? (doneCount / todos.length) * 100 : overview?.taskDoneRate ?? 0;

  const weeklyPoints = useMemo(() => {
    const weeks = Array.from(new Set(inspections.map((item) => item.week))).sort(
      (a, b) => weekNum(a) - weekNum(b),
    );
    return weeks.map((week) => {
      const values = inspections.filter((item) => item.week === week).map((item) => item.score);
      return {
        label: week.replace('第 ', '').replace(' 周', '周'),
        value: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0,
      };
    });
  }, [inspections]);

  const hygieneRate = useMemo(() => {
    if (!inspections.length) return 0;
    const qualified = inspections.filter((item) => item.score >= HYGIENE_LINE).length;
    return (qualified / inspections.length) * 100;
  }, [inspections]);

  const statusItems = useMemo(() => {
    const count = (status: string) => tickets.filter((item) => item.status === status).length;
    return [
      { label: '待处理', count: count('open'), color: 'var(--warn)' },
      { label: '处理中', count: count('doing'), color: 'var(--accent)' },
      { label: '已回复', count: count('replied'), color: 'var(--ok)' },
      { label: '已关闭', count: count('closed'), color: 'var(--faint)' },
    ];
  }, [tickets]);

  const insights = useMemo(() => {
    const list: string[] = [];

    if (attendanceItems.length) {
      const worst = attendanceItems.reduce((acc, item) => (item.rate < acc.rate ? item : acc));
      list.push(
        worst.rate >= 98
          ? `点名整体稳定：「${worst.label}」出勤率最低，仍有 ${worst.rate.toFixed(1)}%。`
          : `「${worst.label}」出勤率 ${worst.rate.toFixed(1)}%，为当前最低，建议核对未点名单并跟进。`,
      );
    } else {
      list.push('还没有点名任务：先建一个「早读」任务点名一次，出勤率才会进入看板。');
    }

    const pending = todos.length - doneCount;
    list.push(
      todos.length
        ? `任务完成率 ${taskDoneRate.toFixed(0)}%，还有 ${pending} 项未完成${pending > 0 ? '，可由创建者按提醒时刻催办' : ''}。`
        : '待办清单还是空的：把本周要收的事项先记三条，完成率从下周开始有意义。',
    );

    if (weeklyPoints.length >= 2) {
      const latest = weeklyPoints[weeklyPoints.length - 1];
      const previous = weeklyPoints[weeklyPoints.length - 2];
      const diff = latest.value - previous.value;
      list.push(
        `卫生最近一周均分 ${latest.value.toFixed(1)}，较上周${diff >= 0 ? '上升' : '下降'} ${Math.abs(diff).toFixed(1)} 分，达标率 ${hygieneRate.toFixed(0)}%。`,
      );
    } else if (weeklyPoints.length === 1) {
      list.push(`本月已有 1 周卫生数据，均分 ${weeklyPoints[0].value.toFixed(1)}，再上传一周即可观察趋势。`);
    } else {
      list.push('还没有卫生检查数据：生活委员上传第一周 Excel 后，这里会自动生成趋势与达标率。');
    }

    return list;
  }, [attendanceItems, todos.length, doneCount, taskDoneRate, weeklyPoints, hygieneRate]);

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 数据"
        title="数据看板"
        desc="四指标 + 3 张图 + 3 条洞察：点名出勤、任务完成、评价响应、卫生达标，只看聚合，不含个人明细。"
        actions={<Chip tone="muted">班委全员可见</Chip>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatBlock
          label="点名出勤率"
          value={attendanceRate.toFixed(1)}
          unit="%"
          tone={attendanceRate >= 95 ? 'ok' : attendanceRate >= 85 ? 'default' : 'danger'}
          hint={`${attendanceItems.length} 个点名任务`}
        />
        <StatBlock
          label="任务按时完成率"
          value={taskDoneRate.toFixed(0)}
          unit="%"
          tone={taskDoneRate >= 80 ? 'ok' : 'default'}
          hint={`${doneCount}/${todos.length || 0} 项已完成`}
        />
        {overview ? (
          <StatBlock
            label="评价平均响应"
            value={overview.ticketResponseHours}
            unit="小时"
            tone={overview.ticketResponseHours <= 8 ? 'ok' : 'danger'}
            hint="匿名评价首次回复耗时"
          />
        ) : overviewFailed ? (
          <StatBlock label="评价平均响应" value="—" unit="小时" hint="接口暂不可用，其余指标不受影响" />
        ) : (
          <Skeleton className="h-[92px]" />
        )}
        <StatBlock
          label="卫生达标率"
          value={hygieneRate.toFixed(0)}
          unit="%"
          tone={hygieneRate >= 90 ? 'ok' : 'default'}
          hint={`达标线 ${HYGIENE_LINE} 分`}
        />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <StatBlock
          label="公告回执完成率"
          value={metrics.receiptRate.toFixed(0)}
          unit="%"
          tone={metrics.receiptRate >= 90 ? 'ok' : 'default'}
          hint={
            metrics.receiptTotal === 0
              ? '暂无需要回执的公告'
              : `${metrics.receiptTotal - metrics.receiptPending}/${metrics.receiptTotal} 条已收齐`
          }
        />
        <StatBlock
          label="逾期任务"
          value={metrics.taskOverdue}
          unit="项"
          tone={metrics.taskOverdue === 0 ? 'ok' : 'danger'}
          hint={`进行中 ${metrics.taskDoing} · 待验收 ${metrics.taskReview}`}
        />
        <StatBlock
          label="最近考试均分"
          value={metrics.gradeAvg === null ? '—' : metrics.gradeAvg.toFixed(1)}
          unit={metrics.gradeAvg === null ? '' : '分'}
          hint={metrics.gradeAvg === null ? '学委导入成绩后显示' : '全科平均，仅聚合值'}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-headline text-ink">点名出勤率</h2>
          <p className="mt-0.5 text-footnote text-muted">按点名任务统计，已点人数 / 全班人数</p>
          <div className="mt-4">
            {attendanceItems.length ? (
              <RateBars items={attendanceItems} />
            ) : (
              <EmptyState
                icon={<Activity size={18} />}
                title="还没有点名任务"
                desc="点名模块建任务并点一次，这里就有数据。"
              />
            )}
          </div>
        </Card>

        <Card>
          <h2 className="text-headline text-ink">卫生检查周趋势</h2>
          <p className="mt-0.5 text-footnote text-muted">每周全班均分（60–100）</p>
          <div className="mt-3">
            {weeklyPoints.length ? (
              <WeeklyLine points={weeklyPoints} />
            ) : (
              <EmptyState
                icon={<BarChart3 size={18} />}
                title="还没有卫生数据"
                desc="生活委员上传一周 Excel 后自动生成。"
              />
            )}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Card>
          <h2 className="text-headline text-ink">匿名评价状态分布</h2>
          <p className="mt-0.5 text-footnote text-muted">全员可提交；仅班长处理与回复</p>
          <div className="mt-4">
            {tickets.length ? (
              <StatusBars items={statusItems} />
            ) : (
              <EmptyState
                icon={<BarChart3 size={18} />}
                title="还没有评价"
                desc="同学提交第一条评价后，这里会显示处理进度。"
              />
            )}
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-accent" />
            <h2 className="text-headline text-ink">AI 洞察</h2>
          </div>
          <p className="mt-0.5 text-footnote text-muted">
            当前为本地规则生成（未配置 AI 模型时自动降级），结论只用于班级事务安排。
          </p>
          <ul className="mt-3 grid gap-2.5">
            {insights.map((item) => (
              <li key={item} className="flex gap-2 text-footnote leading-relaxed text-ink">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-accent" />
                {item}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <p className="mt-4 text-tiny leading-relaxed text-faint">
        「{roleName(currentRole)}」看到的是全班聚合数据：图表最多 3 张，不含个人明细，也不做个人排名。
      </p>
    </div>
  );
}
