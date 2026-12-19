import { CheckCheck, Copy, Download, Plus, Search, Trash2, Upload, UserPlus, Users, X } from 'lucide-react';
import clsx from 'clsx';
import { useMemo, useState } from 'react';
import { Button, Card, Chip, Segmented } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { canEdit, canView } from '@/core/permissions';
import { initialOf } from '@/core/roster';
import { roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import type { RollcallPerson } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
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

type Person = {
  id: string;
  name: string;
  dorm: string;
  role: string;
  extra?: boolean;
};

export function RollcallPanel({ onImportRoster }: { onImportRoster?: () => void }) {
  const currentRole = useAppStore((s) => s.currentRole);
  const students = useDataStore((s) => s.students);
  const rollcalls = useDataStore((s) => s.rollcalls);
  const createRollcall = useDataStore((s) => s.createRollcall);
  const setRollcallDimmed = useDataStore((s) => s.setRollcallDimmed);
  const removeRollcall = useDataStore((s) => s.removeRollcall);
  const addRollcallPerson = useDataStore((s) => s.addRollcallPerson);
  const removeRollcallPerson = useDataStore((s) => s.removeRollcallPerson);
  const toast = useToastStore((s) => s.push);

  const editable = canEdit('rollcall', currentRole);
  const [activeId, setActiveId] = useState(rollcalls[0]?.id ?? '');
  const [mode, setMode] = useState<Mode>('student');
  const [keyword, setKeyword] = useState('');
  const [alpha, setAlpha] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [personOpen, setPersonOpen] = useState(false);
  const [personName, setPersonName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const active = rollcalls.find((task) => task.id === activeId) ?? rollcalls[0];
  /** 每个点名模式各自一份置灰名单，切换模式互不影响 */
  const dimmed = active ? (active.modes?.[mode] ?? (mode === 'student' ? active.dimmed : [])) : [];

  const extras: Person[] = (active?.extras ?? []).map((person: RollcallPerson) => ({
    id: person.id,
    name: person.name,
    dorm: person.dorm ?? '临时',
    role: '点名人物',
    extra: true,
  }));

  const pool = useMemo<Person[]>(() => {
    const base = students.map((student: Student) => ({
      id: student.id,
      name: student.name,
      dorm: student.dorm,
      role: student.roles.length ? roleName(student.roles[0]) : '',
      extra: false,
    }));
    let list = base;
    if (mode === 'dormLeader') list = base.filter((item) => item.role.includes('寝室长'));
    else if (mode === 'committee') list = base.filter((item) => item.role && item.role !== '寝室长');
    else if (mode === 'male') list = base.filter((item, index) => students[index]?.gender === 'male');
    else if (mode === 'female') list = base.filter((item, index) => students[index]?.gender === 'female');
    return [...list, ...extras];
  }, [students, mode, extras]);

  const filtered = useMemo(() => {
    const term = keyword.trim();
    if (!term) return pool;
    return pool.filter(
      (student) =>
        student.name.includes(term) ||
        student.dorm.includes(term) ||
        students.some(
          (item) => item.id === student.id && (item.studentNo.includes(term) || item.studentNo.slice(-2) === term),
        ),
    );
  }, [pool, keyword, students]);

  const groups = useMemo(() => {
    const map = new Map<string, Person[]>();
    filtered.forEach((student) => {
      const key = alpha ? initialOf(student.name) : '全部';
      const list = map.get(key) ?? [];
      list.push(student);
      map.set(key, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'zh'));
  }, [filtered, alpha]);

  const dormGroups = useMemo(() => {
    const map = new Map<string, Person[]>();
    filtered.forEach((student) => {
      const list = map.get(student.dorm) ?? [];
      list.push(student);
      map.set(student.dorm, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  }, [filtered]);

  const commit = (ids: string[]) => {
    if (!active || !editable) return;
    setRollcallDimmed(active.id, mode, ids);
  };

  const toggle = (id: string) => {
    if (!active || !editable) return;
    commit(dimmed.includes(id) ? dimmed.filter((item) => item !== id) : [...dimmed, id]);
  };

  const toggleGroup = (ids: string[]) => {
    if (!active || !editable) return;
    const allDimmed = ids.length > 0 && ids.every((id) => dimmed.includes(id));
    commit(allDimmed ? dimmed.filter((id) => !ids.includes(id)) : Array.from(new Set([...dimmed, ...ids])));
  };

  const allFilteredDimmed = filtered.length > 0 && filtered.every((student) => dimmed.includes(student.id));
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

  const addPerson = () => {
    const name = personName.trim().slice(0, 10);
    if (!active) return;
    if (!name) {
      toast('请填写姓名', { tone: 'warn' });
      return;
    }
    addRollcallPerson(active.id, name);
    setPersonName('');
    setPersonOpen(false);
    toast(`已加入点名人物「${name}」`, { tone: 'ok' });
  };

  const exportText = [
    `【${active?.name ?? '点名'} · ${MODES.find((item) => item.value === mode)?.label ?? ''}】${new Date().toLocaleString('zh-CN')}`,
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

  if (!canView('rollcall', currentRole)) {
    return (
      <Card>
        <p className="text-subhead text-muted">当前岗位没有点名权限。</p>
      </Card>
    );
  }

  const nameCard = (student: Person) => {
    const isDimmed = dimmed.includes(student.id);
    return (
      <button
        key={student.id}
        type="button"
        disabled={!editable}
        onClick={() => toggle(student.id)}
        className={clsx(
          'min-h-[62px] rounded-panel border px-2.5 py-2 text-left transition-all duration-200 disabled:cursor-not-allowed',
          isDimmed
            ? 'border-lineStrong bg-[rgba(120,120,128,0.26)] opacity-70'
            : 'border-line bg-surface hover:-translate-y-0.5 hover:border-lineStrong hover:shadow-sm',
        )}
      >
        <span className={clsx('block truncate text-subhead', isDimmed ? 'text-muted' : 'text-ink')}>
          {student.name}
          {student.extra && <span className="ml-1 text-[10px] text-faint">临时</span>}
        </span>
        <span className="mt-0.5 block truncate text-[10px] text-faint">
          {student.role ? `${student.role} · ` : ''}
          {student.dorm}
        </span>
      </button>
    );
  };

  return (
    <div>
      {/* 任务条 */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {rollcalls.map((task) => {
          const count = task.modes?.[mode]?.length ?? (mode === 'student' ? task.dimmed.length : 0);
          const selected = active?.id === task.id;
          return (
            <button
              key={task.id}
              type="button"
              onClick={() => setActiveId(task.id)}
              className={clsx(
                'flex h-9 items-center gap-1.5 rounded-pill border px-3.5 text-footnote transition-colors',
                selected
                  ? 'border-transparent bg-accent text-white'
                  : 'border-line bg-surface text-muted hover:text-ink',
              )}
            >
              {task.name}
              {count > 0 && (
                <span
                  className={clsx(
                    'rounded-full px-1.5 text-[10px]',
                    selected ? 'bg-white/20' : 'bg-[rgba(120,120,128,0.16)]',
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
        {editable && (
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="flex h-9 items-center gap-1 rounded-pill border border-dashed border-lineStrong px-3 text-footnote text-muted transition-colors hover:text-ink"
          >
            <Plus size={13} /> 新建任务
          </button>
        )}
        {editable && active && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="flex h-9 items-center gap-1 rounded-pill border border-line px-3 text-footnote text-muted transition-colors hover:border-danger hover:text-danger"
          >
            <Trash2 size={13} /> 删除任务
          </button>
        )}
        {editable && active && (
          <button
            type="button"
            onClick={() => setPersonOpen(true)}
            className="flex h-9 items-center gap-1 rounded-pill border border-line px-3 text-footnote text-muted transition-colors hover:text-ink"
          >
            <UserPlus size={13} /> 点名人物
          </button>
        )}
        {onImportRoster && editable && (
          <button
            type="button"
            onClick={onImportRoster}
            className="flex h-9 items-center gap-1 rounded-pill border border-line px-3 text-footnote text-muted transition-colors hover:text-ink"
          >
            <Upload size={13} /> 导入名单
          </button>
        )}
        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setExportOpen(true)}>
          <Download size={14} /> 导出
        </Button>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-field border border-line bg-surface2 px-3">
            <Search size={15} className="shrink-0 text-faint" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="姓名 / 学号 / 寝室"
              className="h-[40px] w-full bg-transparent text-subhead text-ink outline-none placeholder:text-faint"
            />
            {keyword && (
              <button type="button" onClick={() => setKeyword('')} className="text-faint hover:text-ink">
                <X size={14} />
              </button>
            )}
          </div>
          <Segmented
            value={mode}
            onChange={(next) => {
              setMode(next);
              if (next === 'dorm') setAlpha(false);
            }}
            options={MODES.map((item) => ({ value: item.value, label: item.label }))}
            className="flex-wrap"
          />
          <button
            type="button"
            onClick={() => setAlpha((value) => !value)}
            disabled={mode === 'dorm'}
            className={clsx(
              'h-9 rounded-pill border px-3 text-footnote transition-colors',
              alpha ? 'border-transparent bg-accentSoft text-accent' : 'border-line text-muted hover:text-ink',
              mode === 'dorm' && 'cursor-not-allowed opacity-45',
            )}
          >
            按首字分组
          </button>
          <Button size="sm" variant="ghost" onClick={() => toggleGroup(filtered.map((s) => s.id))} disabled={!editable || !filtered.length}>
            <CheckCheck size={14} /> {allFilteredDimmed ? '取消全选' : '全选'}
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-footnote text-muted">
          <span>
            应到 <strong className="text-ink">{filtered.length}</strong> 人
          </span>
          <span>
            未到 <strong className="text-danger">{absent.length}</strong> 人
          </span>
          <span className="text-tiny text-faint">
            {editable ? '点击姓名标记未到；每个点名模式各自独立' : '当前岗位只读'}
          </span>
        </div>

        <div className="mt-4">
          {mode === 'dorm' ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {dormGroups.map(([dorm, members]) => {
                const ids = members.map((student) => student.id);
                const allDimmed = ids.length > 0 && ids.every((id) => dimmed.includes(id));
                return (
                  <div
                    key={dorm}
                    className={clsx(
                      'rounded-[24px] border p-3 transition-colors',
                      allDimmed ? 'border-lineStrong bg-[rgba(120,120,128,0.14)]' : 'border-line bg-surface',
                    )}
                  >
                    <button
                      type="button"
                      disabled={!editable}
                      onClick={() => toggleGroup(ids)}
                      className="mb-2.5 flex w-full items-center justify-between gap-2 text-left"
                    >
                      <span className={clsx('text-subhead font-medium', allDimmed ? 'text-muted' : 'text-ink')}>
                        {dorm} 寝室
                      </span>
                      <Chip tone={allDimmed ? 'muted' : 'accent'}>{members.length} 人</Chip>
                    </button>
                    <div className="grid grid-cols-2 gap-1.5">{members.map(nameCard)}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid gap-4">
              {groups.map(([letter, members]) => (
                <div key={letter}>
                  {alpha && (
                    <div className="mb-2 flex items-center justify-between border-b-2 border-dashed border-line pb-1 pl-1">
                      <span className="text-[16px] font-semibold uppercase tracking-[0.06em] text-faint">{letter}</span>
                      <button
                        type="button"
                        onClick={() => toggleGroup(members.map((s) => s.id))}
                        className="rounded-[8px] bg-[rgba(120,120,128,0.1)] px-2.5 py-1 text-tiny text-muted transition-colors hover:bg-[rgba(120,120,128,0.18)] hover:text-ink"
                      >
                        全选
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                    {members.map(nameCard)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {filtered.length === 0 && (
            <div className="grid place-items-center gap-2 py-12 text-center">
              <Users size={20} className="text-faint" />
              <p className="text-subhead text-muted">
                {students.length === 0 ? '还没有班级名册，先导入名单' : '没有匹配的同学'}
              </p>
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
        open={personOpen}
        onClose={() => setPersonOpen(false)}
        title="点名人物"
        desc="临时加入不在名册中的人（如旁听、借调同学），仅在本任务可见"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setPersonOpen(false)}>
              取消
            </Button>
            <Button size="sm" onClick={addPerson}>
              加入
            </Button>
          </>
        }
      >
        <div className="pb-2">
          <input
            value={personName}
            maxLength={10}
            onChange={(event) => setPersonName(event.target.value)}
            placeholder="姓名"
            className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead outline-none focus:border-accent focus:bg-surface"
          />
          <div className="mt-3 grid gap-1.5">
            {extras.length === 0 ? (
              <p className="text-footnote text-faint">还没有临时点名人物。</p>
            ) : (
              extras.map((person) => (
                <div
                  key={person.id}
                  className="flex items-center justify-between rounded-[10px] bg-surface2 px-3 py-2 text-footnote text-ink"
                >
                  {person.name}
                  <button
                    type="button"
                    onClick={() => active && removeRollcallPerson(active.id, person.id)}
                    aria-label={`移除 ${person.name}`}
                    className="text-faint transition-colors hover:text-danger"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="删除点名任务"
        desc="该任务的未到记录会一并删除，且无法恢复"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
              取消
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (active) {
                  removeRollcall(active.id);
                  setActiveId('');
                  toast('点名任务已删除', { tone: 'warn' });
                }
                setConfirmDelete(false);
              }}
            >
              确认删除
            </Button>
          </>
        }
      >
        <p className="text-subhead text-ink">确定删除「{active?.name}」？</p>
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
