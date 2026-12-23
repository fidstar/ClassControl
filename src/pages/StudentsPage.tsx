import { BedDouble, Check, Copy, Download, Search, Upload, Users, X } from 'lucide-react';
import clsx from 'clsx';
import { useMemo, useRef, useState } from 'react';
import { Button, Card, Chip, PageHeader, Segmented } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { RollcallPanel } from './students/RollcallPanel';
import { canEdit } from '@/core/permissions';
import { initialOf } from '@/core/roster';
import { ROLES, roleName } from '@/core/roles';
import { AiAssistButton } from '@/pages/ai/AiDrawer';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import type { RoleId, Student } from '@/types';

/** 名册模板固定列序：A 姓名 / B 性别 / C 学号 / D 职务 / E 寝室号 / F 联系电话 / G 籍贯 */
const ROSTER_COLUMNS = ['姓名', '性别', '学号', '职务', '寝室号', '联系电话', '籍贯'];

const COLUMN_RULES: { key: string; test: RegExp }[] = [
  { key: 'name', test: /姓名|名字/ },
  { key: 'gender', test: /性别/ },
  { key: 'studentNo', test: /学号|学籍号/ },
  { key: 'roles', test: /职务|职位|岗位|班委/ },
  { key: 'dorm', test: /寝室|宿舍/ },
  { key: 'phone', test: /电话|手机|联系方式/ },
  { key: 'hometown', test: /籍贯|生源地|家乡/ },
];

/** 职务简称 → 岗位 id（全称由 ROLES 自动匹配） */
const ROLE_ALIAS: Record<string, RoleId> = {
  班长: 'monitor',
  正班长: 'monitor',
  团支书: 'secretary',
  团支部书记: 'secretary',
  书记: 'secretary',
  学委: 'academic',
  学习: 'academic',
  心委: 'psych',
  心理: 'psych',
  公益: 'welfare',
  生活: 'life',
  文体: 'artsport',
  文委: 'artsport',
  体委: 'sports',
  体育: 'sports',
  宣委: 'publicity',
  宣传: 'publicity',
  组委: 'organize',
  组织: 'organize',
  女委: 'girls',
  女生: 'girls',
  寝室长: 'dormhead',
  舍长: 'dormhead',
  宿舍长: 'dormhead',
  就委: 'career',
  就业: 'career',
  权委: 'rights',
  权益: 'rights',
  纪委: 'discipline',
  纪检: 'discipline',
  劳委: 'labor',
  劳动: 'labor',
  安委: 'safety',
  安全: 'safety',
  网委: 'network',
  网络: 'network',
  实委: 'practice',
  实践: 'practice',
};

interface ParsedRoster {
  fileName: string;
  rows: Student[];
  skipped: number;
  duplicates: string[];
  roles: RoleId[];
}

type RosterView = 'all' | 'dorm' | 'committee' | 'male' | 'female';

const VIEW_OPTIONS: { value: RosterView; label: string }[] = [
  { value: 'all', label: '全班' },
  { value: 'dorm', label: '寝室' },
  { value: 'committee', label: '班委' },
  { value: 'male', label: '男生' },
  { value: 'female', label: '女生' },
];

/** 首字母只在「全班 / 男生 / 女生」下生效，寝室与班委按分组呈现 */
const ALPHA_VIEWS: RosterView[] = ['all', 'male', 'female'];

function parseRoles(text: string): RoleId[] {
  const parts = text
    .split(/[、,，/／;；\s]+/)
    .map((part) => part.replace(/[（）()]/g, '').trim())
    .filter(Boolean);
  const out: RoleId[] = [];
  parts.forEach((part) => {
    const hit = ROLES.find((role) => role.name === part || role.short === part);
    const id = hit?.id ?? ROLE_ALIAS[part];
    if (id && !out.includes(id)) out.push(id);
  });
  return out;
}

function cellText(value: unknown): string {
  return String(value ?? '').trim();
}

/* ---------------- 排序 / 检索 / 首字母分组 ---------------- */

function sortByNo(students: Student[]): Student[] {
  return [...students].sort((a, b) => a.studentNo.localeCompare(b.studentNo, undefined, { numeric: true }));
}

function groupByInitial(students: Student[]): { letter: string; students: Student[] }[] {
  const groups = new Map<string, Student[]>();
  students.forEach((student) => {
    const letter = initialOf(student.name);
    const list = groups.get(letter) ?? [];
    list.push(student);
    groups.set(letter, list);
  });
  return Array.from(groups.keys())
    .sort()
    .map((letter) => ({ letter, students: sortByNo(groups.get(letter) ?? []) }));
}

/** 姓名 / 完整学号 / 学号末两位数字 都能命中 */
function matchesKeyword(student: Student, keyword: string): boolean {
  const term = keyword.trim().toLowerCase();
  if (!term) return true;
  if (student.name.toLowerCase().includes(term)) return true;
  const no = student.studentNo.toLowerCase();
  if (no.includes(term)) return true;
  const short = no.slice(-2);
  if (/^\d+$/.test(term)) {
    const shortNum = parseInt(short, 10);
    const termNum = parseInt(term, 10);
    if (!Number.isNaN(shortNum) && !Number.isNaN(termNum) && shortNum === termNum) return true;
  }
  return false;
}

function isCommittee(student: Student): boolean {
  return student.roles.some((role) => role !== 'dormhead');
}

/* ---------------- 姓名卡片：左键置灰、右键 / 长按看详情 ---------------- */

function NameCard({
  student,
  selected,
  onToggle,
  onDetail,
}: {
  student: Student;
  selected: boolean;
  onToggle: () => void;
  onDetail: () => void;
}) {
  const pressTimer = useRef<number | undefined>(undefined);
  const longPressed = useRef(false);

  const startPress = () => {
    longPressed.current = false;
    pressTimer.current = window.setTimeout(() => {
      longPressed.current = true;
      onDetail();
    }, 550);
  };

  const endPress = () => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = undefined;
  };

  return (
    <div
      data-name-card
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${student.name}${selected ? '，已置灰' : ''}`}
      title="点击置灰 · 右键或长按查看详情"
      onClick={() => {
        if (longPressed.current) {
          longPressed.current = false;
          return;
        }
        onToggle();
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        endPress();
        onDetail();
      }}
      onPointerDown={startPress}
      onPointerUp={endPress}
      onPointerLeave={endPress}
      onPointerCancel={endPress}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onToggle();
        }
        if (event.key === 'ContextMenu') {
          onDetail();
        }
      }}
      className={clsx(
        'relative cursor-pointer select-none rounded-[22px] border p-3 shadow-sm transition-all duration-100 active:scale-[0.97]',
        selected
          ? 'border-lineStrong bg-[rgba(120,120,128,0.24)] text-muted shadow-inner'
          : 'border-line bg-surface hover:border-lineStrong hover:shadow-md',
      )}
    >
      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
        <p className={clsx('text-[17px] font-medium leading-tight', selected ? 'text-muted' : 'text-ink')}>
          {student.name}
        </p>
        {student.roles.map((role) => (
          <span
            key={role}
            className={clsx(
              'rounded-pill px-1.5 py-0.5 text-[10px] leading-none',
              selected ? 'bg-[rgba(120,120,128,0.24)] text-faint' : 'bg-accentSoft text-accent',
            )}
          >
            {roleName(role)}
          </span>
        ))}
      </div>

      <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-tiny text-faint">
        <span className="font-mono">#{student.studentNo.slice(-2)}</span>
        <span>{student.dorm}</span>
        <span>
          {student.gender === 'male' ? '♂' : '♀'} {student.gender === 'male' ? '男' : '女'}
        </span>
      </p>

      {selected && (
        <span className="absolute bottom-2 right-2 grid h-5 w-5 place-items-center rounded-full bg-[rgba(120,120,128,0.5)] text-white">
          <Check size={12} />
        </span>
      )}
    </div>
  );
}

export function StudentsPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const enabledRoles = useAppStore((s) => s.enabledRoles);
  const pushAudit = useAppStore((s) => s.pushAudit);
  const students = useDataStore((s) => s.students);
  const importRoster = useDataStore((s) => s.importRoster);
  const toast = useToastStore((s) => s.push);

  const [keyword, setKeyword] = useState('');
  const [tab, setTab] = useState<'roster' | 'rollcall'>('roster');
  const [view, setView] = useState<RosterView>('all');
  // 默认按学号顺序展示，首字母分组由用户主动开启，避免首次进入时误以为排序异常
  const [alpha, setAlpha] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [detail, setDetail] = useState<Student | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [preview, setPreview] = useState<ParsedRoster | null>(null);
  const [sampleOpen, setSampleOpen] = useState(false);
  const [parsing, setParsing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const editable = canEdit('students', currentRole);
  const alphaEnabled = ALPHA_VIEWS.includes(view);

  const visible = useMemo(() => {
    let base = students;
    if (view === 'male') base = students.filter((student) => student.gender === 'male');
    if (view === 'female') base = students.filter((student) => student.gender === 'female');
    if (view === 'committee') base = students.filter(isCommittee);
    return sortByNo(base.filter((student) => matchesKeyword(student, keyword)));
  }, [students, view, keyword]);

  const onDuty = students.filter((student) => student.roles.length > 0).length;
  const dormCount = new Set(students.map((student) => student.dorm)).size;
  const femaleCount = students.filter((student) => student.gender === 'female').length;

  const selectedVisible = visible.filter((student) => selected.has(student.id));
  const unselectedVisible = visible.filter((student) => !selected.has(student.id));
  const allVisibleSelected = visible.length > 0 && selectedVisible.length === visible.length;

  const toggleOne = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const setMany = (ids: string[], on: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => {
        if (on) next.add(id);
        else next.delete(id);
      });
      return next;
    });
  };

  const copyNames = async (list: Student[], desc: string) => {
    if (!list.length) {
      toast('没有可复制的名单', { tone: 'warn' });
      return;
    }
    try {
      await navigator.clipboard.writeText(sortByNo(list).map((student) => student.name).join('\n'));
      toast(`已复制 ${list.length} 人名单`, { tone: 'ok', desc });
      setExportOpen(false);
    } catch {
      toast('复制失败', { tone: 'warn', desc: '请手动选择文本复制' });
    }
  };

  /* ---------------- 名册导入 ---------------- */

  const handleFile = async (file: File) => {
    setParsing(true);
    try {
      const XLSX = await import('xlsx');
      const book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheet = book.Sheets[book.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false }) as unknown as unknown[][];
      if (!raw.length) throw new Error('工作表为空');

      const header = (raw[0] ?? []).map(cellText);
      const indexOf = (key: string) => {
        const rule = COLUMN_RULES.find((item) => item.key === key);
        return rule ? header.findIndex((cell) => rule.test.test(cell)) : -1;
      };
      const cols = {
        name: indexOf('name'),
        gender: indexOf('gender'),
        studentNo: indexOf('studentNo'),
        roles: indexOf('roles'),
        dorm: indexOf('dorm'),
        phone: indexOf('phone'),
        hometown: indexOf('hometown'),
      };
      if (cols.name < 0 || cols.studentNo < 0) {
        throw new Error('未找到「姓名」或「学号」列，请使用模板的 A–G 七列表头');
      }

      const rows: Student[] = [];
      const seen = new Set<string>();
      const duplicates: string[] = [];
      let skipped = 0;

      raw.slice(1).forEach((line) => {
        const name = cellText(line?.[cols.name]);
        const studentNo = cellText(line?.[cols.studentNo]);
        if (!name && !studentNo) return;
        if (!name || !studentNo) {
          skipped += 1;
          return;
        }
        if (seen.has(studentNo)) {
          duplicates.push(studentNo);
          return;
        }
        seen.add(studentNo);
        rows.push({
          id: `stu-${studentNo}`,
          name,
          gender: cellText(line?.[cols.gender]).includes('女') ? 'female' : 'male',
          studentNo,
          roles: cols.roles >= 0 ? parseRoles(cellText(line?.[cols.roles])) : [],
          dorm: (cols.dorm >= 0 ? cellText(line?.[cols.dorm]) : '') || '未填写',
          phone: cols.phone >= 0 ? cellText(line?.[cols.phone]) : '',
          hometown: cols.hometown >= 0 ? cellText(line?.[cols.hometown]) : '',
          tags: [],
          honors: [],
        });
      });

      if (!rows.length) throw new Error('没有解析到有效数据行，请检查姓名与学号两列');

      const roles = Array.from(new Set(rows.flatMap((row) => row.roles)));
      setPreview({ fileName: file.name, rows, skipped, duplicates, roles });
    } catch (error) {
      toast('解析失败', { tone: 'danger', desc: (error as Error).message });
    } finally {
      setParsing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const confirmImport = () => {
    if (!preview) return;
    importRoster(preview.rows);
    setSelected(new Set());
    pushAudit({
      actor: '班长',
      action: '导入班级名册',
      target: preview.fileName,
      scope: `${preview.rows.length} 人`,
      result: 'ok',
    });
    const offDuty = preview.roles.filter((role) => !enabledRoles.includes(role));
    toast('名册已更新', {
      tone: 'ok',
      desc: offDuty.length
        ? `${preview.rows.length} 人；${offDuty.map(roleName).join('、')} 尚未启用，可在设置中开启`
        : `${preview.rows.length} 人，${preview.roles.length} 个岗位已完成匹配`,
    });
    setPreview(null);
  };

  const downloadTemplate = async () => {
    try {
      const XLSX = await import('xlsx');
      const sheet = XLSX.utils.aoa_to_sheet([
        ROSTER_COLUMNS,
        ['张三', '男', '2026000001', '班长', 'A-101', '13800000000', '示例省甲市'],
        ['李四', '女', '2026000002', '团支书、寝室长', 'A-102', '13800000001', '示例省乙市'],
      ]);
      sheet['!cols'] = [10, 6, 14, 16, 10, 14, 14].map((wch) => ({ wch }));
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, '名册');
      XLSX.writeFile(book, 'ClassControl-名册模板.xlsx');
      toast('模板已下载', { tone: 'ok', desc: 'A–G 七列与真实花名册一致，填写后可直接导入' });
    } catch {
      toast('模板生成失败', { tone: 'danger', desc: '请稍后重试或手动按七列表头新建表格' });
    }
  };

  /* ---------------- 分视图渲染 ---------------- */

  const cardGridClass =
    'grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(168px,1fr))] sm:gap-3.5';

  const renderCard = (student: Student) => (
    <NameCard
      key={student.id}
      student={student}
      selected={selected.has(student.id)}
      onToggle={() => toggleOne(student.id)}
      onDetail={() => setDetail(student)}
    />
  );

  const renderAlphaList = () => (
    <div className="grid gap-6">
      {groupByInitial(visible).map((group) => {
        const ids = group.students.map((student) => student.id);
        const groupSelected = ids.every((id) => selected.has(id));
        return (
          <section key={group.letter}>
            <div className="mb-3 flex items-center justify-between border-b-2 border-dashed border-line pb-1.5 pl-1">
              <span className="text-[18px] font-semibold uppercase tracking-[0.06em] text-faint">
                {group.letter}
              </span>
              <button
                type="button"
                onClick={() => setMany(ids, !groupSelected)}
                className={clsx(
                  'rounded-[8px] px-2.5 py-1 text-tiny font-medium transition-colors',
                  groupSelected
                    ? 'bg-[rgba(120,120,128,0.24)] text-ink'
                    : 'bg-[rgba(120,120,128,0.1)] text-muted hover:bg-[rgba(120,120,128,0.18)] hover:text-ink',
                )}
              >
                {groupSelected ? '取消全选' : '全选'}
              </button>
            </div>
            <div className={cardGridClass}>{group.students.map(renderCard)}</div>
          </section>
        );
      })}
    </div>
  );

  const renderDormList = () => {
    const dorms = new Map<string, Student[]>();
    visible.forEach((student) => {
      const list = dorms.get(student.dorm) ?? [];
      list.push(student);
      dorms.set(student.dorm, list);
    });
    const keys = Array.from(dorms.keys()).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return (
      <div className="grid gap-5 sm:grid-cols-[repeat(auto-fit,minmax(300px,1fr))]">
        {keys.map((dorm) => {
          const members = dorms.get(dorm) ?? [];
          const ids = members.map((student) => student.id);
          const allSelected = ids.every((id) => selected.has(id));
          return (
            <div
              key={dorm}
              role="button"
              tabIndex={0}
              onClick={(event) => {
                // 点成员卡片时只切换该成员；点卡片空白处切换整间寝室
                if ((event.target as HTMLElement).closest('[data-name-card]')) return;
                setMany(ids, !allSelected);
              }}
              onKeyDown={(event) => {
                // 焦点在成员卡片上时由卡片自己处理键盘事件，避免冒泡后整间寝室一起切换
                if (event.target !== event.currentTarget) return;
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setMany(ids, !allSelected);
                }
              }}
              className={clsx(
                'cursor-pointer rounded-[28px] border p-3.5 shadow-sm transition-all duration-100 sm:p-4',
                allSelected
                  ? 'border-lineStrong bg-[rgba(120,120,128,0.14)] shadow-inner'
                  : 'border-line bg-surface hover:border-lineStrong hover:shadow-md',
              )}
            >
              <div
                className={clsx(
                  'mb-3 flex items-center gap-2 border-b-2 pb-2 text-[17px] font-medium',
                  allSelected ? 'border-lineStrong text-muted' : 'border-line text-ink',
                )}
              >
                <BedDouble size={16} className={clsx('shrink-0', allSelected ? 'text-faint' : 'text-accent')} />
                <span className="min-w-0 flex-1 truncate">{dorm} 寝室</span>
                <span className="shrink-0 text-tiny font-normal text-faint">{members.length} 人</span>
              </div>
              <div className={cardGridClass}>{members.map(renderCard)}</div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderCommitteeList = () => {
    const leaders = visible.filter(
      (student) => student.roles.includes('monitor') || student.roles.includes('secretary'),
    );
    const academic = visible.filter((student) => student.roles.includes('academic'));
    const others = visible.filter(
      (student) =>
        student.roles.some((role) => role !== 'dormhead') &&
        !student.roles.includes('monitor') &&
        !student.roles.includes('secretary') &&
        !student.roles.includes('academic'),
    );

    return (
      <div className="grid gap-6">
        {leaders.length > 0 && (
          <section>
            <div className="mb-3 border-b-2 border-dashed border-line pb-1.5 pl-1 text-[18px] font-semibold text-faint">
              班长 / 团支书
            </div>
            <div className={cardGridClass}>{leaders.map(renderCard)}</div>
          </section>
        )}
        {academic.length > 0 && (
          <section>
            <div className="mb-3 border-b-2 border-dashed border-line pb-1.5 pl-1 text-[18px] font-semibold text-faint">
              学习委员
            </div>
            <div className={cardGridClass}>{academic.map(renderCard)}</div>
          </section>
        )}
        {others.length > 0 && (
          <section>
            <div className="mb-3 border-b-2 border-dashed border-line pb-1.5 pl-1 text-[18px] font-semibold text-faint">
              其他班委（不含寝室长）
            </div>
            <div className="grid gap-2.5">{others.map(renderCard)}</div>
          </section>
        )}
      </div>
    );
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="班级 · 名册"
        title="班级名册"
        desc="点卡片置灰点名，右键或长按查看详情。搜索支持姓名、学号与学号末两位。"
        actions={
          <>
            {/* 点名（已并入名册）就地唤起 AI，生成催到提醒与处理建议 */}
            {tab === 'rollcall' && <AiAssistButton module="rollcall" />}
            {editable ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => setSampleOpen(true)}>
                  <Download size={14} /> 模板
                </Button>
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
                <Button size="sm" disabled={parsing} onClick={() => fileRef.current?.click()}>
                  <Upload size={14} /> {parsing ? '解析中…' : '导入名册'}
                </Button>
              </>
            ) : (
              <Chip tone="muted">只读</Chip>
            )}
          </>
        }
      />

      <div className="mb-4">
        <Segmented<'roster' | 'rollcall'>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'roster', label: '花名册' },
            { value: 'rollcall', label: '点名' },
          ]}
        />
      </div>

      {tab === 'rollcall' ? (
        <RollcallPanel onImportRoster={editable ? () => fileRef.current?.click() : undefined} />
      ) : (
        <>
      {students.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-footnote text-muted">
          <span>
            共 <span className="tabular-nums text-ink">{students.length}</span> 人
          </span>
          <span className="text-faint">·</span>
          <span>
            有职务 <span className="tabular-nums text-ink">{onDuty}</span>
          </span>
          <span className="text-faint">·</span>
          <span>
            女生 <span className="tabular-nums text-ink">{femaleCount}</span>
          </span>
          <span className="text-faint">·</span>
          <span>
            寝室 <span className="tabular-nums text-ink">{dormCount}</span> 间
          </span>
          {keyword.trim() && <span className="text-accent">命中 {visible.length} 人</span>}
        </div>
      )}

      <Card padded={false}>
        {students.length > 0 && (
          <div className="grid gap-3 border-b border-line p-3 sm:p-4">
            {/* 搜索条 */}
            <div className="flex items-center gap-2.5 rounded-[14px] bg-surface2 px-3 shadow-sm sm:px-4">
              <Search size={17} className="shrink-0 text-faint" />
              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="按姓名、学号检索（例如 9 / 09 / 汪 / 2026302210201）"
                className="h-12 w-full min-w-0 bg-transparent text-body text-ink outline-none placeholder:text-faint"
              />
              {keyword && (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => setKeyword('')}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-faint transition-colors hover:text-ink"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* 视图 / 首字母 / 全选 / 导出 */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex flex-wrap gap-1.5 rounded-[12px] bg-[rgba(120,120,128,0.12)] p-1">
                {VIEW_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      setView(option.value);
                      if (!ALPHA_VIEWS.includes(option.value)) setAlpha(false);
                    }}
                    className={clsx(
                      'rounded-[8px] px-3 py-1.5 text-footnote transition-all duration-150',
                      view === option.value
                        ? 'bg-surface font-medium text-ink shadow-sm'
                        : 'text-muted hover:text-ink',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <label
                title={alphaEnabled ? '按姓氏首字母分组' : '该视图下不适用'}
                className={clsx(
                  'flex select-none items-center gap-2 rounded-[12px] bg-[rgba(120,120,128,0.12)] px-3 py-1.5 text-footnote',
                  alphaEnabled ? 'cursor-pointer text-muted' : 'cursor-not-allowed text-faint opacity-40',
                )}
              >
                <input
                  type="checkbox"
                  checked={alpha && alphaEnabled}
                  disabled={!alphaEnabled}
                  onChange={(event) => setAlpha(event.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                按首字母
              </label>

              <label className="flex cursor-pointer select-none items-center gap-2 rounded-[12px] bg-[rgba(120,120,128,0.12)] px-3 py-1.5 text-footnote text-muted">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  disabled={!visible.length}
                  onChange={(event) => setMany(visible.map((student) => student.id), event.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                全选
              </label>

              <Button size="sm" variant="ghost" disabled={!visible.length} onClick={() => setExportOpen(true)}>
                <Download size={14} /> 导出名单
                {selectedVisible.length > 0 && (
                  <span className="rounded-pill bg-accentSoft px-1.5 text-tiny text-accent">
                    {selectedVisible.length}
                  </span>
                )}
              </Button>
            </div>
          </div>
        )}

        {students.length === 0 ? (
          <div className="grid place-items-center gap-3 px-4 py-16 text-center">
            <Users size={22} className="text-faint" />
            <p className="text-subhead text-muted">还没有班级名册</p>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setSampleOpen(true)}>
                查看模板
              </Button>
              {editable && (
                <Button size="sm" onClick={() => fileRef.current?.click()}>
                  <Upload size={14} /> 导入名册
                </Button>
              )}
            </div>
          </div>
        ) : visible.length === 0 ? (
          <div className="grid place-items-center gap-2 py-16 text-center">
            <Users size={20} className="text-faint" />
            <p className="text-subhead text-muted">{keyword.trim() ? '没有匹配的同学' : '当前视图下暂无数据'}</p>
          </div>
        ) : (
          <div className="p-3 sm:p-5">
            {view === 'dorm' ? (
              renderDormList()
            ) : view === 'committee' ? (
              renderCommitteeList()
            ) : alpha && alphaEnabled ? (
              renderAlphaList()
            ) : (
              <div className={cardGridClass}>{visible.map(renderCard)}</div>
            )}
          </div>
        )}
      </Card>
        </>
      )}

      {/* 信息卡 */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.name ?? ''}
        width={420}
        footer={
          <>
            {detail?.phone && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    void navigator.clipboard
                      .writeText(detail.phone)
                      .then(() => toast('号码已复制', { tone: 'ok' }))
                      .catch(() => toast('复制失败', { tone: 'warn' }));
                  }}
                >
                  <Copy size={13} /> 复制号码
                </Button>
                <a href={`tel:${detail.phone}`} className="btn btn-primary min-h-[36px] px-3.5 text-footnote">
                  拨打 {detail.phone}
                </a>
              </>
            )}
            <Button variant="ghost" size="sm" onClick={() => setDetail(null)}>
              关闭
            </Button>
          </>
        }
      >
        {detail && (
          <div className="pb-2">
            <div className="flex flex-wrap gap-1.5">
              {detail.roles.length ? (
                detail.roles.map((role) => (
                  <Chip key={role} tone="accent">
                    {roleName(role)}
                  </Chip>
                ))
              ) : (
                <Chip tone="muted">普通同学</Chip>
              )}
            </div>
            <dl className="mt-3 grid gap-2 text-footnote">
              {[
                { label: '学号', value: detail.studentNo },
                { label: '寝室', value: detail.dorm },
                { label: '性别', value: detail.gender === 'male' ? '男' : '女' },
                { label: '电话', value: detail.phone || '未填写' },
                { label: '籍贯', value: detail.hometown || '未填写' },
              ].map((line) => (
                <div key={line.label} className="flex items-center justify-between gap-3">
                  <dt className="shrink-0 text-muted">{line.label}</dt>
                  <dd className="min-w-0 truncate text-right text-ink">{line.value}</dd>
                </div>
              ))}
            </dl>
            {detail.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {detail.tags.map((tag) => (
                  <Chip key={tag} tone="muted">
                    {tag}
                  </Chip>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* 导出名单 */}
      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="导出名单"
        width={520}
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              disabled={!unselectedVisible.length}
              onClick={() =>
                copyNames(
                  unselectedVisible,
                  keyword ? `未选 · 筛选结果 ${visible.length} 人` : `未选 · 当前视图 ${visible.length} 人`,
                )
              }
            >
              复制未选
            </Button>
            <Button
              size="sm"
              disabled={!selectedVisible.length}
              onClick={() => copyNames(selectedVisible, '仅包含当前视图中已置灰的同学')}
            >
              <Copy size={13} /> 复制已选 {selectedVisible.length}
            </Button>
          </>
        }
      >
        <div className="pb-2">
          <div className="rounded-panel bg-surface2 px-3 py-2 text-footnote text-muted">
            {keyword.trim()
              ? `导出范围：筛选「${keyword.trim()}」命中 ${visible.length} / 全班 ${students.length} 人`
              : `导出范围：当前视图 ${visible.length} 人`}
          </div>

          <div className="mt-3 grid gap-3">
            <div>
              <p className="text-footnote text-ok">已置灰（{selectedVisible.length}）</p>
              <div className="mt-1.5 max-h-[120px] overflow-y-auto rounded-panel bg-surface2 px-3 py-2 text-footnote text-ink">
                {selectedVisible.length ? (
                  sortByNo(selectedVisible)
                    .map((student) => student.name)
                    .join('、')
                ) : (
                  <span className="text-faint">还没有置灰的同学</span>
                )}
              </div>
            </div>
            <div>
              <p className="text-footnote text-muted">未置灰（{unselectedVisible.length}）</p>
              <div className="mt-1.5 max-h-[160px] overflow-y-auto rounded-panel bg-surface2 px-3 py-2 text-footnote text-ink">
                {unselectedVisible.length ? (
                  sortByNo(unselectedVisible)
                    .map((student) => student.name)
                    .join('、')
                ) : (
                  <span className="text-faint">全部已置灰</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={`名册导入预览 · ${preview?.fileName ?? ''}`}
        desc="确认后覆盖当前名册，点名、成绩与档案都会按新名册匹配"
        width={620}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
              取消
            </Button>
            <Button size="sm" onClick={confirmImport}>
              确认导入 {preview?.rows.length ?? 0} 人
            </Button>
          </>
        }
      >
        {preview && (
          <div className="pb-2">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-panel bg-surface2 px-3 py-2">
                <p className="text-tiny text-faint">可导入</p>
                <p className="text-footnote text-ok">{preview.rows.length} 人</p>
              </div>
              <div className="rounded-panel bg-surface2 px-3 py-2">
                <p className="text-tiny text-faint">识别岗位</p>
                <p className="text-footnote text-ink">{preview.roles.length} 个</p>
              </div>
              <div className="rounded-panel bg-surface2 px-3 py-2">
                <p className="text-tiny text-faint">重复学号</p>
                <p className="text-footnote text-danger">{preview.duplicates.length} 个</p>
              </div>
              <div className="rounded-panel bg-surface2 px-3 py-2">
                <p className="text-tiny text-faint">缺姓名/学号</p>
                <p className="text-footnote text-danger">{preview.skipped} 行</p>
              </div>
            </div>

            <div className="mt-3 max-h-[220px] overflow-y-auto rounded-panel border border-line">
              <table className="w-full text-footnote">
                <thead className="sticky top-0 bg-surface2 text-tiny text-faint">
                  <tr>
                    <th className="px-3 py-1.5 text-left font-normal">姓名</th>
                    <th className="px-3 py-1.5 text-left font-normal">学号</th>
                    <th className="px-3 py-1.5 text-left font-normal">职务</th>
                    <th className="px-3 py-1.5 text-left font-normal">寝室</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.slice(0, 8).map((row) => (
                    <tr key={row.id} className="border-t border-line">
                      <td className="px-3 py-1.5 text-ink">{row.name}</td>
                      <td className="px-3 py-1.5 font-mono text-tiny text-muted">{row.studentNo}</td>
                      <td className="px-3 py-1.5 text-muted">
                        {row.roles.length ? row.roles.map(roleName).join('、') : '—'}
                      </td>
                      <td className="px-3 py-1.5 text-muted">{row.dorm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.rows.length > 8 && (
              <p className="mt-1.5 text-tiny text-faint">
                仅预览前 8 行，其余 {preview.rows.length - 8} 人会在导入后出现在名册中。
              </p>
            )}

            <p className="mt-3 text-tiny leading-relaxed text-faint">
              表头需包含「姓名」与「学号」，其余列（性别 / 职务 / 寝室号 / 联系电话 / 籍贯）缺省时自动留空。
              职务支持「团支书、寝室长」这类多人任职写法。
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={sampleOpen}
        onClose={() => setSampleOpen(false)}
        title="名册模板预览"
        desc="A–G 七列，与班级花名册保持一致"
        width={640}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setSampleOpen(false)}>
              关闭
            </Button>
            <Button size="sm" onClick={downloadTemplate}>
              <Download size={14} /> 下载 Excel 模板
            </Button>
          </>
        }
      >
        <div className="overflow-x-auto pb-2">
          <table className="w-full min-w-[560px] text-footnote">
            <thead className="bg-surface2 text-tiny text-faint">
              <tr>
                {ROSTER_COLUMNS.map((column) => (
                  <th key={column} className="px-2.5 py-2 text-left font-normal">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ['张三', '男', '2026000001', '班长', 'A-101', '13800000000', '示例省甲市'],
                ['李四', '女', '2026000002', '团支书、寝室长', 'A-102', '13800000001', '示例省乙市'],
              ].map((row) => (
                <tr key={row[2]} className="border-t border-line">
                  {row.map((cell, index) => (
                    <td key={`${row[2]}-${index}`} className="px-2.5 py-2 text-ink">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-tiny leading-relaxed text-faint">
          示例为虚构信息。学号重复或姓名/学号为空的行会在导入预览中单独列出。
        </p>
      </Modal>
    </div>
  );
}
