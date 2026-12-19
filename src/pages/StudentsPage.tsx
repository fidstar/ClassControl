import { Download, Search, Upload, Users } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Avatar, Button, Card, Chip, PageHeader, Segmented } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { canEdit } from '@/core/permissions';
import { ROLES, roleName } from '@/core/roles';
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

export function StudentsPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const enabledRoles = useAppStore((s) => s.enabledRoles);
  const pushAudit = useAppStore((s) => s.pushAudit);
  const students = useDataStore((s) => s.students);
  const importRoster = useDataStore((s) => s.importRoster);
  const toast = useToastStore((s) => s.push);

  const [keyword, setKeyword] = useState('');
  const [view, setView] = useState<'table' | 'card'>('table');
  const [preview, setPreview] = useState<ParsedRoster | null>(null);
  const [sampleOpen, setSampleOpen] = useState(false);
  const [parsing, setParsing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const editable = canEdit('students', currentRole);

  const filtered = useMemo(
    () =>
      students.filter(
        (student) => student.name.includes(keyword.trim()) || student.studentNo.includes(keyword.trim()),
      ),
    [students, keyword],
  );

  const onDuty = students.filter((student) => student.roles.length > 0).length;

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

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 名册"
        title="班级名册"
        desc="名册是岗位、点名、成绩与档案的唯一数据源。导入 A–G 七列花名册后，岗位与权限会自动匹配。"
        actions={
          <>
            <Chip tone="muted">{roleName(currentRole)}</Chip>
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

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="panel px-4 py-3">
          <p className="text-tiny text-muted">班级人数</p>
          <p className="mt-1 text-title2 tabular-nums leading-none text-ink">{students.length}</p>
        </div>
        <div className="panel px-4 py-3">
          <p className="text-tiny text-muted">有职务</p>
          <p className="mt-1 text-title2 tabular-nums leading-none text-ink">{onDuty}</p>
        </div>
        <div className="panel px-4 py-3">
          <p className="text-tiny text-muted">女生</p>
          <p className="mt-1 text-title2 tabular-nums leading-none text-ink">
            {students.filter((student) => student.gender === 'female').length}
          </p>
        </div>
        <div className="panel px-4 py-3">
          <p className="text-tiny text-muted">住宿单位</p>
          <p className="mt-1 text-title2 tabular-nums leading-none text-ink">
            {new Set(students.map((student) => student.dorm)).size}
          </p>
        </div>
      </div>

      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-2.5 border-b border-line p-3">
          <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-field border border-line bg-surface2 px-2.5">
            <Search size={14} className="text-faint" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="搜索姓名 / 学号"
              className="h-9 w-full bg-transparent text-footnote text-ink outline-none placeholder:text-faint"
            />
          </div>
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: 'table', label: '表格' },
              { value: 'card', label: '卡片' },
            ]}
          />
        </div>

        {students.length === 0 ? (
          <div className="grid place-items-center gap-3 px-4 py-16 text-center">
            <Users size={22} className="text-faint" />
            <p className="text-subhead text-muted">还没有班级名册</p>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setSampleOpen(true)}>
                查看模板
              </Button>
              <Button size="sm" onClick={() => fileRef.current?.click()}>
                <Upload size={14} /> 导入名册
              </Button>
            </div>
          </div>
        ) : view === 'table' ? (
          <div className="max-h-[560px] overflow-auto">
            <table className="w-full min-w-[680px] text-footnote">
              <thead className="sticky top-0 bg-surface2 text-tiny text-faint">
                <tr>
                  <th className="px-4 py-2 text-left font-normal">姓名</th>
                  <th className="px-3 py-2 text-left font-normal">学号</th>
                  <th className="px-3 py-2 text-left font-normal">性别</th>
                  <th className="px-3 py-2 text-left font-normal">职务</th>
                  <th className="px-3 py-2 text-left font-normal">寝室</th>
                  <th className="px-3 py-2 text-left font-normal">联系电话</th>
                  <th className="px-4 py-2 text-left font-normal">籍贯</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((student) => (
                  <tr key={student.id} className="border-t border-line hover:bg-[rgba(120,120,128,0.05)]">
                    <td className="px-4 py-2.5 text-ink">{student.name}</td>
                    <td className="px-3 py-2.5 font-mono text-tiny text-muted">{student.studentNo}</td>
                    <td className="px-3 py-2.5 text-muted">{student.gender === 'male' ? '男' : '女'}</td>
                    <td className="px-3 py-2.5">
                      {student.roles.length ? (
                        <span className="flex flex-wrap gap-1">
                          {student.roles.map((role) => (
                            <Chip key={role}>{roleName(role)}</Chip>
                          ))}
                        </span>
                      ) : (
                        <span className="text-tiny text-faint">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-muted">{student.dorm}</td>
                    <td className="px-3 py-2.5 font-mono text-tiny text-muted">{student.phone || '—'}</td>
                    <td className="px-4 py-2.5 text-muted">{student.hometown || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-2.5 p-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((student) => (
              <div key={student.id} className="rounded-panel border border-line bg-surface p-3">
                <div className="flex items-center gap-2.5">
                  <Avatar name={student.name} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-subhead text-ink">{student.name}</p>
                    <p className="truncate text-tiny text-faint">
                      {student.studentNo} · {student.dorm}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {student.roles.length ? (
                    student.roles.map((role) => (
                      <Chip key={role} tone="muted">
                        {roleName(role)}
                      </Chip>
                    ))
                  ) : (
                    <span className="text-tiny text-faint">无职务</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {students.length > 0 && filtered.length === 0 && (
          <div className="grid place-items-center gap-2 py-12 text-center">
            <Users size={20} className="text-faint" />
            <p className="text-subhead text-muted">没有匹配的同学</p>
          </div>
        )}
      </Card>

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
              <p className="mt-1.5 text-tiny text-faint">仅预览前 8 行，其余 {preview.rows.length - 8} 人会在导入后出现在名册中。</p>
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
