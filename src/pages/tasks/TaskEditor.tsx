import { Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Chip, Segmented } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import type { RoleId } from '@/types';
import { useTaskStore } from './store';
import type { Task, TaskAttachment, TaskPriority } from './types';
import { TASK_PRIORITY_LABEL } from './types';

const inputCls =
  'h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface';
const textareaCls =
  'w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-subhead text-ink outline-none focus:border-accent focus:bg-surface';
const labelCls = 'mb-1 block text-footnote text-muted';

interface Draft {
  title: string;
  description: string;
  owners: string[];
  collaborators: string[];
  acceptor: string;
  dueAt: string;
  priority: TaskPriority;
  workflowNode: string;
  relatedObject: string;
  attachments: TaskAttachment[];
}

function emptyDraft(defaultDue: string): Draft {
  return {
    title: '',
    description: '',
    owners: [],
    collaborators: [],
    acceptor: '',
    dueAt: defaultDue,
    priority: 'medium',
    workflowNode: '',
    relatedObject: '',
    attachments: [],
  };
}

function toggle(list: string[], name: string): string[] {
  return list.includes(name) ? list.filter((item) => item !== name) : [...list, name];
}

export function TaskEditor({
  open,
  onClose,
  task,
  currentRole,
  currentUserName,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  currentRole: RoleId;
  currentUserName: string;
  onSaved?: () => void;
}) {
  const addTask = useTaskStore((s) => s.addTask);
  const updateTask = useTaskStore((s) => s.updateTask);
  const toast = useToastStore((s) => s.push);
  const [draft, setDraft] = useState<Draft>(emptyDraft(todayStr()));
  const [fileName, setFileName] = useState('');

  useEffect(() => {
    if (!open) return;
    if (task) {
      setDraft({
        title: task.title,
        description: task.description,
        owners: [...task.owners],
        collaborators: [...task.collaborators],
        acceptor: task.acceptor,
        dueAt: task.dueAt,
        priority: task.priority,
        workflowNode: task.workflowNode ?? '',
        relatedObject: task.relatedObject ?? '',
        attachments: [...task.attachments],
      });
    } else {
      setDraft(emptyDraft(todayStr()));
    }
    setFileName('');
  }, [open, task]);

  const submit = () => {
    const title = draft.title.trim();
    if (!title) {
      toast('请填写任务标题', { tone: 'warn' });
      return;
    }
    if (draft.owners.length === 0) {
      toast('请至少指定一名负责人', { tone: 'warn' });
      return;
    }
    if (!draft.acceptor) {
      toast('请指定验收人', { tone: 'warn' });
      return;
    }
    if (!draft.dueAt) {
      toast('请选择截止日期', { tone: 'warn' });
      return;
    }
    const payload = {
      title,
      description: draft.description.trim(),
      owners: draft.owners,
      collaborators: draft.collaborators.filter((name) => !draft.owners.includes(name)),
      acceptor: draft.acceptor,
      dueAt: draft.dueAt,
      priority: draft.priority,
      workflowNode: draft.workflowNode.trim() || undefined,
      relatedObject: draft.relatedObject.trim() || undefined,
      attachments: draft.attachments,
      createdBy: currentRole,
      createdByName: currentUserName,
    };
    if (task) {
      updateTask(task.id, payload);
      toast('任务已更新', { tone: 'ok' });
    } else {
      addTask(payload);
      toast('任务已创建', { tone: 'ok' });
    }
    onClose();
    onSaved?.();
  };

  const addAttachment = () => {
    const name = fileName.trim();
    if (!name) return;
    setDraft((prev) => ({
      ...prev,
      attachments: [...prev.attachments, { id: `att-${Date.now()}`, name }],
    }));
    setFileName('');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      width={640}
      title={task ? '编辑任务' : '新建任务'}
      desc="指派负责人与验收人，设定截止日期与优先级"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button size="sm" onClick={submit}>
            {task ? '保存修改' : '创建任务'}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 pb-2">
        <label className="block">
          <span className={labelCls}>标题</span>
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="例如：整理期末复习资料并共享"
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className={labelCls}>描述</span>
          <textarea
            rows={2}
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            placeholder="任务背景与交付要求"
            className={textareaCls}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelCls}>截止日期</span>
            <input
              type="date"
              value={draft.dueAt}
              onChange={(e) => setDraft({ ...draft, dueAt: e.target.value })}
              className={inputCls}
            />
          </label>
          <div>
            <span className={labelCls}>优先级</span>
            <Segmented<TaskPriority>
              value={draft.priority}
              onChange={(next) => setDraft({ ...draft, priority: next })}
              options={[
                { value: 'low', label: TASK_PRIORITY_LABEL.low },
                { value: 'medium', label: TASK_PRIORITY_LABEL.medium },
                { value: 'high', label: TASK_PRIORITY_LABEL.high },
              ]}
            />
          </div>
        </div>

        <div>
          <span className={labelCls}>负责人（可多选，至少 1 人）</span>
          <NamePicker
            selected={draft.owners}
            onToggle={(name) => setDraft({ ...draft, owners: toggle(draft.owners, name) })}
          />
        </div>

        <div>
          <span className={labelCls}>协作人（可多选）</span>
          <NamePicker
            selected={draft.collaborators}
            onToggle={(name) => setDraft({ ...draft, collaborators: toggle(draft.collaborators, name) })}
          />
        </div>

        <div>
          <span className={labelCls}>验收人（单选）</span>
          <NamePicker
            selected={draft.acceptor ? [draft.acceptor] : []}
            onToggle={(name) => setDraft({ ...draft, acceptor: draft.acceptor === name ? '' : name })}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelCls}>所属工作流节点（可选）</span>
            <input
              value={draft.workflowNode}
              onChange={(e) => setDraft({ ...draft, workflowNode: e.target.value })}
              placeholder="如：期末复习保障"
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className={labelCls}>关联对象（可选）</span>
            <input
              value={draft.relatedObject}
              onChange={(e) => setDraft({ ...draft, relatedObject: e.target.value })}
              placeholder="如：2026 秋季团日活动"
              className={inputCls}
            />
          </label>
        </div>

        <div>
          <span className={labelCls}>附件</span>
          <div className="flex gap-2">
            <input
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addAttachment();
                }
              }}
              placeholder="演示：输入文件名后添加"
              className={inputCls}
            />
            <Button size="sm" variant="ghost" onClick={addAttachment}>
              <Plus size={14} /> 添加
            </Button>
          </div>
          {draft.attachments.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {draft.attachments.map((att) => (
                <Chip key={att.id} tone="muted" className="gap-1">
                  {att.name}
                  <button
                    type="button"
                    aria-label="移除附件"
                    onClick={() =>
                      setDraft({ ...draft, attachments: draft.attachments.filter((a) => a.id !== att.id) })
                    }
                    className="text-faint hover:text-danger"
                  >
                    <X size={11} />
                  </button>
                </Chip>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function NamePicker({
  selected,
  onToggle,
}: {
  selected: string[];
  onToggle: (name: string) => void;
}) {
  const allNames = useDataStore((s) => s.students.map((student) => student.name));
  return (
    <div className="flex flex-wrap gap-1.5">
      {allNames.map((name) => {
        const active = selected.includes(name);
        return (
          <button
            key={name}
            type="button"
            onClick={() => onToggle(name)}
            className={`rounded-pill border px-2.5 py-1 text-tiny transition-colors ${
              active
                ? 'border-transparent bg-accent text-white'
                : 'border-line text-muted hover:border-lineStrong hover:text-ink'
            }`}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}

function todayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
