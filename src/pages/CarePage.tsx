import { HeartHandshake, Lock, Save, Search, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Avatar, Button, Card, Chip, PageHeader } from '@/components/ui/primitives';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { roleName } from '@/core/roles';
import { AiAssistButton } from '@/pages/ai/AiDrawer';
import type { RoleId, Student } from '@/types';

interface CareGroup {
  key: string;
  label: string;
  owner: RoleId;
  hint: string;
}

/** 关怀字段只记录文字观察，不打分、不排名 */
const CARE_GROUPS: CareGroup[] = [
  { key: 'emotion', label: '情绪与状态', owner: 'psych', hint: '观察记录与跟进建议，不作心理诊断' },
  { key: 'welfare', label: '公益与关怀', owner: 'welfare', hint: '公益参与、困难帮扶与跟进结果' },
  { key: 'girls', label: '女生关怀', owner: 'girls', hint: '受限字段：仅女生委员可编辑，其他人只读' },
];

export function CarePage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const pushAudit = useAppStore((s) => s.pushAudit);
  const students = useDataStore((s) => s.students);
  const entries = useDataStore((s) => s.profileEntries);
  const setProfileEntry = useDataStore((s) => s.setProfileEntry);
  const toast = useToastStore((s) => s.push);

  const [keyword, setKeyword] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    // 女生委员只看女生名单，其余岗位按完整名册检索
    const base = currentRole === 'girls' ? students.filter((student) => student.gender === 'female') : students;
    const term = keyword.trim();
    if (!term) return base;
    return base.filter((student) => student.name.includes(term) || student.studentNo.includes(term));
  }, [students, keyword, currentRole]);

  const student = students.find((item) => item.id === selectedId) ?? filtered[0] ?? students[0];

  const readable = currentRole === 'monitor' || currentRole === 'secretary'
    ? CARE_GROUPS
    : CARE_GROUPS.filter((group) => group.owner === currentRole);

  const emptyText = (group: CareGroup) =>
    currentRole === group.owner
      ? `还没有记录，可以补充${group.label}的跟进情况。`
      : `暂无记录，由${roleName(group.owner)}维护。`;

  const textOf = (group: CareGroup): string =>
    draft[group.key] ??
    entries.find((entry) => entry.studentId === student?.id && entry.group === group.key)?.text ??
    '';

  const save = (group: CareGroup) => {
    if (!student) return;
    const text = textOf(group).trim();
    setProfileEntry({
      studentId: student.id,
      group: group.key,
      text,
      updatedBy: currentRole,
      updatedAt: new Date().toISOString(),
    });
    setDraft((prev) => {
      const next = { ...prev };
      delete next[group.key];
      return next;
    });
    pushAudit({
      actor: roleName(currentRole),
      action: '更新关怀记录',
      target: `${student.name} · ${group.label}`,
      scope: '成长与关怀',
      result: 'ok',
    });
    toast(`已保存「${group.label}」`, { tone: 'ok', desc: `${student.name} · ${roleName(currentRole)}` });
  };

  const covered = new Set(entries.map((entry) => entry.studentId)).size;
  const myGroups = CARE_GROUPS.filter((group) => group.owner === currentRole).length;

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 关怀"
        title="成长与关怀"
        desc="按分工记录关怀情况，不做诊断、不打分。"
        actions={
          <>
            <AiAssistButton module="care" />
            <Chip tone="muted">{roleName(currentRole)}</Chip>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="panel px-4 py-3">
          <p className="text-tiny text-muted">班级人数</p>
          <p className="mt-1 text-title2 tabular-nums leading-none text-ink">{students.length}</p>
        </div>
        <div className="panel px-4 py-3">
          <p className="text-tiny text-muted">已有记录</p>
          <p className="mt-1 text-title2 tabular-nums leading-none text-ink">{covered}</p>
        </div>
        <div className="panel px-4 py-3">
          <p className="text-tiny text-muted">记录条数</p>
          <p className="mt-1 text-title2 tabular-nums leading-none text-ink">{entries.length}</p>
        </div>
        <div className="panel px-4 py-3">
          <p className="text-tiny text-muted">我可编辑</p>
          <p className="mt-1 text-title2 tabular-nums leading-none text-ink">{myGroups}</p>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[280px_1fr]">
        <Card padded={false} className="overflow-hidden lg:sticky lg:top-[68px]">
          <div className="border-b border-line p-3">
            <div className="flex items-center gap-2 rounded-field border border-line bg-surface2 px-2.5">
              <Search size={14} className="text-faint" />
              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="搜索姓名 / 学号"
                className="h-9 w-full bg-transparent text-footnote text-ink outline-none placeholder:text-faint"
              />
            </div>
          </div>
          <div className="max-h-[calc(100vh-300px)] overflow-y-auto">
            {filtered.map((item: Student) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  setDraft({});
                }}
                className={`flex w-full items-center gap-2.5 border-b border-line px-3 py-2.5 text-left transition-colors last:border-b-0 ${
                  item.id === student?.id ? 'bg-accentSoft' : 'hover:bg-[rgba(120,120,128,0.08)]'
                }`}
              >
                <Avatar name={item.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-footnote text-ink">{item.name}</span>
                  <span className="block truncate text-tiny text-faint">
                    {item.roles.length ? roleName(item.roles[0]) : '同学'} · {item.dorm}
                  </span>
                </span>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="px-3 py-8 text-center text-footnote text-muted">没有匹配的同学</p>
            )}
          </div>
        </Card>

        {student ? (
          <div className="grid gap-3 lg:max-h-[calc(100vh-160px)] lg:overflow-y-auto lg:pr-1">
            <Card>
              <div className="flex flex-wrap items-center gap-2">
                <HeartHandshake size={17} className="text-accent" />
                <h2 className="text-headline text-ink">{student.name}</h2>
                <Chip tone="muted">{student.studentNo}</Chip>
                <Chip tone="muted">{student.dorm}</Chip>
              </div>
              <p className="mt-1 text-footnote text-muted">
                关怀记录只用于班委跟进，不进入成绩、不公开、不做排名。
              </p>
            </Card>

            {readable.map((group) => {
              const editable = currentRole === group.owner;
              const text = textOf(group);
              return (
                <Card key={group.key}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-headline text-ink">{group.label}</h3>
                      <Chip tone={editable ? 'ok' : 'muted'}>
                        {editable ? '可编辑' : `由${roleName(group.owner)}维护`}
                      </Chip>
                    </div>
                    {!editable && (
                      <span className="flex items-center gap-1 text-tiny text-faint">
                        <Lock size={11} /> 只读
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-tiny text-faint">{group.hint}</p>

                  {editable ? (
                    <>
                      <textarea
                        rows={3}
                        value={text}
                        onChange={(event) => setDraft({ ...draft, [group.key]: event.target.value })}
                        placeholder={`记录${group.label}的观察与跟进…`}
                        className="mt-3 w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-subhead leading-relaxed text-ink outline-none focus:border-accent focus:bg-surface"
                      />
                      <div className="mt-2 flex items-center gap-2">
                        <Button size="sm" onClick={() => save(group)}>
                          <Save size={13} /> 保存
                        </Button>
                        <span className="text-tiny text-faint">保存会写入审计日志</span>
                      </div>
                    </>
                  ) : (
                    <p
                      className={`mt-3 rounded-field px-3 py-2.5 text-subhead leading-relaxed ${
                        text ? 'bg-surface2 text-ink' : 'bg-surface2 text-faint'
                      }`}
                    >
                      {text || emptyText(group)}
                    </p>
                  )}
                </Card>
              );
            })}

            {readable.length === 0 && (
              <Card>
                <div className="flex items-start gap-2.5">
                  <ShieldAlert size={16} className="mt-0.5 shrink-0 text-warn" />
                  <p className="text-subhead leading-relaxed text-muted">
                    当前岗位没有关怀字段的查看权限。班长与团支书可查看全部字段但不可编辑；
                    心理委员、公益委员与女生委员按分工编辑各自字段。
                  </p>
                </div>
              </Card>
            )}
          </div>
        ) : (
          <Card>
            <p className="text-subhead text-muted">正在加载名册…</p>
          </Card>
        )}
      </div>
    </div>
  );
}
