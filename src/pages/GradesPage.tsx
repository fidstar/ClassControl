import { Download, FileSpreadsheet, GraduationCap, SlidersHorizontal, Sparkles, Trash2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Button, Card, Chip, EmptyState, PageHeader, StatBlock } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { can, canEdit } from '@/core/permissions';
import { rosterStudentId } from '@/core/roster';
import { AiAssistButton } from '@/pages/ai/AiDrawer';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { DistributionChart, SubjectAvgBars, TermTrend } from './grades/charts';
import { ExamSettingsModal } from './grades/ExamSettingsModal';
import {
  SubjectEditor,
  draftNames,
  draftRenames,
  draftsFromSubjects,
  validateDrafts,
  type SubjectDraft,
} from './grades/SubjectEditor';
import {
  DIST_BUCKETS,
  PASS_LINE,
  remapScores,
  useGradesStore,
  type GradeExam,
  type GradeExamPatch,
  type GradeRow,
  type UnmatchedRow,
} from './grades/store';

interface InvalidScore {
  studentNo: string;
  name: string;
  subject: string;
  value: number;
}

interface PreviewExam {
  fileName: string;
  drafts: SubjectDraft[];
  rows: GradeRow[];
  unmatched: UnmatchedRow[];
  invalid: InvalidScore[];
}

interface WatchItem {
  name: string;
  average: number;
  weakestSubject: string;
  weakestScore: number;
}

interface Diagnosis {
  summary: string;
  bullet: string[];
  watch: WatchItem[];
}

function numeric(value: unknown): number | null {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

function rowAverage(exam: GradeExam, row: GradeRow): number | null {
  const values = exam.subjects
    .map((subject) => row.scores[subject])
    .filter((value): value is number => typeof value === 'number');
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function scoredCount(exam: GradeExam): number {
  return exam.rows.filter((row) =>
    exam.subjects.some((subject) => typeof row.scores[subject] === 'number'),
  ).length;
}

function examAverage(exam: GradeExam): number {
  const values = exam.rows.flatMap((row) =>
    exam.subjects.map((subject) => row.scores[subject]),
  ).filter((value): value is number => typeof value === 'number');
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function subjectStatsOf(exam: GradeExam) {
  return exam.subjects.map((subject) => {
    const values = exam.rows
      .map((row) => row.scores[subject])
      .filter((value): value is number => typeof value === 'number');
    const passed = values.filter((value) => value >= PASS_LINE).length;
    return {
      subject,
      count: values.length,
      average: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0,
      passRate: values.length ? (passed / values.length) * 100 : 0,
      max: values.length ? Math.max(...values) : 0,
      min: values.length ? Math.min(...values) : 0,
    };
  });
}

function buildDiagnosis(exam: GradeExam): Diagnosis {
  const stats = subjectStatsOf(exam);
  const average = examAverage(exam);
  const total = stats.reduce((sum, item) => sum + item.count, 0);
  const passed = stats.reduce((sum, item) => sum + (item.count * item.passRate) / 100, 0);
  const passRate = total ? (passed / total) * 100 : 0;
  const sortedByAvg = [...stats].sort((a, b) => b.average - a.average);
  const strongest = sortedByAvg[0];
  const weakest = sortedByAvg[sortedByAvg.length - 1];

  const watch: WatchItem[] = exam.rows
    .filter((row) => exam.subjects.some((subject) => typeof row.scores[subject] === 'number'))
    .map((row) => {
      const values = exam.subjects
        .map((subject) => ({ subject, score: row.scores[subject] }))
        .filter((item): item is { subject: string; score: number } => typeof item.score === 'number');
      const lowest = values.reduce(
        (acc, item) => (item.score < acc.score ? item : acc),
        values[0] ?? { subject: '—', score: 100 },
      );
      return {
        name: row.name,
        average: rowAverage(exam, row) ?? 0,
        weakestSubject: lowest.subject,
        weakestScore: lowest.score,
      };
    })
    .filter((item) => item.average < 65 || item.weakestScore < PASS_LINE)
    .sort((a, b) => a.average - b.average)
    .slice(0, 8);

  return {
    summary: `「${exam.exam}」班级均分 ${average.toFixed(1)}，及格率 ${passRate.toFixed(1)}%。优势科目 ${strongest?.subject ?? '—'}（${(strongest?.average ?? 0).toFixed(1)}），薄弱科目 ${weakest?.subject ?? '—'}（${(weakest?.average ?? 0).toFixed(1)}）。`,
    bullet: [
      `优势科目与薄弱科目均分差距 ${((strongest?.average ?? 0) - (weakest?.average ?? 0)).toFixed(1)} 分，${(strongest?.average ?? 0) - (weakest?.average ?? 0) > 10 ? '建议把薄弱科目的讲评与错题整理排进下周班级日程' : '整体较均衡，保持当前教学节奏即可'}。`,
      `需关注 ${watch.length} 人：均分低于 65 或单科低于 ${PASS_LINE} 分，建议由学委逐一核对缺课与作业情况，不公开排名。`,
      '本诊断由本地规则生成（未接入 AI 模型），结论只用于班级教学安排，不作为个人评价依据。',
    ],
    watch,
  };
}

export function GradesPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const pushAudit = useAppStore((s) => s.pushAudit);
  const toast = useToastStore((s) => s.push);
  const exams = useGradesStore((s) => s.exams);
  const addExam = useGradesStore((s) => s.addExam);
  const updateExam = useGradesStore((s) => s.updateExam);
  const removeExam = useGradesStore((s) => s.removeExam);

  const students = useDataStore((s) => s.students);
  const [term, setTerm] = useState('2026-2027 第一学期');
  const [examName, setExamName] = useState('期末考试');
  const [selectedId, setSelectedId] = useState('');
  const [preview, setPreview] = useState<PreviewExam | null>(null);
  const [pendingDelete, setPendingDelete] = useState<GradeExam | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsExamId, setSettingsExamId] = useState('');
  const [parsing, setParsing] = useState(false);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const editable = canEdit('grades', currentRole);
  const canDiagnose = can('grades', currentRole, 'create');
  const canExport = can('grades', currentRole, 'export');
  const isPersonal = currentRole === 'member';

  const sortedExams = useMemo(
    () => [...exams].sort((a, b) => b.importedAt.localeCompare(a.importedAt)),
    [exams],
  );
  const selected = sortedExams.find((exam) => exam.id === selectedId) ?? sortedExams[0];
  const examOptions = useMemo(
    () => sortedExams.map((exam) => ({ value: exam.id, label: `${exam.exam} · ${exam.term}` })),
    [sortedExams],
  );

  // 个人视角只列出本人有成绩的场次，避免切到空场次
  const me = useMemo(() => students.find((student) => student.id === rosterStudentId('member')), [students]);
  const myExams = useMemo(
    () => (me ? sortedExams.filter((exam) => exam.rows.some((row) => row.studentId === me.id)) : []),
    [sortedExams, me],
  );
  const personalExam = myExams.find((exam) => exam.id === selectedId) ?? myExams[0];

  const stats = useMemo(() => {
    if (!selected) return null;
    const subjectStats = subjectStatsOf(selected);
    const classAverage = subjectStats.length
      ? subjectStats.reduce((sum, item) => sum + item.average, 0) / subjectStats.length
      : 0;
    const total = subjectStats.reduce((sum, item) => sum + item.count, 0);
    const passed = subjectStats.reduce((sum, item) => sum + (item.count * item.passRate) / 100, 0);
    const passRate = total ? (passed / total) * 100 : 0;
    const scoredRows = selected.rows.filter((row) =>
      selected.subjects.some((subject) => typeof row.scores[subject] === 'number'),
    );
    const buckets = DIST_BUCKETS.map((bucket) => ({
      label: bucket.label,
      count: scoredRows.filter((row) => {
        const average = rowAverage(selected, row) ?? 0;
        return average >= bucket.min && average <= bucket.max;
      }).length,
    }));
    const trend = [...exams]
      .sort((a, b) => a.importedAt.localeCompare(b.importedAt))
      .map((exam) => ({ label: exam.exam, value: examAverage(exam) }));
    return { subjectStats, classAverage, passRate, buckets, trend, count: scoredRows.length };
  }, [selected, exams]);

  const personal = useMemo(() => {
    if (!personalExam || !me) return null;
    const row = personalExam.rows.find((item) => item.studentId === me.id);
    if (!row) return null;
    return {
      exam: personalExam,
      name: me.name,
      items: personalExam.subjects.map((subject) => {
        const mine = row.scores[subject];
        const values = personalExam.rows
          .map((item) => item.scores[subject])
          .filter((value): value is number => typeof value === 'number');
        const classAvg = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
        return {
          subject,
          mine: typeof mine === 'number' ? mine : null,
          classAvg,
          diff: typeof mine === 'number' ? mine - classAvg : null,
        };
      }),
      average: rowAverage(personalExam, row),
    };
  }, [personalExam, me]);
  const handleFile = async (file: File) => {
    setParsing(true);
    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const book = XLSX.read(buffer, { type: 'array' });
      const sheet = book.Sheets[book.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true }) as unknown as unknown[][];
      if (!raw.length) throw new Error('工作表为空');

      const header = (raw[0] ?? []).map((cell) => String(cell ?? '').trim());
      const noCol = header.findIndex((cell) => /学号/.test(cell));
      const nameCol = header.findIndex((cell) => /姓名|名字/.test(cell));
      if (noCol < 0) throw new Error('未找到「学号」列，请检查表头');

      const subjectCols = header
        .map((cell, index) => ({ subject: cell, index }))
        .filter(
          (item) =>
            item.index !== noCol &&
            item.index !== nameCol &&
            Boolean(item.subject) &&
            !/班级|序号|备注|总分|排名/.test(item.subject),
        );
      if (!subjectCols.length) throw new Error('未找到科目列（如 语文 / 数学 / 英语）');

      const rows: GradeRow[] = [];
      const unmatched: UnmatchedRow[] = [];
      const invalid: InvalidScore[] = [];
      raw.slice(1).forEach((line) => {
        const studentNo = String(line?.[noCol] ?? '').trim();
        if (!studentNo) return;
        const student = students.find((item) => item.studentNo === studentNo);
        if (!student) {
          unmatched.push({ studentNo, name: String(line?.[nameCol] ?? '').trim() });
          return;
        }
        const scores: Record<string, number> = {};
        subjectCols.forEach(({ subject, index }) => {
          const value = numeric(line?.[index]);
          if (value == null) return;
          if (value < 0 || value > 100) {
            invalid.push({ studentNo, name: student.name, subject, value });
            return;
          }
          scores[subject] = value;
        });
        rows.push({ studentId: student.id, studentNo, name: student.name, scores });
      });

      if (!rows.length) throw new Error('没有匹配到本班学号，请先核对名册');
      const subjectNames = Array.from(new Set(subjectCols.map((item) => item.subject)));
      setPreview({
        fileName: file.name,
        drafts: draftsFromSubjects(subjectNames),
        rows,
        unmatched,
        invalid,
      });
    } catch (error) {
      toast('解析失败', { tone: 'danger', desc: (error as Error).message });
    } finally {
      setParsing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const confirmImport = () => {
    if (!preview) return;
    const cleanTerm = term.trim();
    const cleanExam = examName.trim();
    if (!cleanTerm || !cleanExam) {
      toast('请先填写学期与考试场次', {
        tone: 'warn',
        desc: '两者共同标识一场考试，留空会让多次导入互相覆盖',
      });
      return;
    }
    const subjectError = validateDrafts(preview.drafts);
    if (subjectError) {
      toast('科目设置有误', { tone: 'warn', desc: subjectError });
      return;
    }
    const subjects = draftNames(preview.drafts);
    const rows = remapScores(preview.rows, subjects, draftRenames(preview.drafts));
    const id = addExam({
      term: cleanTerm,
      exam: cleanExam,
      subjects,
      source: preview.fileName,
      rows,
    });
    pushAudit({
      actor: '学习委员',
      action: '导入成绩',
      target: `${cleanTerm} ${cleanExam}`,
      scope: `全班 ${preview.rows.length} 人`,
      result: 'ok',
    });
    toast('成绩已入库', {
      tone: 'ok',
      desc: `匹配 ${preview.rows.length} 人，${preview.unmatched.length} 行未匹配${
        preview.invalid.length ? `，${preview.invalid.length} 个越界值已跳过` : ''
      }`,
    });
    setPreview(null);
    setSelectedId(id);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    removeExam(pendingDelete.id);
    pushAudit({
      actor: '学习委员',
      action: '删除成绩场次',
      target: `${pendingDelete.term} ${pendingDelete.exam}`,
      scope: '全班',
      result: 'ok',
    });
    toast('已删除该场成绩', { tone: 'warn' });
    setPendingDelete(null);
    setSelectedId('');
  };

  const openExamSettings = (examId?: string) => {
    const target = examId || selected?.id;
    if (!target) return;
    setSettingsExamId(target);
    setSettingsOpen(true);
  };

  const saveExamSettings = (exam: GradeExam, patch: Required<GradeExamPatch>) => {
    updateExam(exam.id, patch);
    pushAudit({
      actor: '学习委员',
      action: '修改考试设置',
      target: `${patch.term} ${patch.exam}`,
      scope: `${patch.subjects.length} 个科目`,
      result: 'ok',
    });
    toast('考试设置已保存', {
      tone: 'ok',
      desc: `${patch.exam} · ${patch.term}，统计已按 ${patch.subjects.length} 个科目重算`,
    });
    setSettingsOpen(false);
    setSelectedId(exam.id);
  };

  const deleteExamFromSettings = (exam: GradeExam) => {
    setSettingsOpen(false);
    setPendingDelete(exam);
  };

  const exportCsv = () => {
    if (!selected) return;
    const header = ['学号', '姓名', ...selected.subjects];
    const lines = selected.rows.map((row) =>
      [row.studentNo, row.name, ...selected.subjects.map((subject) => row.scores[subject] ?? '')].join(','),
    );
    const blob = new Blob([`\ufeff${[header.join(','), ...lines].join('\r\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selected.term}-${selected.exam}-成绩.csv`;
    link.click();
    URL.revokeObjectURL(url);
    pushAudit({
      actor: '学习委员',
      action: '导出成绩',
      target: `${selected.term} ${selected.exam}`,
      scope: `全班 ${selected.rows.length} 人`,
      result: 'ok',
    });
    toast('已导出 CSV', { tone: 'ok', desc: '成绩明细不会进入 Git 同步' });
  };

  const roleChip = isPersonal ? (
    <Chip tone="muted">仅本人可见</Chip>
  ) : (
    <Chip tone={editable ? 'ok' : 'muted'}>{editable ? '全权 · 可导入导出' : '只读 · 全班视图'}</Chip>
  );

  if (isPersonal) {
    return (
      <div className="animate-rise">
        <PageHeader
          eyebrow="SECTION 05 · 数据"
          title="成绩中心"
          desc="个人视角只展示本人成绩与班级均值，看不到任何其他同学的成绩明细。"
          actions={roleChip}
        />
        {myExams.length > 0 && (
          <Card className="mb-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="block w-[280px] max-w-full">
                <span className="mb-1 block text-footnote text-muted">查看场次</span>
                <Select
                  value={personalExam?.id ?? ''}
                  options={myExams.map((exam) => ({ value: exam.id, label: `${exam.exam} · ${exam.term}` }))}
                  onChange={setSelectedId}
                  ariaLabel="选择查看的考试场次"
                />
              </div>
              <p className="pb-2 text-tiny text-faint">共 {myExams.length} 场有你本人的成绩记录</p>
            </div>
          </Card>
        )}
        {!personal ? (
          <Card>
            <EmptyState
              icon={<GraduationCap size={20} />}
              title="暂无你的成绩记录"
              desc="学习委员导入成绩后，这里只显示你本人的科目分数与班级均分对照；已导入的历史场次会出现在上方场次选择里。"
            />
          </Card>
        ) : (
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              <StatBlock
                label="我的均分"
                value={personal.average == null ? '—' : personal.average.toFixed(1)}
                unit="分"
                hint={personal.exam.exam}
              />
              <StatBlock
                label="最高科目"
                value={
                  personal.items.length
                    ? personal.items.reduce((acc, item) => ((item.mine ?? 0) > (acc.mine ?? 0) ? item : acc))
                        .subject
                    : '—'
                }
                hint="按本人得分"
              />
              <StatBlock label="参考场次" value={myExams.length} unit="场" hint="含本人成绩的场次" />
            </div>
            <Card padded={false}>
              <div className="px-5 pb-2 pt-4">
                <h2 className="text-headline text-ink">{personal.exam.exam} · 本人成绩</h2>
                <p className="mt-0.5 text-footnote text-muted">{personal.exam.term} · 仅本人可见</p>
              </div>
              <table className="w-full text-footnote">
                <thead className="bg-surface2 text-tiny text-faint">
                  <tr>
                    <th className="px-5 py-2 text-left font-normal">科目</th>
                    <th className="px-2 py-2 text-right font-normal">本人</th>
                    <th className="px-2 py-2 text-right font-normal">班级均分</th>
                    <th className="px-5 py-2 text-right font-normal">差值</th>
                  </tr>
                </thead>
                <tbody>
                  {personal.items.length === 0 && (
                    <tr className="border-t border-line">
                      <td colSpan={4} className="px-5 py-6 text-center text-footnote text-faint">
                        这场考试暂无科目，待学习委员在「考试设置」中补充。
                      </td>
                    </tr>
                  )}
                  {personal.items.map((item) => (
                    <tr key={item.subject} className="border-t border-line">
                      <td className="px-5 py-2.5 text-ink">{item.subject}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-ink">{item.mine ?? '—'}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-muted">
                        {item.classAvg.toFixed(1)}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        {item.diff == null ? (
                          <span className="text-faint">—</span>
                        ) : (
                          <Chip tone={item.diff >= 0 ? 'ok' : 'danger'}>
                            {item.diff >= 0 ? '+' : ''}
                            {item.diff.toFixed(1)}
                          </Chip>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <p className="text-tiny leading-relaxed text-faint">
              个人视角不展示排名与其他同学成绩；如对分数有疑问，请联系学习委员核对原始登分表。
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 数据"
        title="成绩中心"
        desc="导入成绩后生成班级分布、科目均分与趋势。"
        actions={
          <>
            <AiAssistButton module="grades" />
            {canExport && selected && (
              <Button size="sm" variant="ghost" onClick={exportCsv}>
                <Download size={14} /> 导出 CSV
              </Button>
            )}
            {roleChip}
          </>
        }
      />

      <Card className="mb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-end gap-3">
            <div className="block w-[280px] max-w-full">
              <span className="mb-1 block text-footnote text-muted">查看场次</span>
              {sortedExams.length ? (
                <Select
                  value={selected?.id ?? ''}
                  options={examOptions}
                  onChange={setSelectedId}
                  ariaLabel="选择查看的考试场次"
                />
              ) : (
                <p className="flex h-[42px] items-center rounded-field border border-dashed border-line px-3 text-footnote text-faint">
                  还没有考试场次
                </p>
              )}
            </div>
            {selected && (
              <div className="flex flex-wrap items-center gap-1.5 pb-2.5">
                <Chip tone="muted">{selected.term}</Chip>
                <Chip tone="accent">{selected.subjects.length} 科</Chip>
                <Chip tone="muted">{scoredCount(selected)} 人</Chip>
                <span className="text-tiny text-faint">
                  导入于 {new Date(selected.importedAt).toLocaleDateString('zh-CN')}
                </span>
              </div>
            )}
          </div>
          {editable && (
            <Button size="sm" variant="ghost" disabled={!selected} onClick={() => openExamSettings()}>
              <SlidersHorizontal size={14} /> 考试设置
            </Button>
          )}
        </div>
      </Card>

      {editable && (
        <Card className="mb-4">
          <h2 className="mb-3 text-headline text-ink">导入成绩</h2>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="mb-1 block text-footnote text-muted">学期</span>
              <input
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                className="h-[40px] w-[190px] rounded-field border border-line bg-surface2 px-3 text-subhead outline-none focus:border-accent focus:bg-surface"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-footnote text-muted">考试场次</span>
              <input
                value={examName}
                onChange={(event) => setExamName(event.target.value)}
                className="h-[40px] w-[150px] rounded-field border border-line bg-surface2 px-3 text-subhead outline-none focus:border-accent focus:bg-surface"
              />
            </label>
            <div>
              <span className="mb-1 block text-footnote text-muted">成绩文件</span>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
              <Button size="sm" variant="ghost" disabled={parsing} onClick={() => fileRef.current?.click()}>
                <FileSpreadsheet size={14} /> {parsing ? '解析中…' : '选择 Excel / CSV'}
              </Button>
            </div>
            <p className="text-tiny leading-relaxed text-faint">
              表头需包含「学号」；其余数值列视为科目（如 语文 / 数学 / 英语）。学号不在名册中的行会单独列出。
            </p>
          </div>
        </Card>
      )}

      {!selected || !stats ? (
        <Card>
          <EmptyState
            icon={<GraduationCap size={20} />}
            title="还没有成绩数据"
            desc="学习委员导入第一场考试成绩后，这里会生成班级分布、科目均分与及格率。"
          />
        </Card>
      ) : (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatBlock label="参考人数" value={stats.count} unit="人" hint="至少一科有成绩" />
            <StatBlock label="班级均分" value={stats.classAverage.toFixed(1)} unit="分" hint={selected.term} />
            <StatBlock
              label="及格率"
              value={stats.passRate.toFixed(1)}
              unit="%"
              tone={stats.passRate >= 90 ? 'ok' : stats.passRate >= 75 ? 'default' : 'danger'}
              hint={`及格线 ${PASS_LINE} 分`}
            />
            <StatBlock label="科目数" value={selected.subjects.length} unit="科" hint="可在考试设置中增删改" />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
            <Card>
              <h2 className="text-headline text-ink">班级分数分布</h2>
              <p className="mt-0.5 text-footnote text-muted">按每位同学的科目均分归档，红色为不及格区间</p>
              <div className="mt-3">
                <DistributionChart buckets={stats.buckets} />
              </div>
            </Card>
            <Card>
              <h2 className="text-headline text-ink">科目均分与及格率</h2>
              <p className="mt-0.5 text-footnote text-muted">{selected.exam} · {selected.subjects.length} 个科目</p>
              <div className="mt-4">
                <SubjectAvgBars items={stats.subjectStats} />
              </div>
            </Card>
          </div>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-headline text-ink">学期均分趋势</h2>
                <p className="mt-0.5 text-footnote text-muted">每次导入形成序列上的一个点，用于看整体走势</p>
              </div>
              <span className="text-tiny text-faint">{exams.length} 场</span>
            </div>
            <div className="mt-3">
              <TermTrend points={stats.trend} />
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <Card padded={false}>
              <div className="flex items-center justify-between px-5 pb-2 pt-4">
                <h2 className="text-headline text-ink">科目明细</h2>
                <span className="text-tiny text-faint">{scoredCount(selected)} 人</span>
              </div>
              <table className="w-full text-footnote">
                <thead className="bg-surface2 text-tiny text-faint">
                  <tr>
                    <th className="px-5 py-2 text-left font-normal">科目</th>
                    <th className="px-2 py-2 text-right font-normal">均分</th>
                    <th className="px-2 py-2 text-right font-normal">最高</th>
                    <th className="px-2 py-2 text-right font-normal">最低</th>
                    <th className="px-5 py-2 text-right font-normal">及格率</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.subjectStats.length === 0 && (
                    <tr className="border-t border-line">
                      <td colSpan={5} className="px-5 py-6 text-center text-footnote text-faint">
                        该场考试还没有科目，可在「考试设置」中添加。
                      </td>
                    </tr>
                  )}
                  {stats.subjectStats.map((item) => (
                    <tr key={item.subject} className="border-t border-line">
                      <td className="px-5 py-2.5 text-ink">{item.subject}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-ink">
                        {item.count ? item.average.toFixed(1) : '—'}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-muted">
                        {item.count ? item.max : '—'}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-muted">
                        {item.count ? item.min : '—'}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        {item.count ? (
                          <Chip tone={item.passRate >= 90 ? 'ok' : item.passRate >= 75 ? 'accent' : 'danger'}>
                            {item.passRate.toFixed(0)}%
                          </Chip>
                        ) : (
                          <span className="text-tiny text-faint">暂无成绩</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <div className="grid gap-4">
              <Card>
                <div className="flex items-center justify-between">
                  <h2 className="text-headline text-ink">考试场次</h2>
                  <span className="text-tiny text-faint">{exams.length} 场</span>
                </div>
                <div className="mt-3 grid gap-2">
                  {sortedExams.map((exam) => (
                    <div
                      key={exam.id}
                      className={`flex items-center gap-2.5 rounded-panel border px-3 py-2.5 transition-colors ${
                        exam.id === selected.id
                          ? 'border-accent bg-accentSoft'
                          : 'border-line bg-surface2'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(exam.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-footnote text-ink">{exam.exam}</p>
                        <p className="truncate text-tiny text-faint">
                          {exam.term} · {scoredCount(exam)} 人 · {new Date(exam.importedAt).toLocaleDateString('zh-CN')}
                        </p>
                      </button>
                      {editable && (
                        <>
                          <button
                            type="button"
                            aria-label="编辑该场考试"
                            onClick={() => openExamSettings(exam.id)}
                            className="text-faint transition-colors hover:text-accent"
                          >
                            <SlidersHorizontal size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label="删除该场成绩"
                            onClick={() => setPendingDelete(exam)}
                            className="text-faint transition-colors hover:text-danger"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-tiny leading-relaxed text-faint">
                  成绩明细随班级数据保存在班长的 Gitee 私有仓库，不进入代码仓库。
                </p>
              </Card>

              <Card>
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-accent" />
                  <h2 className="text-headline text-ink">成绩诊断</h2>
                </div>
                {canDiagnose ? (
                  <>
                    <p className="mt-1 text-footnote text-muted">
                      输出整体诊断与需关注名单，不公开排名。当前为本地规则版本，接入 AI 模型后自动升级。
                    </p>
                    <Button
                      size="sm"
                      className="mt-3"
                      onClick={() => setDiagnosis(buildDiagnosis(selected))}
                    >
                      生成诊断
                    </Button>
                  </>
                ) : (
                  <p className="mt-1 text-footnote text-muted">
                    成绩诊断仅学习委员可触发；当前身份可查看分布、均分与及格率。
                  </p>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={`导入预览 · ${examName}`}
        desc="确认后写入成绩库，并刷新班级分布与学期趋势"
        width={600}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
              取消
            </Button>
            <Button size="sm" onClick={confirmImport}>
              确认导入
            </Button>
          </>
        }
      >
        {preview && (
          <div className="pb-2">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-panel bg-surface2 px-3 py-2">
                <p className="text-tiny text-faint">文件</p>
                <p className="truncate text-footnote text-ink">{preview.fileName}</p>
              </div>
              <div className="rounded-panel bg-surface2 px-3 py-2">
                <p className="text-tiny text-faint">匹配</p>
                <p className="text-footnote text-ok">{preview.rows.length} 人</p>
              </div>
              <div className="rounded-panel bg-surface2 px-3 py-2">
                <p className="text-tiny text-faint">未匹配</p>
                <p className="text-footnote text-danger">{preview.unmatched.length} 行</p>
              </div>
              <div className="rounded-panel bg-surface2 px-3 py-2">
                <p className="text-tiny text-faint">越界值</p>
                <p className="text-footnote text-danger">{preview.invalid.length} 个</p>
              </div>
            </div>
            <div className="mt-3 rounded-panel border border-line px-3 py-3">
              <SubjectEditor
                drafts={preview.drafts}
                onChange={(drafts) => setPreview((prev) => (prev ? { ...prev, drafts } : prev))}
              />
              <p className="mt-2 text-tiny leading-relaxed text-faint">
                科目由表头自动识别，可在这里改名、删除或补录；确认导入后统计只按保留的科目计算。
              </p>
            </div>
            {preview.unmatched.length > 0 && (
              <div className="mt-3 max-h-[180px] overflow-y-auto rounded-panel border border-line">
                <table className="w-full text-footnote">
                  <thead className="bg-surface2 text-tiny text-faint">
                    <tr>
                      <th className="px-3 py-1.5 text-left font-normal">学号</th>
                      <th className="px-3 py-1.5 text-left font-normal">姓名</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.unmatched.map((row) => (
                      <tr key={row.studentNo} className="border-t border-line">
                        <td className="px-3 py-1.5 text-ink">{row.studentNo}</td>
                        <td className="px-3 py-1.5 text-muted">{row.name || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {preview.invalid.length > 0 && (
              <div className="mt-3 max-h-[180px] overflow-y-auto rounded-panel border border-line">
                <table className="w-full text-footnote">
                  <thead className="bg-surface2 text-tiny text-faint">
                    <tr>
                      <th className="px-3 py-1.5 text-left font-normal">学号</th>
                      <th className="px-3 py-1.5 text-left font-normal">姓名</th>
                      <th className="px-3 py-1.5 text-left font-normal">科目</th>
                      <th className="px-3 py-1.5 text-left font-normal">原值</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.invalid.map((item) => (
                      <tr key={`${item.studentNo}-${item.subject}`} className="border-t border-line">
                        <td className="px-3 py-1.5 text-ink">{item.studentNo}</td>
                        <td className="px-3 py-1.5 text-muted">{item.name || '—'}</td>
                        <td className="px-3 py-1.5 text-muted">{item.subject}</td>
                        <td className="px-3 py-1.5 text-danger">{item.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-tiny leading-relaxed text-faint">
              未匹配行不会入库；如果学号写法不同（如多了前导 0），请先在名册中统一。
              分数超出 0–100 的格子同样不入库，会列在上方越界值里，请先核对原始表格。
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(diagnosis)}
        onClose={() => setDiagnosis(null)}
        title="成绩诊断 · 本地规则"
        desc={selected ? `${selected.term} · ${selected.exam}` : undefined}
        width={620}
        footer={
          <Button size="sm" variant="ghost" onClick={() => setDiagnosis(null)}>
            关闭
          </Button>
        }
      >
        {diagnosis && (
          <div className="pb-3">
            <p className="text-subhead leading-relaxed text-ink">{diagnosis.summary}</p>
            <ul className="mt-3 grid gap-2">
              {diagnosis.bullet.map((item) => (
                <li key={item} className="flex gap-2 text-footnote leading-relaxed text-muted">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-accent" />
                  {item}
                </li>
              ))}
            </ul>
            <h3 className="mt-4 text-headline text-ink">需关注名单（不公开排名）</h3>
            <div className="mt-2 grid gap-2">
              {diagnosis.watch.length === 0 ? (
                <p className="text-footnote text-muted">本场没有低于阈值的同学。</p>
              ) : (
                diagnosis.watch.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 rounded-panel bg-surface2 px-3 py-2"
                  >
                    <span className="text-footnote text-ink">{item.name}</span>
                    <span className="text-tiny text-muted">
                      均分 {item.average.toFixed(1)} · 最弱 {item.weakestSubject} {item.weakestScore}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>

      <ExamSettingsModal
        open={settingsOpen}
        exams={sortedExams}
        examId={settingsExamId}
        onClose={() => setSettingsOpen(false)}
        onSave={saveExamSettings}
        onDelete={deleteExamFromSettings}
      />

      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="删除这场成绩？"
        desc="删除后只能重新导入原始文件才能恢复"
        width={420}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setPendingDelete(null)}>
              取消
            </Button>
            <Button variant="danger" size="sm" onClick={confirmDelete}>
              删除
            </Button>
          </>
        }
      >
        {pendingDelete && (
          <p className="pb-2 text-footnote leading-relaxed text-muted">
            {pendingDelete.term} · {pendingDelete.exam}，其中 {scoredCount(pendingDelete)} 人有成绩。
            删除只影响班级数据文件，不影响代码仓库。
          </p>
        )}
      </Modal>
    </div>
  );
}
