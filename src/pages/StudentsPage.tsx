import { LayoutGrid, Search, Table2, Upload, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button, Card, Chip, PageHeader, Segmented } from '@/components/ui/primitives';
import { api } from '@/api/client';
import { useAppStore } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';
import { roleName } from '@/core/roles';
import type { Student } from '@/types';

export function StudentsPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const toast = useToastStore((s) => s.push);
  const [students, setStudents] = useState<Student[]>([]);
  const [keyword, setKeyword] = useState('');
  const [view, setView] = useState<'table' | 'card'>('table');

  useEffect(() => {
    api.listStudents().then(setStudents).catch(() => setStudents([]));
  }, []);

  const filtered = useMemo(
    () =>
      students.filter(
        (student) => student.name.includes(keyword.trim()) || student.studentNo.includes(keyword.trim()),
      ),
    [students, keyword],
  );

  const onDuty = students.filter((student) => student.roles.length > 0).length;

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 名册"
        title="班级名册"
        desc="当前为化名种子数据；导入向导（4 步：上传 → 字段映射 → 校验 → 报告）将在下一部分接入。"
        actions={
          <>
            <Chip tone="muted">{roleName(currentRole)}</Chip>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => toast('导入向导即将上线', { tone: 'warn', desc: '当前展示的是化名种子数据' })}
            >
              <Upload size={14} /> 导入名册
            </Button>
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

        {view === 'table' ? (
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
                    <td className="px-3 py-2.5 font-mono text-tiny text-muted">{student.phone}</td>
                    <td className="px-4 py-2.5 text-muted">{student.hometown}</td>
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
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-accentSoft text-tiny text-accent">
                    {student.name.slice(-2, -1)}
                  </span>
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

        {filtered.length === 0 && (
          <div className="grid place-items-center gap-2 py-12 text-center">
            <Users size={20} className="text-faint" />
            <p className="text-subhead text-muted">没有匹配的同学</p>
          </div>
        )}
      </Card>

      <p className="mt-4 flex items-center gap-1.5 text-tiny text-faint">
        <Table2 size={12} /> 表格与卡片共用同一数据源
        <span className="mx-1">·</span>
        <LayoutGrid size={12} /> 后续将加入分组与岗位视图
      </p>
    </div>
  );
}
