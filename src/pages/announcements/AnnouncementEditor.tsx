import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Paperclip, Sparkles, Trash2, X } from 'lucide-react';
import { Button, Chip, Segmented, Switch } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useDataStore } from '@/store/dataStore';
import { ROLES, roleName } from '@/core/roles';
import type { Announcement, AnnouncementAttachment, AnnouncementScope } from './types';
import { ANNOUNCEMENT_TEMPLATES, SCOPE_OPTIONS } from './types';
import { FIELD_CLASS, LABEL_CLASS, TEXTAREA_CLASS, toLocalInputValue } from './helpers';

export interface EditorDraft {
  title: string;
  content: string;
  scope: AnnouncementScope;
  scopeTarget: string;
  pinned: boolean;
  needReceipt: boolean;
  attachments: AnnouncementAttachment[];
  /** 本地输入值 YYYY-MM-DDTHH:mm */
  publishAt: string;
}

interface AnnouncementEditorProps {
  open: boolean;
  initial: Announcement | null;
  onClose: () => void;
  onSave: (draft: EditorDraft) => void;
}

const attId = () => `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

function emptyDraft(): EditorDraft {
  return {
    title: '',
    content: '',
    scope: 'class',
    scopeTarget: '',
    pinned: false,
    needReceipt: false,
    attachments: [],
    publishAt: toLocalInputValue(new Date().toISOString()),
  };
}

export function AnnouncementEditor({ open, initial, onClose, onSave }: AnnouncementEditorProps) {
  const [draft, setDraft] = useState<EditorDraft>(emptyDraft);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setDraft({
        title: initial.title,
        content: initial.content,
        scope: initial.scope,
        scopeTarget: initial.scopeTarget,
        pinned: initial.pinned,
        needReceipt: initial.needReceipt,
        attachments: [...initial.attachments],
        publishAt: toLocalInputValue(initial.publishAt),
      });
    } else {
      setDraft(emptyDraft());
    }
    setError('');
  }, [open, initial]);

  const students = useDataStore((s) => s.students);

  const dormOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.dorm))),
    [students],
  );

  const targetOptions = useMemo(() => {
    if (draft.scope === 'dorm') return dormOptions;
    if (draft.scope === 'role') return ROLES.map((r) => r.id);
    if (draft.scope === 'person') return students.map((s) => s.id);
    return [] as string[];
  }, [draft.scope, dormOptions, students]);

  // 切换范围时，若目标不在新选项中则重置
  useEffect(() => {
    if (draft.scope === 'class') {
      if (draft.scopeTarget !== '') setDraft((d) => ({ ...d, scopeTarget: '' }));
      return;
    }
    if (targetOptions.length && !targetOptions.includes(draft.scopeTarget)) {
      setDraft((d) => ({ ...d, scopeTarget: targetOptions[0] }));
    }
  }, [draft.scope, draft.scopeTarget, targetOptions]);

  const applyTemplate = (templateId: string) => {
    const tpl = ANNOUNCEMENT_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setDraft((d) => ({ ...d, title: tpl.title, content: tpl.content }));
  };

  const handleFile = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setDraft((d) => ({ ...d, attachments: [...d.attachments, { id: attId(), name: file.name }] }));
    if (fileRef.current) fileRef.current.value = '';
  };

  const submit = () => {
    if (!draft.title.trim()) {
      setError('请填写公告标题');
      return;
    }
    if (!draft.content.trim()) {
      setError('请填写公告正文');
      return;
    }
    onSave(draft);
  };

  const targetLabel = (value: string) => {
    if (draft.scope === 'role') return roleName(value as never);
    const stu = students.find((s) => s.id === value);
    return stu ? `${stu.name}（${stu.studentNo}）` : value;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? '编辑公告' : '新建公告'}
      desc={initial ? '修改后将更新公告并重置更新时间' : '仅班长、团支书可发布公告'}
      width={640}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button size="sm" onClick={submit}>
            {initial ? '保存修改' : '发布公告'}
          </Button>
        </>
      }
    >
      <div className="grid gap-3.5 pb-2">
        <label className="block">
          <span className={LABEL_CLASS}>标题</span>
          <input
            value={draft.title}
            onChange={(e) => {
              setDraft({ ...draft, title: e.target.value });
              setError('');
            }}
            placeholder="例如：关于召开班会的通知"
            className={FIELD_CLASS}
          />
        </label>

        <div>
          <span className={LABEL_CLASS}>套用模板</span>
          <div className="flex flex-wrap gap-1.5">
            {ANNOUNCEMENT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl.id)}
                className="rounded-pill border border-line bg-surface px-2.5 py-1 text-tiny text-muted transition-colors hover:border-lineStrong hover:text-ink"
              >
                {tpl.name}
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className={LABEL_CLASS}>正文</span>
          <textarea
            rows={6}
            value={draft.content}
            onChange={(e) => {
              setDraft({ ...draft, content: e.target.value });
              setError('');
            }}
            placeholder="空行分段，段内换行保留…"
            className={TEXTAREA_CLASS}
          />
        </label>

        <div>
          <span className={LABEL_CLASS}>可见范围</span>
          <Segmented
            value={draft.scope}
            onChange={(v) => setDraft({ ...draft, scope: v })}
            options={SCOPE_OPTIONS}
            className="mb-2"
          />
          {draft.scope !== 'class' && (
            <select
              value={draft.scopeTarget}
              onChange={(e) => setDraft({ ...draft, scopeTarget: e.target.value })}
              className={FIELD_CLASS}
            >
              {targetOptions.map((v) => (
                <option key={v} value={v}>
                  {targetLabel(v)}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={LABEL_CLASS}>发布时间</span>
            <input
              type="datetime-local"
              value={draft.publishAt}
              onChange={(e) => setDraft({ ...draft, publishAt: e.target.value })}
              className={FIELD_CLASS}
            />
            <p className="mt-1 text-tiny text-faint">晚于当前时间将作为「定时发布」</p>
          </label>
          <div className="flex items-end">
            <div className="flex w-full items-center justify-between rounded-field border border-line bg-surface2 px-3 py-2">
              <div>
                <p className="text-subhead text-ink">置顶</p>
                <p className="text-tiny text-faint">置顶公告排在列表最前</p>
              </div>
              <Switch checked={draft.pinned} onChange={(v) => setDraft({ ...draft, pinned: v })} label="置顶" />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-field border border-line bg-surface2 px-3 py-2">
          <div>
            <p className="text-subhead text-ink">需要回执</p>
            <p className="text-tiny text-faint">开启后可统计已读 / 未读并一键催读</p>
          </div>
          <Switch
            checked={draft.needReceipt}
            onChange={(v) => setDraft({ ...draft, needReceipt: v })}
            label="需要回执"
          />
        </div>

        <div>
          <span className={LABEL_CLASS}>附件</span>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => handleFile(e.target.files)}
          />
          {draft.attachments.length === 0 ? (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-field border border-dashed border-line bg-surface2 py-3 text-footnote text-muted transition-colors hover:border-accent hover:text-accent"
            >
              <Paperclip size={14} /> 添加附件（演示：仅记录文件名）
            </button>
          ) : (
            <div className="grid gap-1.5">
              {draft.attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between rounded-field border border-line bg-surface2 px-3 py-2"
                >
                  <span className="flex items-center gap-2 text-subhead text-ink">
                    <FileText size={14} className="text-accent" />
                    {att.name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, attachments: draft.attachments.filter((a) => a.id !== att.id) })
                    }
                    aria-label="移除附件"
                    className="text-faint transition-colors hover:text-danger"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-1 text-footnote text-accent hover:underline"
              >
                + 继续添加
              </button>
            </div>
          )}
        </div>

        {error && <p className="text-footnote text-danger">{error}</p>}
      </div>
    </Modal>
  );
}
