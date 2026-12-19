import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** 成绩明细：落在本页自己的数据层，随班级快照同步到班长配置的数据仓库，不进入代码仓库 */
export interface GradeRow {
  studentId: string;
  studentNo: string;
  name: string;
  scores: Record<string, number>;
}

export interface GradeExam {
  id: string;
  term: string;
  exam: string;
  subjects: string[];
  source: string;
  importedAt: string;
  rows: GradeRow[];
}

export interface UnmatchedRow {
  studentNo: string;
  name: string;
}

/** 科目重命名映射：把旧科目名下的分数迁到新科目名 */
export interface SubjectRename {
  from: string;
  to: string;
}

export interface GradeExamPatch {
  term?: string;
  exam?: string;
  subjects?: string[];
  renames?: SubjectRename[];
}

interface GradesState {
  exams: GradeExam[];
  /** 返回新场次的 id，便于导入后直接定位到该场 */
  addExam: (exam: Omit<GradeExam, 'id' | 'importedAt'>) => string;
  /** 修改考试名称、学期与科目；科目被改名时分数跟着迁移，被删除时对应分数一并移除 */
  updateExam: (id: string, patch: GradeExamPatch) => void;
  removeExam: (id: string) => void;
}

/** 中学常用科目，仅作为快捷预设，科目本身不再受此列表限制 */
export const GRADE_SUBJECTS = ['语文', '数学', '英语', '物理', '化学'];
/** 大学常用科目预设 */
export const UNIVERSITY_SUBJECTS = ['高等数学', '大学物理', '大学英语', '程序设计'];
export const DEFAULT_TERM = '2026-2027 第一学期';

/** 及格线 */
export const PASS_LINE = 60;

/** 分数分布区间 */
export const DIST_BUCKETS = [
  { label: '60 以下', min: 0, max: 59.999 },
  { label: '60-69', min: 60, max: 69.999 },
  { label: '70-79', min: 70, max: 79.999 },
  { label: '80-89', min: 80, max: 89.999 },
  { label: '90-100', min: 90, max: 100 },
];

const uid = () => `exam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

/** 去空、去重，保证科目列表可直接用于统计 */
function cleanSubjects(list: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  list.forEach((item) => {
    const name = item.trim();
    if (!name || seen.has(name)) return;
    seen.add(name);
    result.push(name);
  });
  return result;
}

/** 按新科目列表重建每行分数：改名走映射，删除的科目不再保留 */
export function remapScores(
  rows: GradeRow[],
  subjects: string[],
  renames: SubjectRename[] = [],
): GradeRow[] {
  return rows.map((row) => {
    const scores: Record<string, number> = {};
    subjects.forEach((subject) => {
      const source = renames.find((item) => item.to === subject)?.from ?? subject;
      const value = row.scores[source] ?? row.scores[subject];
      if (typeof value === 'number') scores[subject] = value;
    });
    return { ...row, scores };
  });
}

export const useGradesStore = create<GradesState>()(
  persist(
    (set) => ({
      exams: [],
      addExam: (exam) => {
        const id = uid();
        set((state) => {
          // 同一学期、同一场考试重复导入时覆盖，避免出现重复序列
          const rest = state.exams.filter((item) => !(item.term === exam.term && item.exam === exam.exam));
          return { exams: [{ ...exam, id, importedAt: new Date().toISOString() }, ...rest] };
        });
        return id;
      },
      updateExam: (id, patch) =>
        set((state) => ({
          exams: state.exams.map((exam) => {
            if (exam.id !== id) return exam;
            const subjects = patch.subjects ? cleanSubjects(patch.subjects) : exam.subjects;
            const rows = patch.subjects ? remapScores(exam.rows, subjects, patch.renames) : exam.rows;
            return {
              ...exam,
              term: patch.term?.trim() || exam.term,
              exam: patch.exam?.trim() || exam.exam,
              subjects,
              rows,
            };
          }),
        })),
      removeExam: (id) => set((state) => ({ exams: state.exams.filter((item) => item.id !== id) })),
    }),
    {
      name: 'classcontrol.grades.v2',
      version: 1,
      // 结构未变：直通迁移，避免 zustand 因缺少 migrate 丢弃旧数据
      migrate: (state) => state as never,
    },
  ),
);
