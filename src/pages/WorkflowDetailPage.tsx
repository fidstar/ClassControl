import { ArrowLeft, CalendarClock, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Chip } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import type { WorkflowNodeRun } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import type { RoleId } from '@/types';
import { defaultDueDates } from './workflow/presets';
import { daysUntil, isOverdue, moveNode, WORKFLOW_STATUS_LABEL, WORKFLOW_STATUS_TONE } from './workflow/meta';
import { NodeCanvas } from './workflow/NodeCanvas';

export function WorkflowDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentRole = useAppStore((s) => s.currentRole);
  const enabledRoles = useAppStore((s) => s.enabledRoles);
  const run = useDataStore((s) => s.workflows.find((item) => item.id === id));
  const renameWorkflow = useDataStore((s) => s.renameWorkflow);
  const setWorkflowNodes = useDataStore((s) => s.setWorkflowNodes);
  const completeNode = useDataStore((s) => s.completeNode);
  const removeWorkflow = useDataStore((s) => s.removeWorkflow);
  const toast = useToastStore((s) => s.push);

  const canBuild = currentRole === 'monitor' || currentRole === 'secretary';
  const [titleDraft, setTitleDraft] = useState(run?.title ?? '');
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    setTitleDraft(run?.title ?? '');
  }, [run?.id, run?.title]);

  const roleOptions = useMemo<RoleId[]>(
    () => Array.from(new Set<RoleId>(['monitor', ...enabledRoles])),
    [enabledRoles],
  );

  const summary = useMemo(() => {
    if (!run) return null;
    const done = run.nodes.filter((node) => node.status === 'done').length;
    const roles = new Set(run.nodes.map((node) => node.ownerRole));
    const dated = run.nodes
      .filter((node) => node.dueAt && node.status !== 'done')
      .sort((a, b) => (a.dueAt ?? '').localeCompare(b.dueAt ?? ''));
    return { done, roles: roles.size, nearest: dated[0]?.dueAt };
  }, [run]);

  if (!run) {
    return (
      <div className="animate-rise">
        <Card className="mx-auto max-w-[420px] text-center">
          <h1 className="text-title2 text-ink">流程不存在</h1>
          <p className="mt-2 text-footnote text-muted">它可能已被删除，或同步到了新的版本。</p>
          <Button className="mt-4" size="sm" onClick={() => navigate('/workflow')}>
            <ArrowLeft size={14} /> 返回工作流
          </Button>
        </Card>
      </div>
    );
  }

  const activeNodeId = run.nodes.find((node) => node.status !== 'done')?.id;
  const nearestDays = daysUntil(summary?.nearest);

  const commitTitle = () => {
    const next = titleDraft.trim();
    if (!canBuild || !next || next === run.title) {
      setTitleDraft(run.title);
      return;
    }
    renameWorkflow(run.id, next);
  };

  const patchNode = (nodeId: string, patch: Partial<WorkflowNodeRun>) => {
    if (!canBuild) return;
    setWorkflowNodes(
      run.id,
      run.nodes.map((node) => (node.id === nodeId ? { ...node, ...patch } : node)),
    );
  };

  /** 拖拽结束才写回坐标，避免每帧都触发同步 */
  const movePosition = (nodeId: string, x: number, y: number) => {
    if (!canBuild) return;
    setWorkflowNodes(
      run.id,
      run.nodes.map((node) => (node.id === nodeId ? { ...node, x, y } : node)),
    );
  };

  const moveOrder = (from: number, to: number) => {
    if (!canBuild) return;
    const next = moveNode(run.nodes, from, to);
    if (next !== run.nodes) setWorkflowNodes(run.id, next);
  };

  const appendNode = () => {
    if (!canBuild) return;
    const dates = defaultDueDates(run.nodes.length + 1);
    setWorkflowNodes(run.id, [
      ...run.nodes,
      {
        id: `n${Date.now()}`,
        title: '新节点',
        ownerRole: currentRole,
        status: 'pending',
        days: 0,
        dueAt: dates[dates.length - 1],
      },
    ]);
  };

  const deleteNode = (nodeId: string) => {
    if (!canBuild) return;
    if (run.nodes.length <= 2) {
      toast('至少保留 2 个节点', { tone: 'warn' });
      return;
    }
    setWorkflowNodes(
      run.id,
      run.nodes.filter((node) => node.id !== nodeId),
    );
  };

  const autoLayout = () => {
    if (!canBuild) return;
    setWorkflowNodes(
      run.id,
      run.nodes.map((node) => ({ ...node, x: undefined, y: undefined })),
    );
  };

  return (
    <div className="animate-rise">
      <Link
        to="/workflow"
        className="mb-4 inline-flex items-center gap-1.5 text-footnote text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={14} /> 工作流
      </Link>

      <Card className="mb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {canBuild ? (
              <input
                value={titleDraft}
                onChange={(event) => setTitleDraft(event.target.value)}
                onBlur={commitTitle}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                }}
                maxLength={40}
                aria-label="流程名称"
                className="w-full rounded-field border border-transparent bg-transparent px-0 text-title2 text-ink outline-none transition-colors hover:border-line focus:border-accent focus:bg-surface2 focus:px-2"
              />
            ) : (
              <h1 className="text-title2 text-ink">{run.title}</h1>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Chip tone={WORKFLOW_STATUS_TONE[run.status]}>{WORKFLOW_STATUS_LABEL[run.status]}</Chip>
              <Chip tone="muted">{run.template}</Chip>
              <span className="text-footnote text-muted">
                {run.createdByName}（{roleName(run.createdBy)}）发起
              </span>
            </div>
          </div>
          {currentRole === 'monitor' && (
            <Button size="sm" variant="ghost" onClick={() => setConfirmRemove(true)}>
              <Trash2 size={14} /> 删除流程
            </Button>
          )}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card padded={false} className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-headline text-ink">节点图（{run.nodes.length}）</h2>
            {canBuild && <span className="text-tiny text-faint">拖动节点标题可自由摆放</span>}
          </div>

          <NodeCanvas
            nodes={run.nodes}
            roleOptions={roleOptions}
            canBuild={canBuild}
            activeNodeId={activeNodeId}
            canCompleteNode={(node) =>
              run.status === 'running' &&
              node.id === activeNodeId &&
              (node.ownerRole === currentRole || currentRole === 'monitor')
            }
            onPatch={patchNode}
            onMovePosition={movePosition}
            onMoveOrder={moveOrder}
            onAppend={appendNode}
            onDelete={deleteNode}
            onComplete={(node) => {
              completeNode(run.id, node.id);
              toast(`已完成「${node.title}」`, { tone: 'ok' });
            }}
            onAutoLayout={autoLayout}
          />
        </Card>

        <div className="grid content-start gap-4">
          <Card>
            <h2 className="text-headline text-ink">流程概要</h2>
            <dl className="mt-3 grid gap-2.5 text-footnote">
              <div className="flex items-center justify-between">
                <dt className="text-muted">节点总数</dt>
                <dd className="tabular-nums text-ink">{run.nodes.length}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">已完成</dt>
                <dd className="tabular-nums text-ink">
                  {summary?.done} / {run.nodes.length}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">参与岗位</dt>
                <dd className="tabular-nums text-ink">{summary?.roles}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">最近截止</dt>
                <dd className={isOverdue(summary?.nearest, 'doing') ? 'text-danger' : 'text-ink'}>
                  {summary?.nearest ?? '未设置'}
                  {nearestDays !== null && nearestDays < 0 ? `（逾期 ${-nearestDays} 天）` : ''}
                </dd>
              </div>
            </dl>
            <p className="mt-3 flex items-start gap-1.5 text-tiny leading-relaxed text-faint">
              <CalendarClock size={13} className="mt-0.5 shrink-0" />
              连线表示执行顺序；完成当前节点后，下一个未开始节点会自动进入进行中。
            </p>
          </Card>

          <Card>
            <h2 className="text-headline text-ink">谁能改这个流程</h2>
            <p className="mt-2 text-footnote leading-relaxed text-muted">
              班长与团支书可拖动节点、调整顺序、负责人与截止时间；团支书发起的流程仍需班长审核后运行。
              其他班委可查看节点图，轮到当前节点时由负责岗位（或班长）标记完成。
            </p>
          </Card>
        </div>
      </div>

      <Modal
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title="删除流程"
        desc="删除后节点进度一并移除，且无法恢复。"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(false)}>
              取消
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                removeWorkflow(run.id);
                setConfirmRemove(false);
                toast('流程已删除', { tone: 'warn' });
                navigate('/workflow', { replace: true });
              }}
            >
              确认删除
            </Button>
          </>
        }
      >
        <p className="text-subhead text-ink">「{run.title}」共 {run.nodes.length} 个节点，确定删除？</p>
      </Modal>
    </div>
  );
}
