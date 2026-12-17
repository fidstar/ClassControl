import { AlertTriangle, CheckCircle2, Megaphone, Pencil, RotateCcw, Send, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Avatar, Button, Chip } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { nameOfRole } from '@/mocks/seed';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { useTaskStore } from './store';
import type { Task } from './types';
import { TASK_PRIORITY_LABEL, TASK_PRIORITY_TONE, TASK_STATUS_LABEL, TASK_STATUS_TONE } from './types';
import { formatDateTime, isEscalated, isOverdue, overdueDays, todayStr } from './helpers';

const MONITOR_NAME = nameOfRole('monitor');

export function TaskDetail({
  open,
  onClose,
  task,
  currentUserName,
  editable,
  canDelete,
  onEdit,
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  task: Task | null;
  currentUserName: string;
  editable: boolean;
  canDelete: boolean;
  onEdit: (task: Task) => void;
  onDeleted?: () => void;
}) {
  const submitReview = useTaskStore((s) => s.submitReview);
  const acceptReview = useTaskStore((s) => s.acceptReview);
  const rejectReview = useTaskStore((s) => s.rejectReview);
  const removeTask = useTaskStore((s) => s.removeTask);
  const addTodo = useDataStore((s) => s.addTodo);
  const todos = useDataStore((s) => s.todos);
  const toast = useToastStore((s) => s.push);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [pendingDelete, setPendingDelete] = useState(false);

  useEffect(() => {
    if (!open) {
      setPendingDelete(false);
      setRejectOpen(false);
      setRejectNote('');
    }
  }, [open]);

  if (!task) return null;

  const iAmOwnerOrCollab = task.owners.includes(currentUserName) || task.collaborators.includes(currentUserName);
  const iAmAcceptor = task.acceptor === currentUserName;
  const overdue = isOverdue(task);
  const escalated = isEscalated(task);

  const handleSubmitReview = () => {
    submitReview(task.id);
    toast('已提交验收', { tone: 'ok' });
    onClose();
  };

  const handleAccept = () => {
    acceptReview(task.id);
    toast('验收通过', { tone: 'ok' });
    onClose();
  };

  const handleReject = () => {
    const note = rejectNote.trim();
    if (!note) {
      toast('请填写打回理由', { tone: 'warn' });
      return;
    }
    rejectReview(task.id, note);
    toast('已打回并附理由', { tone: 'warn' });
    setRejectOpen(false);
    setRejectNote('');
    onClose();
  };

  const handleRemind = () => {
    const owners = task.owners.length > 0 ? task.owners : [task.createdByName];
    let created = 0;
    owners.forEach((owner) => {
      const dup = todos.some(
        (todo) => todo.title.includes(`催办：${task.title}`) && todo.ownerName === owner && !todo.done,
      );
      if (dup) return;
      addTodo({
        title: `催办：${task.title}`,
        date: todayStr(),
        ownerName: owner,
        sharedWith: [task.createdBy],
        done: false,
      });
      created += 1;
    });
    toast(created > 0 ? `已向 ${created} 名负责人催办` : '负责人已有待办，未重复催办', { tone: 'info' });
  };

  const handleEscalate = () => {
    const dup = todos.some(
      (todo) => todo.title.includes(`升级：${task.title}`) && todo.ownerName === MONITOR_NAME && !todo.done,
    );
    if (!dup) {
      addTodo({
        title: `升级：${task.title}（逾期 ${overdueDays(task)} 天）`,
        date: todayStr(),
        ownerName: MONITOR_NAME,
        sharedWith: [task.createdBy],
        done: false,
      });
    }
    toast('已升级并通知班长', { tone: 'danger' });
  };

  const confirmDelete = () => {
    if (!task) return;
    removeTask(task.id);
    toast('任务已删除', { tone: 'warn' });
    setPendingDelete(false);
    onClose();
    onDeleted?.();
  };

  return (<>
    <Modal
      open={open}
      onClose={onClose}
      width={560}
      title={task.title}
      desc={`发起：${task.createdByName} · ${formatDateTime(task.createdAt)}`}
      footer={
        <div className="flex flex-wrap items-center gap-2">
          {editable && (
            <Button variant="ghost" size="sm" onClick={() => onEdit(task)}>
              <Pencil size={14} /> 编辑
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={handleRemind}>
            <Megaphone size={14} /> 催办
          </Button>
          {escalated && (
            <Button variant="danger" size="sm" onClick={handleEscalate}>
              <AlertTriangle size={14} /> 通知班长
            </Button>
          )}
          {iAmOwnerOrCollab && (task.status === 'todo' || task.status === 'doing') && (
            <Button size="sm" onClick={handleSubmitReview}>
              <Send size={14} /> 提交验收
            </Button>
          )}
          {(iAmAcceptor || editable) && task.status === 'review' && !rejectOpen && (
            <>
              <Button variant="danger" size="sm" onClick={() => setRejectOpen(true)}>
                <RotateCcw size={14} /> 打回
              </Button>
              <Button size="sm" onClick={handleAccept}>
                <CheckCircle2 size={14} /> 验收通过
              </Button>
            </>
          )}
          {canDelete && (
            <Button variant="danger" size="sm" onClick={() => setPendingDelete(true)}>
              <Trash2 size={14} /> 删除
            </Button>
          )}
          {!rejectOpen && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              关闭
            </Button>
          )}
        </div>
      }
    >
      <div className="grid gap-3 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip tone={TASK_STATUS_TONE[task.status]}>{TASK_STATUS_LABEL[task.status]}</Chip>
          <Chip tone={TASK_PRIORITY_TONE[task.priority]}>{TASK_PRIORITY_LABEL[task.priority]}优先级</Chip>
          {overdue && <Chip tone="danger">逾期 {overdueDays(task)} 天</Chip>}
          {escalated && <Chip tone="danger">已升级班长</Chip>}
          {task.workflowNode && <Chip tone="muted">节点：{task.workflowNode}</Chip>}
          {task.relatedObject && <Chip tone="muted">关联：{task.relatedObject}</Chip>}
        </div>

        <MetaGrid
          rows={[
            ['负责人', task.owners.join('、') || '-'],
            ['协作人', task.collaborators.join('、') || '-'],
            ['验收人', task.acceptor || '-'],
            ['截止日期', task.dueAt || '-'],
            ['负责人头像', ''],
          ]}
          owners={task.owners}
        />

        {task.description && (
          <div className="rounded-field border border-line bg-surface2 p-3">
            <div className="mb-1 text-footnote text-muted">描述</div>
            <div className="whitespace-pre-wrap text-subhead text-ink">{task.description}</div>
          </div>
        )}

        {task.rejectionNote && (
          <div className="rounded-field border border-danger bg-surface2 p-3">
            <div className="mb-1 flex items-center gap-1 text-footnote text-danger">
              <RotateCcw size={12} /> 打回理由
            </div>
            <div className="whitespace-pre-wrap text-subhead text-ink">{task.rejectionNote}</div>
          </div>
        )}

        {task.attachments.length > 0 && (
          <div>
            <div className="mb-1 text-footnote text-muted">附件</div>
            <div className="flex flex-wrap gap-1.5">
              {task.attachments.map((att) => (
                <Chip key={att.id} tone="muted">
                  {att.name}
                </Chip>
              ))}
            </div>
          </div>
        )}

        {rejectOpen && (
          <div className="rounded-field border border-line bg-surface2 p-3">
            <div className="mb-1 text-footnote text-muted">打回理由（验收人可见）</div>
            <textarea
              rows={2}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="请说明需要修改的内容"
              className="mb-2 w-full resize-none rounded-field border border-line bg-surface px-3 py-2 text-subhead text-ink outline-none focus:border-accent"
            />
            <div className="flex gap-2">
              <Button variant="danger" size="sm" onClick={handleReject}>
                确认打回
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setRejectOpen(false)}>
                取消
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>

    <Modal
      open={pendingDelete}
      onClose={() => setPendingDelete(false)}
      title="删除这个任务？"
      desc="删除后无法恢复"
      width={420}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setPendingDelete(false)}>
            取消
          </Button>
          <Button variant="danger" size="sm" onClick={confirmDelete}>
            <Trash2 size={14} /> 确认删除
          </Button>
        </div>
      }
    >
      <p className="pb-2 text-footnote leading-relaxed text-muted">
        「{task?.title}」将被删除。删除只影响本机演示数据，不会同步到 Git。
      </p>
    </Modal>
    </>
  );
}

function MetaGrid({ rows, owners }: { rows: [string, string][]; owners: string[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-footnote">
      {rows.map(([label, value]) =>
        label === '负责人头像' ? (
          owners.length > 0 ? (
            <div key={label} className="col-span-2 flex items-center gap-1.5">
              {owners.map((name) => (
                <Avatar key={name} name={name} size="sm" />
              ))}
            </div>
          ) : null
        ) : (
          <div key={label} className="flex justify-between gap-2 border-b border-line py-1">
            <span className="text-muted">{label}</span>
            <span className="text-ink">{value}</span>
          </div>
        ),
      )}
    </div>
  );
}
