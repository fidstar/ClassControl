import { CalendarDays, Check, Plus, Share2, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Card, Chip, PageHeader, Segmented } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { ROLES, roleName } from '@/core/roles';
import { rosterName } from '@/core/roster';
import { AiAssistButton } from '@/pages/ai/AiDrawer';
import type { RoleId } from '@/types';

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

function ymd(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function monthMatrix(year: number, month: number): (number | null)[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // 周一为第一列
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = Array.from({ length: offset }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function TodosPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const todos = useDataStore((s) => s.todos);
  const addTodo = useDataStore((s) => s.addTodo);
  const toggleTodo = useDataStore((s) => s.toggleTodo);
  const removeTodo = useDataStore((s) => s.removeTodo);
  const toast = useToastStore((s) => s.push);

  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selected, setSelected] = useState(ymd(now.getFullYear(), now.getMonth(), now.getDate()));
  const [scope, setScope] = useState<'mine' | 'shared' | 'all'>('all');
  const [open, setOpen] = useState(false);

  // 提醒到期判断用「今天 + 当前时刻」，避免提醒时间已过仍显示普通标签
  const todayYmd = ymd(now.getFullYear(), now.getMonth(), now.getDate());
  const nowHm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const [draft, setDraft] = useState({
    title: '',
    note: '',
    date: selected,
    remindAt: '',
    sharedWith: [] as RoleId[],
  });

  const myName = rosterName(currentRole);

  const visible = useMemo(() => {
    if (scope === 'mine') return todos.filter((todo) => todo.ownerName === myName);
    if (scope === 'shared')
      return todos.filter((todo) => todo.sharedWith.includes(currentRole) && todo.ownerName !== myName);
    return todos;
  }, [todos, scope, myName, currentRole]);

  const dayTodos = visible
    .filter((todo) => todo.date === selected)
    .sort((a, b) => (a.remindAt || '99:99').localeCompare(b.remindAt || '99:99'));

  const countByDate = useMemo(() => {
    const map = new Map<string, number>();
    visible.forEach((todo) => map.set(todo.date, (map.get(todo.date) ?? 0) + 1));
    return map;
  }, [visible]);

  const cells = monthMatrix(cursor.year, cursor.month);
  const todayStr = today();
  const shareOptions = ROLES.filter((role) => role.id !== currentRole);

  const submit = () => {
    if (!draft.title.trim()) {
      toast('请填写待办标题', { tone: 'warn' });
      return;
    }
    addTodo({
      title: draft.title.trim(),
      note: draft.note.trim() || undefined,
      date: draft.date,
      remindAt: draft.remindAt || undefined,
      ownerName: myName,
      sharedWith: draft.sharedWith,
      done: false,
    });
    setOpen(false);
    setDraft({ title: '', note: '', date: selected, remindAt: '', sharedWith: [] });
    toast('待办已添加', {
      tone: 'ok',
      desc: draft.sharedWith.length ? `已共享给 ${draft.sharedWith.length} 个岗位` : undefined,
    });
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 待办"
        title="待办清单"
        desc="在月历上选一天添加待办，可设提醒并共享给其他班委。"
        actions={
          <>
            <AiAssistButton module="todos" />
            <Button
              size="sm"
              onClick={() => {
                setDraft((prev) => ({ ...prev, date: selected }));
                setOpen(true);
              }}
            >
              <Plus size={15} /> 新建待办
            </Button>
          </>
        }
      />

      <div className="mb-4">
        <Segmented
          value={scope}
          onChange={setScope}
          options={[
            { value: 'all', label: '全部' },
            { value: 'mine', label: '我创建的' },
            { value: 'shared', label: '共享给我' },
          ]}
        />
      </div>

      <div className="grid items-stretch gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Card className="flex h-full flex-col">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays size={17} className="text-accent" />
              <h2 className="text-headline text-ink">
                {cursor.year} 年 {cursor.month + 1} 月
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  setCursor((prev) =>
                    prev.month === 0 ? { year: prev.year - 1, month: 11 } : { ...prev, month: prev.month - 1 },
                  )
                }
              >
                上月
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  setCursor((prev) =>
                    prev.month === 11 ? { year: prev.year + 1, month: 0 } : { ...prev, month: prev.month + 1 },
                  )
                }
              >
                下月
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day) => (
              <span key={day} className="pb-1 text-tiny text-faint">
                {day}
              </span>
            ))}
            {cells.map((day, index) => {
              if (!day) return <span key={`empty-${index}`} />;
              const date = ymd(cursor.year, cursor.month, day);
              const count = countByDate.get(date) ?? 0;
              const isSelected = date === selected;
              const isToday = date === todayStr;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => setSelected(date)}
                  className={`relative flex h-[52px] flex-col items-center justify-center rounded-[12px] text-subhead transition-colors duration-200 ${
                    isSelected
                      ? 'bg-accent font-medium text-white'
                      : 'text-ink hover:bg-[rgba(120,120,128,0.10)]'
                  }`}
                >
                  <span className={isToday && !isSelected ? 'font-semibold text-accent' : ''}>{day}</span>
                  {count > 0 && (
                    <span
                      className={`mt-0.5 text-[10px] leading-none ${
                        isSelected ? 'text-white/85' : 'text-faint'
                      }`}
                    >
                      {count > 3 ? '3+' : `${count} 项`}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="flex h-full min-h-0 flex-col">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-headline text-ink">{selected}</h2>
              <p className="text-footnote text-muted">{dayTodos.length} 条待办</p>
            </div>
            <Chip tone="muted">{roleName(currentRole)}</Chip>
          </div>

          {dayTodos.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-panel bg-surface2 px-4 py-8 text-center">
              <p className="text-subhead text-muted">这一天还没有安排</p>
              <Button
                size="sm"
                variant="ghost"
                className="mt-3"
                onClick={() => {
                  setDraft((prev) => ({ ...prev, date: selected }));
                  setOpen(true);
                }}
              >
                <Plus size={14} /> 添加一条
              </Button>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <div className="grid gap-2">
              {dayTodos.map((todo) => {
                const sharedToMe = todo.sharedWith.includes(currentRole) && todo.ownerName !== myName;
                return (
                  <div
                    key={todo.id}
                    className="flex items-start gap-3 rounded-panel border border-line bg-surface px-3.5 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const willDone = !todo.done;
                        toggleTodo(todo.id);
                        // 共享给别人后，别人标记完成要通知发起人
                        if (willDone && sharedToMe) {
                          addTodo({
                            title: `共享待办已完成：${todo.title}`,
                            note: `${myName} 已标记完成`,
                            date: today(),
                            ownerName: todo.ownerName,
                            sharedWith: [],
                            done: false,
                            kind: 'manual',
                          });
                          toast('已通知发起人', { tone: 'ok' });
                        }
                      }}
                      aria-label={todo.done ? '标记未完成' : '标记完成'}
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors ${
                        todo.done
                          ? 'border-ok bg-ok text-white'
                          : 'border-lineStrong text-transparent hover:border-accent'
                      }`}
                    >
                      <Check size={12} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-subhead ${
                          todo.done ? 'text-faint line-through' : 'font-medium text-ink'
                        }`}
                      >
                        {todo.title}
                      </p>
                      {todo.note && <p className="mt-0.5 text-footnote text-muted">{todo.note}</p>}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {todo.remindAt && (
                          (() => {
                            const due = !todo.done && todo.date <= todayYmd && todo.remindAt <= nowHm;
                            return (
                              <Chip tone={due ? 'warn' : 'muted'}>
                                {due ? '提醒时间已到' : '提醒'} {todo.remindAt}
                              </Chip>
                            );
                          })()
                        )}
                        {todo.ownerName !== myName && <Chip tone="muted">{todo.ownerName}</Chip>}
                        {todo.sharedWith.length > 0 && (
                          <Chip tone={sharedToMe ? 'warn' : 'accent'}>
                            <Share2 size={10} /> 共享
                            {!sharedToMe && ` · ${todo.sharedWith.map((role) => roleName(role)).join('、')}`}
                          </Chip>
                        )}
                      </div>
                    </div>
                    {todo.ownerName === myName && (
                      <button
                        type="button"
                        onClick={() => removeTodo(todo.id)}
                        aria-label="删除待办"
                        className="text-faint transition-colors hover:text-danger"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                );
              })}
              </div>
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="新建待办"
        desc="可设定提醒时刻，并共享给其他岗位的班委"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              取消
            </Button>
            <Button size="sm" onClick={submit}>
              保存待办
            </Button>
          </>
        }
      >
        <div className="grid gap-3 pb-2">
          <label className="block">
            <span className="mb-1 block text-footnote text-muted">标题</span>
            <input
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              placeholder="例如：收齐评奖材料"
              className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead outline-none focus:border-accent focus:bg-surface"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-footnote text-muted">日期</span>
              <input
                type="date"
                value={draft.date}
                onChange={(event) => setDraft({ ...draft, date: event.target.value })}
                className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead outline-none focus:border-accent focus:bg-surface"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-footnote text-muted">提醒时刻</span>
              <input
                type="time"
                value={draft.remindAt}
                onChange={(event) => setDraft({ ...draft, remindAt: event.target.value })}
                className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead outline-none focus:border-accent focus:bg-surface"
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-footnote text-muted">备注</span>
            <textarea
              rows={2}
              value={draft.note}
              onChange={(event) => setDraft({ ...draft, note: event.target.value })}
              className="w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-subhead outline-none focus:border-accent focus:bg-surface"
            />
          </label>
          <div>
            <span className="mb-1.5 block text-footnote text-muted">共享给</span>
            <div className="flex flex-wrap gap-1.5">
              {shareOptions.map((role) => {
                const active = draft.sharedWith.includes(role.id);
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        sharedWith: active
                          ? draft.sharedWith.filter((id) => id !== role.id)
                          : [...draft.sharedWith, role.id],
                      })
                    }
                    className={`rounded-pill border px-2.5 py-1 text-tiny transition-colors ${
                      active
                        ? 'border-transparent bg-accent text-white'
                        : 'border-line text-muted hover:border-lineStrong hover:text-ink'
                    }`}
                  >
                    {role.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function today(): string {
  const now = new Date();
  return ymd(now.getFullYear(), now.getMonth(), now.getDate());
}
