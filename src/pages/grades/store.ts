import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** 成绩明细：只落在本页自己的数据层，不进入 src/store，也不进 Git 同步范围 */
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

interface GradesState {
  exams: GradeExam[];
  addExam: (exam: Omit<GradeExam, 'id' | 'importedAt'>) => void;
  removeExam: (id: string) => void;
}

export const GRADE_SUBJECTS = ['语文', '数学', '英语', '物理', '化学'];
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

export const useGradesStore = create<GradesState>()(
  persist(
    (set) => ({
      exams: [],
      addExam: (exam) =>
        set((state) => {
          // 同一学期、同一场考试重复导入时覆盖，避免出现重复序列
          const rest = state.exams.filter((item) => !(item.term === exam.term && item.exam === exam.exam));
          return { exams: [{ ...exam, id: uid(), importedAt: new Date().toISOString() }, ...rest] };
        }),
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
