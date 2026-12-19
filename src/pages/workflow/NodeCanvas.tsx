import { Check, ChevronDown, ChevronUp, GripVertical, Plus, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Button, Chip } from '@/components/ui/primitives';
import { roleName } from '@/core/roles';
import type { RoleId } from '@/types';
import type { WorkflowNodeRun } from '@/store/dataStore';
import { daysUntil, isOverdue, NODE_STATUS_LABEL } from './meta';

/** 节点卡片尺寸：连线锚点与画布尺寸都按这套常量计算 */
const NODE_W = 238;
const NODE_H = 196;
const PIN_Y = 26;
const GAP_X = 306;
const GAP_Y = 96;
const PAD_X = 40;
const PAD_Y = 36;

type Point = { x: number; y: number };

/** 未手动拖拽过的节点按序号自动排布成折线，避免全部堆在左上角 */
function autoLayout(index: number): Point {
  return {
    x: PAD_X + (index % 3) * GAP_X,
    y: PAD_Y + Math.floor(index / 3) * (NODE_H + GAP_Y) + (index % 2 === 0 ? 0 : 42),
  };
}

function positionOf(node: WorkflowNodeRun, index: number): Point {
  return {
    x: typeof node.x === 'number' ? node.x : autoLayout(index).x,
    y: typeof node.y === 'number' ? node.y : autoLayout(index).y,
  };
}

/** UE4 蓝图风格的三次贝塞尔连线 */
function wirePath(from: Point, to: Point): string {
  const dx = Math.max(70, Math.abs(to.x - from.x) / 2);
  return `M ${from.x} ${from.y} C ${from.x + dx} ${from.y}, ${to.x - dx} ${to.y}, ${to.x} ${to.y}`;
}

export function NodeCanvas({
  nodes,
  roleOptions,
  canBuild,
  activeNodeId,
  canCompleteNode,
  onPatch,
  onMovePosition,
  onMoveOrder,
  onAppend,
  onDelete,
  onComplete,
  onAutoLayout,
}: {
  nodes: WorkflowNodeRun[];
  roleOptions: RoleId[];
  canBuild: boolean;
  activeNodeId?: string;
  canCompleteNode: (node: WorkflowNodeRun) => boolean;
  onPatch: (id: string, patch: Partial<WorkflowNodeRun>) => void;
  onMovePosition: (id: string, x: number, y: number) => void;
  onMoveOrder: (index: number, target: number) => void;
  onAppend: () => void;
  onDelete: (id: string) => void;
  onComplete: (node: WorkflowNodeRun) => void;
  onAutoLayout: () => void;
}) {
  const [dragging, setDragging] = useState<{ id: string; origin: Point; pointer: Point } | null>(null);
  /** 拖拽过程中的临时坐标：只在指针松开时写回 store，避免高频状态同步 */
  const [preview, setPreview] = useState<Record<string, Point>>({});
  const surfaceRef = useRef<HTMLDivElement>(null);

  const positions = useMemo(() => {
    const map: Record<string, Point> = {};
    nodes.forEach((node, index) => {
      map[node.id] = preview[node.id] ?? positionOf(node, index);
    });
    return map;
  }, [nodes, preview]);

  const width = Math.max(560, ...nodes.map((node) => positions[node.id].x + NODE_W + PAD_X));
  const height = Math.max(320, ...nodes.map((node) => positions[node.id].y + NODE_H + PAD_Y));

  const startDrag = (event: ReactPointerEvent, node: WorkflowNodeRun) => {
    if (!canBuild) return;
    const point = positions[node.id];
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging({ id: node.id, origin: point, pointer: { x: event.clientX, y: event.clientY } });
  };

  const onPointerMove = (event: ReactPointerEvent) => {
    if (!dragging) return;
    const next = {
      x: Math.max(8, dragging.origin.x + (event.clientX - dragging.pointer.x)),
      y: Math.max(8, dragging.origin.y + (event.clientY - dragging.pointer.y)),
    };
    setPreview((prev) => ({ ...prev, [dragging.id]: next }));
  };

  const endDrag = () => {
    if (!dragging) return;
    const point = preview[dragging.id];
    if (point) onMovePosition(dragging.id, Math.round(point.x), Math.round(point.y));
    setDragging(null);
    setPreview((prev) => {
      const next = { ...prev };
      delete next[dragging.id];
      return next;
    });
  };

  return (
    <div className="overflow-hidden rounded-panel border border-line">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface2 px-3 py-2">
        <span className="text-tiny text-faint">
          {canBuild ? '按住节点标题拖动位置 · 连线表示执行顺序' : '流程节点图（只读）'}
        </span>
        {canBuild && (
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="quiet" onClick={onAutoLayout}>
              自动排列
            </Button>
            <Button size="sm" variant="ghost" onClick={onAppend}>
              <Plus size={13} /> 添加节点
            </Button>
          </div>
        )}
      </div>

      <div ref={surfaceRef} className="node-canvas overflow-auto">
        <div className="relative" style={{ width, height }}>
          <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden>
            {nodes.slice(0, -1).map((node, index) => {
              const next = nodes[index + 1];
              const from = positions[node.id];
              const to = positions[next.id];
              if (!from || !to) return null;
              const active = node.status === 'done';
              return (
                <path
                  key={`${node.id}-${next.id}`}
                  d={wirePath({ x: from.x + NODE_W, y: from.y + PIN_Y }, { x: to.x, y: to.y + PIN_Y })}
                  fill="none"
                  stroke={active ? 'var(--ok)' : 'var(--accent)'}
                  strokeWidth={2}
                  strokeOpacity={0.85}
                />
              );
            })}
          </svg>

          {nodes.map((node, index) => {
            const point = positions[node.id];
            const overdue = isOverdue(node.dueAt, node.status);
            const isActive = node.id === activeNodeId;
            const canComplete = canCompleteNode(node);
            const tone =
              node.status === 'done'
                ? 'bg-[color:var(--ok)]'
                : node.status === 'doing'
                  ? 'bg-accent'
                  : 'bg-[rgba(120,120,128,0.55)]';
            return (
              <div
                key={node.id}
                className={clsx(
                  'absolute overflow-hidden rounded-[12px] border bg-surface shadow-md transition-shadow',
                  isActive ? 'border-accent shadow-lg' : 'border-lineStrong/60',
                  dragging?.id === node.id && 'z-20 shadow-xl',
                )}
                style={{ left: point.x, top: point.y, width: NODE_W }}
              >
                {/* 标题栏：UE4 节点风格，按住可拖动 */}
                <div
                  className={clsx('flex h-[30px] items-center gap-1.5 px-2 text-[12px] font-medium text-white', tone)}
                  onPointerDown={(event) => startDrag(event, node)}
                  onPointerMove={onPointerMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  style={{ cursor: canBuild ? 'grab' : 'default', touchAction: 'none' }}
                >
                  <GripVertical size={12} className="shrink-0 opacity-80" />
                  <span className="min-w-0 flex-1 truncate">{node.title || '未命名节点'}</span>
                  <span className="shrink-0 tabular-nums opacity-80">{index + 1}</span>
                </div>

                {/* 连线锚点：左右各一个，模拟蓝图引脚 */}
                <span
                  aria-hidden
                  className={clsx(
                    'absolute left-[-5px] h-2.5 w-2.5 rounded-full border border-white',
                    node.status === 'done' ? 'bg-[color:var(--ok)]' : 'bg-accent',
                  )}
                  style={{ top: PIN_Y - 5 }}
                />
                <span
                  aria-hidden
                  className={clsx(
                    'absolute right-[-5px] h-2.5 w-2.5 rounded-full border border-white',
                    node.status === 'done' ? 'bg-[color:var(--ok)]' : 'bg-faint',
                  )}
                  style={{ top: PIN_Y - 5 }}
                />

                <div className="grid gap-1.5 p-2.5">
                  {canBuild ? (
                    <input
                      value={node.title}
                      onChange={(event) => onPatch(node.id, { title: event.target.value.slice(0, 40) })}
                      aria-label={`节点 ${index + 1} 名称`}
                      className="h-8 w-full rounded-[8px] border border-line bg-surface2 px-2 text-footnote text-ink outline-none focus:border-accent"
                    />
                  ) : (
                    <p className="truncate text-footnote text-ink">{node.title}</p>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={node.ownerRole}
                      onChange={(event) => onPatch(node.id, { ownerRole: event.target.value as RoleId })}
                      disabled={!canBuild}
                      aria-label={`节点 ${index + 1} 负责班委`}
                      className="h-8 w-full rounded-[8px] border border-line bg-surface2 px-1.5 text-tiny text-ink outline-none focus:border-accent disabled:opacity-60"
                    >
                      {roleOptions.map((role) => (
                        <option key={role} value={role}>
                          {roleName(role)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={node.dueAt ?? ''}
                      onChange={(event) => onPatch(node.id, { dueAt: event.target.value || undefined })}
                      disabled={!canBuild}
                      aria-label={`节点 ${index + 1} 截止时间`}
                      className={clsx(
                        'h-8 w-full rounded-[8px] border bg-surface2 px-1.5 text-tiny outline-none focus:border-accent disabled:opacity-60',
                        overdue ? 'border-danger text-danger' : 'border-line text-ink',
                      )}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <Chip tone={node.status === 'done' ? 'ok' : node.status === 'doing' ? 'accent' : 'muted'}>
                      {NODE_STATUS_LABEL[node.status]}
                    </Chip>
                    {overdue && <Chip tone="danger">逾期</Chip>}
                    {node.dueAt && !overdue && (
                      <span className="text-[10px] text-faint">{daysUntil(node.dueAt)} 天</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {canComplete && (
                      <button
                        type="button"
                        onClick={() => onComplete(node)}
                        className="flex items-center gap-1 rounded-[7px] bg-accentSoft px-1.5 py-1 text-[10px] font-medium text-accent hover:bg-accent hover:text-white"
                      >
                        <Check size={11} /> 完成
                      </button>
                    )}
                    {canBuild && (
                      <div className="ml-auto flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label="上移"
                          disabled={index === 0}
                          onClick={() => onMoveOrder(index, index - 1)}
                          className="grid h-6 w-6 place-items-center rounded-[6px] text-faint hover:bg-[rgba(120,120,128,0.12)] hover:text-ink disabled:opacity-30"
                        >
                          <ChevronUp size={12} />
                        </button>
                        <button
                          type="button"
                          aria-label="下移"
                          disabled={index === nodes.length - 1}
                          onClick={() => onMoveOrder(index, index + 1)}
                          className="grid h-6 w-6 place-items-center rounded-[6px] text-faint hover:bg-[rgba(120,120,128,0.12)] hover:text-ink disabled:opacity-30"
                        >
                          <ChevronDown size={12} />
                        </button>
                        <button
                          type="button"
                          aria-label="删除节点"
                          onClick={() => onDelete(node.id)}
                          className="grid h-6 w-6 place-items-center rounded-[6px] text-faint hover:bg-[rgba(255,59,48,0.12)] hover:text-danger"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
