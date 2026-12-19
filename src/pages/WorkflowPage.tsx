import {
  ArrowRight,
  Check,
  ChevronRight,
  ClipboardList,
  Clock,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Chip, EmptyState, PageHeader, Segmented } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import type { WorkflowNodeRun } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { roleName } from '@/core/roles';
import { rosterName } from '@/core/roster';
import type { RoleId } from '@/types';
import { defaultDueDates, WORKFLOW_PRESETS } from './workflow/presets';
import { daysUntil, isOverdue, WORKFLOW_STATUS_LABEL, WORKFLOW_STATUS_TONE } from './workflow/meta';

type CreateMode = 'preset' | 'custom';

interface DraftNode {
  key: string;
  title: string;
  ownerRole: RoleId;
  dueAt: string;
}

const newDraft = (ownerRole: RoleId, dueAt: string): DraftNode => ({
  key: `draft-${Math.random().toString(36).slice(2, 8)}`,
  title: '',
  ownerRole,
  dueAt,
});

/** 流程已运行天数（节点没有独立时间戳，统一按创建时间估算） */
function elapsedDays(iso: string): number {
  const start = new Date(iso).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.floor((Date.now() - start) / 86400000));
}

export function WorkflowPage() {
  const navigate = useNavigate();
  const currentRole = useAppStore((s) => s.currentRole);
  const autoApprove = useAppStore((s) => s.workflowAutoApprove);
  const enabledRoles = useAppStore((s) => s.enabledRoles);
  const pushAudit = useAppStore((s) => s.pushAudit);
  const workflows = useDataStore((s) => s.workflows);
  const addWorkflow = useDataStore((s) => s.addWorkflow);
  const reviewWorkflow = useDataStore((s) => s.reviewWorkflow);
  const completeNode = useDataStore((s) => s.completeNode);
  const toast = useToastStore((s) => s.push);

  const canBuild = currentRole === 'monitor' || currentRole === 'secretary';
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<CreateMode>('preset');
  const [presetId, setPresetId] = useState(WORKFLOW_PRESETS[0].id);
  const [title, setTitle] = useState('');
  const [drafts, setDrafts] = useState<DraftNode[]>(() => {
    const dates = defaultDueDates(3);
    return [newDraft('monitor', dates[0]), newDraft('secretary', dates[1]), newDraft('monitor', dates[2])];
  });
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const roleOptions = useMemo<RoleId[]>(() => {
    const list: RoleId[] = ['monitor', ...enabledRoles.filter((role) => role !== 'monitor')];
    return Array.from(new Set(list));
  }, [enabledRoles]);

  const pending = useMemo(() => workflows.filter((run) => run.status === 'pending_review'), [workflows]);

  const preset = WORKFLOW_PRESETS.find((item) => item.id === presetId) ?? WORKFLOW_PRESETS[0];
  const validDrafts = drafts
    .map((draft) => ({ ...draft, title: draft.title.trim() }))
    .filter((draft) => draft.title);

  const resetCreate = () => {
    setOpen(false);
    setTitle('');
    const dates = defaultDueDates(3);
    setDrafts([newDraft('monitor', dates[0]), newDraft('secretary', dates[1]), newDraft('monitor', dates[2])]);
  };

  const create = () => {
    const nodes: WorkflowNodeRun[] =
      mode === 'preset'
        ? (() => {
            const dates = defaultDueDates(preset.nodes.length);
            return preset.nodes.map((node, index) => ({
              id: `n${index + 1}`,
              title: node.title,
              ownerRole: node.ownerRole,
              status: index === 0 ? ('doing' as const) : ('pending' as const),
              days: 0,
              dueAt: dates[index],
            }));
          })()
        : validDrafts.map((node, index) => ({
            id: `n${index + 1}`,
            title: node.title.slice(0, 40),
            ownerRole: node.ownerRole,
            status: index === 0 ? ('doing' as const) : ('pending' as const),
            days: 0,
            dueAt: node.dueAt || undefined,
          }));
    if (nodes.length < 2) return;

    const name =
      title.trim() ||
      `${mode === 'preset' ? preset.name : '自定义流程'} · ${new Date().toLocaleDateString('zh-CN')}`;
    const status: 'running' | 'pending_review' =
      currentRole === 'monitor' || (currentRole === 'secretary' && autoApprove) ? 'running' : 'pending_review';

    addWorkflow({
      title: name,
      template: mode === 'preset' ? preset.name : '自定义',
      createdBy: currentRole,
      createdByName: rosterName(currentRole),
      status,
      nodes,
    });
    pushAudit({
      actor: rosterName(currentRole),
      action: status === 'running' ? '创建并启动工作流' : '创建工作流并提交审核',
      target: name,
      scope: '全班',
      result: 'ok',
    });
    resetCreate();
    toast(status === 'running' ? '流程已启动' : '已提交班长审核', {
      tone: status === 'running' ? 'ok' : 'warn',
      desc: status === 'pending_review' ? '团支书发起的流程需班长审核通过后才会运行' : undefined,
    });
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="事务 · 工作流"
        title="串联工作流"
        desc="自定义节点串联成流程，也可直接套用预设；点开任一流程可调整节点、负责人与截止时间。"
        actions={
          canBuild ? (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus size={15} /> 新建流程
            </Button>
          ) : (
            <Chip tone="muted">仅班长 / 团支书可搭建</Chip>
          )
        }
      />

      {currentRole === 'monitor' && pending.length > 0 && (
        <Card className="mb-4 border-[rgba(255,149,0,0.35)]">
          <div className="flex items-center gap-2">
            <ShieldAlert size={16} className="text-warn" />
            <h2 className="text-headline text-ink">待我审核（{pending.length}）</h2>
          </div>
          <div className="mt-3 grid gap-2">
            {pending.map((run) => (
              <div key={run.id} className="rounded-panel bg-surface2 px-3.5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-subhead font-medium text-ink">{run.title}</p>
                  <Chip tone="warn">团支书发起</Chip>
                  <Chip tone="muted">{run.createdByName}</Chip>
                </div>
                <p className="mt-1 text-footnote text-muted">{run.nodes.length} 个节点 · 通过后自动进入运行</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      reviewWorkflow(run.id, true);
                      pushAudit({
                        actor: '班长',
                        action: '审核通过工作流',
                        target: run.title,
                        scope: '工作流',
                        result: 'ok',
                      });
                      toast('已通过，流程进入运行', { tone: 'ok' });
                    }}
                  >
                    <Check size={14} /> 通过并启动
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setRejecting(run.id)}>
                    <X size={14} /> 驳回
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {workflows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardList size={20} />}
            title="还没有流程"
            desc="套用预设（评奖助学金、团日活动…）或自定义节点，把班委的分工串起来。"
            action={
              canBuild ? (
                <Button size="sm" onClick={() => setOpen(true)}>
                  <Plus size={14} /> 新建流程
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid gap-3">
          {workflows.map((run) => {
            const total = run.nodes.length;
            const done = run.nodes.filter((node) => node.status === 'done').length;
            const next = run.nodes.find((node) => node.status !== 'done');
            const mine = run.nodes.filter((node) => node.ownerRole === currentRole);
            const visible = currentRole === 'monitor' || currentRole === 'secretary';
            const stuck = run.nodes.filter((node) => node.status !== 'done').sort((a, b) => b.days - a.days)[0];
            const canComplete = next && (next.ownerRole === currentRole || currentRole === 'monitor');

            return (
              <Card key={run.id} padded={false} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => navigate(`/workflow/${run.id}`)}
                  className="block w-full px-5 pb-4 pt-5 text-left transition-colors hover:bg-[rgba(120,120,128,0.05)]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-headline text-ink">{run.title}</h2>
                    <Chip tone={WORKFLOW_STATUS_TONE[run.status]}>{WORKFLOW_STATUS_LABEL[run.status]}</Chip>
                    <Chip tone="muted">{run.template}</Chip>
                    <ChevronRight size={15} className="ml-auto text-faint" />
                  </div>

                  <p className="mt-1 text-footnote text-muted">
                    {run.createdByName}（{roleName(run.createdBy)}）发起 · {total} 个节点 · 已完成 {done}/{total}
                  </p>

                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-pill bg-[rgba(120,120,128,0.16)]">
                    <div
                      className="h-full rounded-pill bg-accent transition-[width] duration-300"
                      style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    {(visible ? run.nodes : mine).slice(0, 4).map((node, index) => (
                      <span key={node.id} className="flex items-center gap-1.5">
                        {index > 0 && <ArrowRight size={12} className="text-faint" />}
                        <span
                          className={`rounded-[8px] border px-2 py-1 text-tiny ${
                            node.status === 'done'
                              ? 'border-[rgba(52,199,89,0.3)] bg-[rgba(52,199,89,0.08)] text-muted'
                              : node.status === 'doing'
                                ? 'border-accent/40 bg-accentSoft text-ink'
                                : 'border-line bg-surface2 text-muted'
                          }`}
                        >
                          {node.title}
                          <span className="ml-1 text-[10px] text-faint">{roleName(node.ownerRole)}</span>
                        </span>
                      </span>
                    ))}
                    {(visible ? total : mine.length) > 4 && (
                      <span className="text-tiny text-faint">+{(visible ? total : mine.length) - 4}</span>
                    )}
                  </div>

                  {next && (
                    <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-muted">
                      <Clock size={12} className="text-faint" />
                      当前节点：{next.title}
                      <span className="text-faint">· {roleName(next.ownerRole)}</span>
                      {next.dueAt && (
                        <span className={isOverdue(next.dueAt, next.status) ? 'text-danger' : 'text-faint'}>
                          · 截止 {next.dueAt}
                          {isOverdue(next.dueAt, next.status) ? '（已逾期）' : ''}
                        </span>
                      )}
                    </p>
                  )}
                  {run.reviewNote && <p className="mt-1.5 text-footnote text-danger">驳回原因：{run.reviewNote}</p>}
                </button>

                <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3">
                  {stuck && run.status === 'running' && (
                    <Chip tone="warn">
                      <Clock size={11} /> 卡在「{stuck.title}」· 已运行 {elapsedDays(run.createdAt)} 天
                    </Chip>
                  )}
                  {run.status === 'pending_review' && currentRole !== 'monitor' && (
                    <Chip tone="warn">待班长审核后运行</Chip>
                  )}
                  {next && run.status === 'running' && !canComplete && (
                    <Chip tone="muted">等待 {roleName(next.ownerRole)} 处理</Chip>
                  )}
                  <div className="ml-auto flex items-center gap-2">
                    {next && run.status === 'running' && canComplete && (
                      <Button
                        size="sm"
                        onClick={() => {
                          completeNode(run.id, next.id);
                          toast(`已完成「${next.title}」`, { tone: 'ok' });
                        }}
                      >
                        <Check size={13} /> 完成「{next.title}」
                      </Button>
                    )}
                    <Button size="sm" variant="quiet" onClick={() => navigate(`/workflow/${run.id}`)}>
                      设置 <ChevronRight size={13} />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={open}
        onClose={resetCreate}
        title="新建工作流"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={resetCreate}>
              取消
            </Button>
            <Button size="sm" onClick={create} disabled={mode === 'custom' && validDrafts.length < 2}>
              创建流程
            </Button>
          </>
        }
      >
        <div className="grid gap-3.5 pb-2">
          <Segmented<CreateMode>
            value={mode}
            onChange={setMode}
            options={[
              { value: 'preset', label: '预设工作流' },
              { value: 'custom', label: '自定义节点' },
            ]}
          />

          <label className="block">
            <span className="mb-1 block text-footnote text-muted">流程名称</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={mode === 'preset' ? `留空则使用「${preset.name}」` : '例如：运动会报名与物资准备'}
              maxLength={40}
              className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
            />
          </label>

          {mode === 'preset' ? (
            <div className="grid gap-1.5">
              {WORKFLOW_PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPresetId(item.id)}
                  className={`rounded-panel border px-3 py-2.5 text-left transition-colors ${
                    presetId === item.id ? 'border-accent bg-accentSoft' : 'border-line hover:border-lineStrong'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="flex-1 text-subhead text-ink">{item.name}</span>
                    <span className="text-tiny text-faint">{item.nodes.length} 个节点</span>
                  </div>
                  <p className="mt-0.5 text-tiny text-muted">{item.desc}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {item.nodes.map((node) => (
                      <span key={node.title} className="rounded-[6px] bg-surface px-1.5 py-0.5 text-[11px] text-muted">
                        {node.title} · {roleName(node.ownerRole)}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid gap-2">
              {drafts.map((draft, index) => (
                <div key={draft.key} className="rounded-panel border border-line bg-surface2 p-2.5">
                  <div className="flex items-center gap-2">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accentSoft text-[11px] font-semibold text-accent">
                      {index + 1}
                    </span>
                    <input
                      value={draft.title}
                      onChange={(event) =>
                        setDrafts((list) =>
                          list.map((item) =>
                            item.key === draft.key ? { ...item, title: event.target.value } : item,
                          ),
                        )
                      }
                      placeholder="节点名称，例如：收集报名表"
                      maxLength={40}
                      className="h-9 min-w-0 flex-1 rounded-field border border-line bg-surface px-2.5 text-subhead text-ink outline-none focus:border-accent"
                    />
                    {drafts.length > 2 && (
                      <button
                        type="button"
                        aria-label="删除节点"
                        onClick={() => setDrafts((list) => list.filter((item) => item.key !== draft.key))}
                        className="icon-btn border-transparent text-faint hover:text-danger"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <select
                      value={draft.ownerRole}
                      onChange={(event) =>
                        setDrafts((list) =>
                          list.map((item) =>
                            item.key === draft.key ? { ...item, ownerRole: event.target.value as RoleId } : item,
                          ),
                        )
                      }
                      aria-label="负责班委"
                      className="h-9 w-full rounded-field border border-line bg-surface px-2 text-footnote text-ink outline-none focus:border-accent"
                    >
                      {roleOptions.map((role) => (
                        <option key={role} value={role}>
                          {roleName(role)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={draft.dueAt}
                      onChange={(event) =>
                        setDrafts((list) =>
                          list.map((item) =>
                            item.key === draft.key ? { ...item, dueAt: event.target.value } : item,
                          ),
                        )
                      }
                      aria-label="截止时间"
                      className="h-9 w-full rounded-field border border-line bg-surface px-2 text-footnote text-ink outline-none focus:border-accent"
                    />
                  </div>
                </div>
              ))}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  const dates = defaultDueDates(drafts.length + 1);
                  setDrafts((list) => [...list, newDraft(currentRole, dates[dates.length - 1])]);
                }}
                className="justify-center"
              >
                <Plus size={14} /> 添加节点
              </Button>
              <p className="text-tiny text-faint">至少 2 个节点才能串联成流程，创建后仍可在设置页拖拽调整顺序。</p>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title="驳回流程"
        desc="请说明需要修改的地方，团支书可据此调整后重新提交"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setRejecting(null)}>
              取消
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (rejecting) {
                  reviewWorkflow(rejecting, false, rejectNote || '请补充节点负责人');
                  toast('已驳回', { tone: 'warn' });
                }
                setRejecting(null);
                setRejectNote('');
              }}
            >
              确认驳回
            </Button>
          </>
        }
      >
        <textarea
          rows={3}
          value={rejectNote}
          onChange={(event) => setRejectNote(event.target.value)}
          placeholder="例如：材料收集节点缺少负责人"
          className="mb-2 w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
        />
      </Modal>
    </div>
  );
}
