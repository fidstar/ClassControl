import { CheckCheck, Copy, Download, Plus, Search, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Card, Chip, PageHeader, Segmented } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { useAppStore } from '@/store/appStore';
import { canEdit } from '@/core/permissions';
import { initialOf } from '@/core/roster';
import { roleName } from '@/core/roles';
import type { Student } from '@/types';

type Mode = 'student' | 'dormLeader' | 'dorm' | 'committee' | 'male' | 'female';

const MODES: { value: Mode; label: string }[] = [
  { value: 'student', label: '学生点名' },
  { value: 'dormLeader', label: '寝室长点名' },
  { value: 'dorm', label: '寝室点名' },
  { value: 'committee', label: '班委点名' },
  { value: 'male', label: '男生点名' },
  { value: 'female', label: '女生点名' },
];

export function RollcallPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const rollcalls = useDataStore((s) => s.rollcalls);
  const createRollcall = useDataStore((s) => s.createRollcall);
  const setRollcallDimmed = useDataStore((s) => s.setRollcallDimmed);
  const toast = useToastStore((s) => s.push);

  const students = useDataStore((s) => s.students);
  const editable = canEdit('rollcall', currentRole);
  const [activeId, setActiveId] = useState(rollcalls[0]?.id ?? '');
  const [mode, setMode] = useState<Mode>('student');
  const [keyword, setKeyword] = useState('');
  const [alpha, setAlpha] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState('');

  const active = rollcalls.find((task) => task.id === activeId) ?? rollcalls[0];
  const dimmed = active?.dimmed ?? [];

  const pool = useMemo(() => {
    switch (mode) {
      case 'dormLeader':
        return students.filter((student) => student.roles.includes('dormhead'));
      case 'committee':
        return students.filter((student) => student.roles.length > 0);
      case 'male':
        return students.filter((student) => student.gender === 'male');
      case 'female':
        return students.filter((student) => student.gender === 'female');
      default:
        return students;
    }
  }, [students, mode]);

  const filtered = useMemo(() => {
    const term = keyword.trim();
    if (!term) return pool;
    return pool.filter(
      (student) =>
        student.name.includes(term) ||
        student.studentNo.includes(term) ||
        student.studentNo.slice(-2) === term.padStart(2, '0'),
    );
  }, [pool, keyword]);

  const groups = useMemo(() => {
    const map = new Map<string, Student[]>();
    filtered.forEach((student) => {
      const key = alpha ? initialOf(student.name) : '全部';
      const list = map.get(key) ?? [];
      list.push(student);
      map.set(key, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'zh'));
  }, [filtered, alpha]);

  const dormGroups = useMemo(() => {
    const map = new Map<string, Student[]>();
    filtered.forEach((student) => {
      const list = map.get(student.dorm) ?? [];
      list.push(student);
      map.set(student.dorm, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  const toggle = (id: string) => {
    if (!active || !editable) return;
    const next = dimmed.includes(id) ? dimmed.filter((item) => item !== id) : [...dimmed, id];
    setRollcallDimmed(active.id, next);
  };

  const allFilteredDimmed = filtered.length > 0 && filtered.every((student) => dimmed.includes(student.id));

  const selectAll = () => {
    if (!active || !editable) return;
    const ids = filtered.map((student) => student.id);
    // 只增删当前筛选结果，保留被搜索/模式过滤掉的同学的未到标记
    const next = allFilteredDimmed
      ? dimmed.filter((id) => !ids.includes(id))
      : Array.from(new Set([...dimmed, ...ids]));
    setRollcallDimmed(active.id, next);
  };

  const absent = filtered.filter((student) => dimmed.includes(student.id));

  const createTask = () => {
    const name = newName.trim().slice(0, 5);
    if (!name) {
      toast('请填写任务名称（≤5 字）', { tone: 'warn' });
      return;
    }
    const id = createRollcall(name);
    setActiveId(id);
    setNewOpen(false);
    setNewName('');
    toast(`已创建点名任务「${name}」`, { tone: 'ok' });
  };

  const exportText = [
    `【${active?.name ?? '点名'}】${new Date().toLocaleString('zh-CN')}`,
    `范围：${MODES.find((item) => item.value === mode)?.label}`,
    `应到 ${filtered.length} 人，实到 ${filtered.length - absent.length} 人，未到 ${absent.length} 人`,
    absent.length ? `未到名单：${absent.map((student) => student.name).join('、')}` : '未到名单：无',
  ].join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
      toast('已复制到剪贴板', { tone: 'ok' });
    } catch {
      toast('复制失败，请手动选择文本', { tone: 'warn' });
    }
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 点名"
        title="点名"
        desc="按任务独立保存状态，点击姓名标记未到。"
        actions={
          <>
            <Chip tone="muted">
              {roleName(currentRole)}
              {editable ? '' : ' · 只读'}
            </Chip>
            <Button size="sm" variant="ghost" onClick={() => setExportOpen(true)}>
              <Download size={14} /> 导出名单
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {rollcalls.map((task) => (
          <button
            key={task.id}
            type="button"
            onClick={() => setActiveId(task.id)}
            className={`flex h-9 items-center gap-1.5 rounded-pill border px-3.5 text-footnote transition-colors ${
              active?.id === task.id
                ? 'border-transparent bg-accent text-white'
                : 'border-line bg-surface text-muted hover:text-ink'
            }`}
          >
            {task.name}
            {task.dimmed.length > 0 && (
              <span
                className={`rounded-full px-1.5 text-[10px] ${
                  active?.id === task.id ? 'bg-white/20' : 'bg-[rgba(120,120,128,0.16)]'
                }`}
              >
                {task.dimmed.length}
              </span>
            )}
          </button>
        ))}
        {editable && (
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="flex h-9 items-center gap-1 rounded-pill border border-dashed border-lineStrong px-3 text-footnote text-muted transition-colors hover:text-ink"
          >
            <Plus size={13} /> 新建任务
          </button>
        )}
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-field border border-line bg-surface2 px-3">
            <Search size={15} className="shrink-0 text-faint" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="姓名 / 学号 / 学号后两位"
              className="h-[40px] w-full bg-transparent text-subhead text-ink outline-none placeholder:text-faint"
            />
            {keyword && (
              <button type="button" onClick={() => setKeyword('')} className="text-faint hover:text-ink">
                清除
              </button>
            )}
          </div>
          <Segmented
            value={mode}
            onChange={(next) => setMode(next)}
            options={MODES.map((item) => ({ value: item.value, label: item.label }))}
            className="flex-wrap"
          />
          <button
            type="button"
            onClick={() => setAlpha((value) => !value)}
            disabled={mode === 'dorm'}
            className={`h-9 rounded-pill border px-3 text-footnote transition-colors ${
              alpha ? 'border-transparent bg-accentSoft text-accent' : 'border-line text-muted hover:text-ink'
            } ${mode === 'dorm' ? 'cursor-not-allowed opacity-45' : ''}`}
          >
            按首字分组
          </button>
          <Button size="sm" variant="ghost" onClick={selectAll} disabled={!editable || filtered.length === 0}>
            <CheckCheck size={14} /> {allFilteredDimmed ? '取消全选' : '全选'}
          </Button>
        </div>

        <div className="mt-3 flex items-center gap-3 text-footnote text-muted">
          <span>
            应到 <strong className="text-ink">{filtered.length}</strong> 人
          </span>
          <span>
            未到 <strong className="text-danger">{absent.length}</strong> 人
          </span>
          <span className="text-tiny text-faint">寝室模式下按寝室整组标记</span>
        </div>

        <div className="mt-4">
          {mode === 'dorm' ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {dormGroups.map(([dorm, members]) => {
                const allDimmed = members.every((student) => dimmed.includes(student.id));
                return (
                  <button
                    key={dorm}
                    type="button"
                    disabled={!editable}
                    onClick={() => {
                      if (!active || !editable) return;
                      const ids = members.map((student) => student.id);
                      const next = allDimmed
                        ? dimmed.filter((id) => !ids.includes(id))
                        : Array.from(new Set([...dimmed, ...ids]));
                      setRollcallDimmed(active.id, next);
                    }}
                    className={`rounded-panel border p-3 text-left transition-all duration-200 disabled:cursor-not-allowed ${
                      allDimmed ? 'border-line bg-surface2 opacity-60' : 'border-line bg-surface hover:border-lineStrong'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-subhead font-medium text-ink">{dorm}</span>
                      <Chip tone={allDimmed ? 'danger' : 'muted'}>{members.length} 人</Chip>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {members.map((student) => (
                        <span
                          key={student.id}
                          className={`rounded-md px-1.5 py-0.5 text-tiny ${
                            dimmed.includes(student.id)
                              ? 'bg-[rgba(255,59,48,0.12)] text-danger'
                              : 'bg-[rgba(120,120,128,0.12)] text-muted'
                          }`}
                        >
                          {student.name}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid gap-4">
              {groups.map(([letter, members]) => (
                <div key={letter}>
                  {alpha && <p className="mb-2 text-tiny font-medium uppercase tracking-[0.14em] text-faint">{letter}</p>}
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                    {members.map((student) => {
                      const isDimmed = dimmed.includes(student.id);
                      return (
                        <button
                          key={student.id}
                          type="button"
                          disabled={!editable}
                          onClick={() => toggle(student.id)}
                          className={`min-h-[64px] rounded-panel border px-2 py-2.5 text-left transition-all duration-200 disabled:cursor-not-allowed ${
                            isDimmed
                              ? 'border-[rgba(255,59,48,0.2)] bg-[rgba(255,59,48,0.06)] opacity-70'
                              : 'border-line bg-surface hover:-translate-y-0.5 hover:border-lineStrong hover:shadow-sm'
                          }`}
                        >
                          <span className={`block text-subhead ${isDimmed ? 'text-muted line-through' : 'text-ink'}`}>
                            {student.name}
                          </span>
                          <span className="mt-0.5 block truncate text-[10px] text-faint">
                            {student.roles.length ? roleName(student.roles[0]) : '同学'} · {student.dorm}
                          </span>
                        </button>
                      );
                    })}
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
        </div>
      </Card>

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="新建点名任务"
        desc="例如早读、晚自习、班会，名称不超过 5 个字"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setNewOpen(false)}>
              取消
            </Button>
            <Button size="sm" onClick={createTask}>
              创建
            </Button>
          </>
        }
      >
        <div className="pb-2">
          <input
            value={newName}
            maxLength={5}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="任务名称（≤5 字）"
            className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead outline-none focus:border-accent focus:bg-surface"
          />
        </div>
      </Modal>

      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="导出点名结果"
        desc="导出当前任务与当前点名模式下的名单"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setExportOpen(false)}>
              关闭
            </Button>
            <Button size="sm" onClick={copy}>
              <Copy size={14} /> 一键复制
            </Button>
          </>
        }
      >
        <pre className="whitespace-pre-wrap rounded-panel bg-surface2 p-3 text-footnote leading-relaxed text-ink">
          {exportText}
        </pre>
      </Modal>
    </div>
  );
}
