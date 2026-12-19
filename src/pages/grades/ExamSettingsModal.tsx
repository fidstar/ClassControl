import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import type { GradeExam, GradeExamPatch } from './store';
import {
  SubjectEditor,
  draftNames,
  draftRenames,
  draftsFromSubjects,
  validateDrafts,
  type SubjectDraft,
} from './SubjectEditor';

interface ExamSettingsModalProps {
  open: boolean;
  exams: GradeExam[];
  /** 打开时默认编辑的场次 */
  examId: string;
  onClose: () => void;
  onSave: (exam: GradeExam, patch: Required<GradeExamPatch>) => void;
  onDelete: (exam: GradeExam) => void;
}

/** 考试设置：选择场次后修改名称、学期与科目，并可删除整场考试 */
export function ExamSettingsModal({
  open,
  exams,
  examId,
  onClose,
  onSave,
  onDelete,
}: ExamSettingsModalProps) {
  const [editingId, setEditingId] = useState(examId);
  const [term, setTerm] = useState('');
  const [name, setName] = useState('');
  const [drafts, setDrafts] = useState<SubjectDraft[]>([]);
  const [error, setError] = useState('');
  const [deleteArmed, setDeleteArmed] = useState(false);

  const current = exams.find((exam) => exam.id === editingId) ?? exams[0];

  // 每次打开都回到调用方指定的场次
  useEffect(() => {
    if (!open) return;
    setEditingId(examId);
  }, [open, examId]);

  // 切换场次（或保存后数据刷新）时用最新数据填充表单
  useEffect(() => {
    if (!open || !current) return;
    setTerm(current.term);
    setName(current.exam);
    setDrafts(draftsFromSubjects(current.subjects));
    setError('');
    setDeleteArmed(false);
  }, [open, current]);

  const submit = () => {
    if (!current) return;
    const cleanTerm = term.trim();
    const cleanName = name.trim();
    if (!cleanTerm || !cleanName) {
      setError('学期与考试名称都不能为空');
      return;
    }
    const subjectError = validateDrafts(drafts);
    if (subjectError) {
      setError(subjectError);
      return;
    }
    onSave(current, {
      term: cleanTerm,
      exam: cleanName,
      subjects: draftNames(drafts),
      renames: draftRenames(drafts),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="考试设置"
      desc="可管理每一场考试的名称、学期与科目，保存后统计按新科目重算"
      width={600}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button size="sm" onClick={submit} disabled={!current}>
            保存修改
          </Button>
        </>
      }
    >
      {!current ? (
        <p className="py-6 text-center text-footnote text-muted">
          还没有考试场次，先在页面上导入一份成绩文件，就可以在这里调整科目与名称了。
        </p>
      ) : (
        <div className="grid gap-4 pb-2">
          <div>
            <span className="mb-1 block text-footnote text-muted">选择场次</span>
            <div className="grid max-h-[150px] gap-1.5 overflow-y-auto pr-1">
              {exams.map((exam) => (
                <button
                  key={exam.id}
                  type="button"
                  onClick={() => setEditingId(exam.id)}
                  className={`rounded-panel border px-3 py-2 text-left transition-colors ${
                    exam.id === current.id
                      ? 'border-accent bg-accentSoft'
                      : 'border-line bg-surface2 hover:border-lineStrong'
                  }`}
                >
                  <p className="truncate text-footnote text-ink">{exam.exam}</p>
                  <p className="truncate text-tiny text-faint">
                    {exam.term} · {exam.rows.length} 人 · {exam.subjects.length} 科
                  </p>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-tiny text-faint">切换场次会放弃当前未保存的修改。</p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block min-w-0">
              <span className="mb-1 block text-footnote text-muted">考试名称</span>
              <input
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setError('');
                }}
                placeholder="例如：期末考试"
                className="h-[40px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none transition-colors focus:border-accent focus:bg-surface"
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block text-footnote text-muted">学期</span>
              <input
                value={term}
                onChange={(event) => {
                  setTerm(event.target.value);
                  setError('');
                }}
                placeholder="例如：2026-2027 第一学期"
                className="h-[40px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none transition-colors focus:border-accent focus:bg-surface"
              />
            </label>
          </div>

          <SubjectEditor drafts={drafts} onChange={setDrafts} />

          {error && <p className="text-footnote text-danger">{error}</p>}

          <div className="rounded-field border border-line bg-surface2 px-3 py-2.5">
            <p className="text-footnote text-ink">删除这场考试</p>
            <p className="mt-0.5 text-tiny leading-relaxed text-faint">
              该场成绩与对应统计会一起移除，只能重新导入原始文件恢复。
            </p>
            {deleteArmed ? (
              <div className="mt-2 flex items-center gap-2">
                <Button size="sm" variant="danger" onClick={() => onDelete(current)}>
                  确认删除
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDeleteArmed(false)}>
                  取消
                </Button>
              </div>
            ) : (
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => setDeleteArmed(true)}>
                <Trash2 size={14} /> 删除这场考试
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
