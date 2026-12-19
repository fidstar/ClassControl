import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/primitives';
import { GRADE_SUBJECTS, UNIVERSITY_SUBJECTS } from './store';

/** 科目草稿：保留原科目名，用来判断是否改名并迁移分数 */
export interface SubjectDraft {
  key: string;
  name: string;
  original?: string;
}

const draftKey = () => `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const PRESETS = [
  { label: '中学常用', subjects: GRADE_SUBJECTS },
  { label: '大学常用', subjects: UNIVERSITY_SUBJECTS },
];

export function draftsFromSubjects(subjects: string[]): SubjectDraft[] {
  return subjects.map((subject) => ({ key: draftKey(), name: subject, original: subject }));
}

export function draftNames(drafts: SubjectDraft[]): string[] {
  return drafts.map((draft) => draft.name.trim()).filter(Boolean);
}

export function draftRenames(drafts: SubjectDraft[]): { from: string; to: string }[] {
  return drafts.flatMap((draft) => {
    const name = draft.name.trim();
    if (!draft.original || !name || name === draft.original) return [];
    return [{ from: draft.original, to: name }];
  });
}

/** 保存前校验：至少保留一科，且不允许同名 */
export function validateDrafts(drafts: SubjectDraft[]): string | null {
  const names = draftNames(drafts);
  if (!names.length) return '至少保留一个科目';
  if (new Set(names).size !== names.length) return '科目名称重复，请先合并同名科目';
  return null;
}

/** 科目编辑器：手动增删改科目，内置中学 / 大学科目作为快捷预设 */
export function SubjectEditor({
  drafts,
  onChange,
}: {
  drafts: SubjectDraft[];
  onChange: (next: SubjectDraft[]) => void;
}) {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');

  const add = (name: string) => {
    const clean = name.trim();
    if (!clean) {
      setError('请输入科目名称');
      return;
    }
    if (drafts.some((draft) => draft.name.trim() === clean)) {
      setError(`「${clean}」已在科目列表中`);
      return;
    }
    onChange([...drafts, { key: draftKey(), name: clean }]);
    setInput('');
    setError('');
  };

  const rename = (key: string, name: string) => {
    setError('');
    onChange(drafts.map((draft) => (draft.key === key ? { ...draft, name } : draft)));
  };

  const remove = (key: string) => {
    setError('');
    onChange(drafts.filter((draft) => draft.key !== key));
  };

  return (
    <div className="grid gap-2.5">
      <div className="flex items-center justify-between">
        <span className="text-footnote text-muted">科目列表</span>
        <span className="text-tiny text-faint">{drafts.length} 科 · 可直接改名</span>
      </div>

      {drafts.length === 0 ? (
        <p className="rounded-field border border-dashed border-line bg-surface2 px-3 py-3 text-footnote text-faint">
          还没有科目，可从下方快捷预设选择或手动添加。
        </p>
      ) : (
        <div className="grid max-h-[190px] gap-1.5 overflow-y-auto pr-1">
          {drafts.map((draft) => (
            <div key={draft.key} className="flex items-center gap-2">
              <input
                value={draft.name}
                onChange={(event) => rename(draft.key, event.target.value)}
                aria-label={`科目 ${draft.name || '未命名'}`}
                placeholder="科目名称"
                className="h-9 min-w-0 flex-1 rounded-field border border-line bg-surface2 px-2.5 text-footnote text-ink outline-none transition-colors focus:border-accent focus:bg-surface"
              />
              <button
                type="button"
                aria-label={`删除科目 ${draft.name || '未命名'}`}
                onClick={() => remove(draft.key)}
                className="shrink-0 text-faint transition-colors hover:text-danger"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <input
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            setError('');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              add(input);
            }
          }}
          placeholder="新增科目，例如 高等数学"
          aria-label="新增科目名称"
          className="h-9 min-w-0 flex-1 rounded-field border border-line bg-surface2 px-2.5 text-footnote text-ink outline-none transition-colors focus:border-accent focus:bg-surface"
        />
        <Button size="sm" variant="ghost" onClick={() => add(input)}>
          <Plus size={14} /> 添加
        </Button>
      </div>

      <div className="grid gap-1.5">
        {PRESETS.map((preset) => (
          <div key={preset.label} className="flex flex-wrap items-center gap-1.5">
            <span className="text-tiny text-faint">{preset.label}</span>
            {preset.subjects.map((subject) => {
              const used = drafts.some((draft) => draft.name.trim() === subject);
              return (
                <button
                  key={`${preset.label}-${subject}`}
                  type="button"
                  disabled={used}
                  onClick={() => add(subject)}
                  className="rounded-pill border border-line bg-surface px-2.5 py-1 text-tiny text-muted transition-colors hover:border-lineStrong hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {subject}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {error && <p className="text-footnote text-danger">{error}</p>}
    </div>
  );
}
