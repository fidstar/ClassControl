import { Contact, Lock, Mail, Save, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button, Card, Chip, PageHeader } from '@/components/ui/primitives';
import { api } from '@/api/client';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { roleName } from '@/core/roles';
import type { RoleId, Student } from '@/types';

interface FieldGroup {
  key: string;
  label: string;
  owner: RoleId;
  hint: string;
}

const GROUPS: FieldGroup[] = [
  { key: 'academic', label: '学情分析', owner: 'academic', hint: '成绩趋势、薄弱科目、学习建议' },
  { key: 'emotion', label: '情绪画像', owner: 'psych', hint: '观察记录、关怀跟进（不做诊断）' },
  { key: 'welfare', label: '公益参与', owner: 'welfare', hint: '志愿服务时长、公益项目' },
  { key: 'life', label: '生活与宿舍', owner: 'life', hint: '宿舍表现、生活备注' },
  { key: 'artsport', label: '文体特长', owner: 'artsport', hint: '兴趣、特长、活动参与' },
  { key: 'sports', label: '体育表现', owner: 'sports', hint: '体测成绩、运动记录' },
  { key: 'publicity', label: '宣传素材', owner: 'publicity', hint: '作品、可授权照片' },
  { key: 'organize', label: '组织经历', owner: 'organize', hint: '活动组织与分工记录' },
  { key: 'girls', label: '女生相关', owner: 'girls', hint: '受限字段，仅女生委员与本人可见' },
  { key: 'dormNote', label: '寝室备注', owner: 'dormhead', hint: '本寝室成员备注' },
];

export function ProfilesPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const entries = useDataStore((s) => s.profileEntries);
  const setProfileEntry = useDataStore((s) => s.setProfileEntry);
  const toast = useToastStore((s) => s.push);

  const [students, setStudents] = useState<Student[]>([]);
  const [keyword, setKeyword] = useState('');
  const [selectedId, setSelectedId] = useState('stu-01');
  const [draft, setDraft] = useState<Record<string, string>>({});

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

  const student = students.find((item) => item.id === selectedId) ?? students[0];

  const readable =
    currentRole === 'monitor' || currentRole === 'secretary'
      ? GROUPS
      : GROUPS.filter((group) => group.owner === currentRole);

  const groupText = (key: string) =>
    draft[key] ??
    entries.find((entry) => entry.studentId === student?.id && entry.group === key)?.text ??
    '';

  const save = (group: FieldGroup) => {
    if (!student) return;
    const text = (draft[group.key] ?? '').trim();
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
    toast(`已保存「${group.label}」`, { tone: 'ok', desc: `${student.name} · ${roleName(currentRole)}` });
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 档案"
        title="同学档案"
        desc="档案按字段组分工：每个岗位只能编辑本岗位负责的一组；班长与团支书可查看全部字段但不可编辑。"
        actions={<Chip tone="muted">{roleName(currentRole)}</Chip>}
      />

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card padded={false} className="overflow-hidden">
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
          <div className="max-h-[560px] overflow-y-auto">
            {filtered.map((item) => (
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
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[rgba(120,120,128,0.16)] text-tiny text-muted">
                  {item.name.slice(-2, -1)}
                </span>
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
          <div className="grid gap-3">
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-title2 text-ink">{student.name}</h2>
                    {student.roles.length > 0 &&
                      student.roles.map((role) => (
                        <Chip key={role} tone="accent">
                          {roleName(role)}
                        </Chip>
                      ))}
                  </div>
                  <p className="mt-1 text-footnote text-muted">
                    学号 {student.studentNo} · {student.gender === 'male' ? '男' : '女'} · {student.dorm}
                  </p>
                </div>
                <Chip tone="muted">基础信息在名册中维护</Chip>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="flex items-center gap-2 rounded-panel bg-surface2 px-3 py-2">
                  <Mail size={13} className="text-faint" />
                  <span className="text-footnote text-muted">{student.phone || '未填写'}</span>
                </div>
                <div className="flex items-center gap-2 rounded-panel bg-surface2 px-3 py-2">
                  <Contact size={13} className="text-faint" />
                  <span className="text-footnote text-muted">籍贯 {student.hometown || '未填写'}</span>
                </div>
              </div>
            </Card>

            {readable.map((group) => {
              const canEditGroup = currentRole === group.owner;
              const text = groupText(group.key);
              return (
                <Card key={group.key}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-headline text-ink">{group.label}</h3>
                      <Chip tone={canEditGroup ? 'ok' : 'muted'}>
                        {canEditGroup ? '可编辑' : `由${roleName(group.owner)}维护`}
                      </Chip>
                    </div>
                    {!canEditGroup && (
                      <span className="flex items-center gap-1 text-tiny text-faint">
                        <Lock size={11} /> 只读
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-tiny text-faint">{group.hint}</p>

                  {canEditGroup ? (
                    <>
                      <textarea
                        rows={3}
                        value={groupText(group.key)}
                        onChange={(event) => setDraft({ ...draft, [group.key]: event.target.value })}
                        placeholder={`记录${group.label}相关内容…`}
                        className="mt-3 w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-subhead leading-relaxed text-ink outline-none focus:border-accent focus:bg-surface"
                      />
                      <div className="mt-2 flex items-center gap-2">
                        <Button size="sm" onClick={() => save(group)}>
                          <Save size={13} /> 保存
                        </Button>
                        <span className="text-tiny text-faint">仅本岗位可见编辑入口</span>
                      </div>
                    </>
                  ) : (
                    <p
                      className={`mt-3 rounded-field px-3 py-2.5 text-subhead leading-relaxed ${
                        text ? 'bg-surface2 text-ink' : 'bg-surface2 text-faint'
                      }`}
                    >
                      {text || '暂无记录'}
                    </p>
                  )}
                </Card>
              );
            })}

            {readable.length === 0 && (
              <Card>
                <p className="text-subhead text-muted">
                  当前岗位没有可编辑的档案字段。班长与团支书可查看全部字段但不可编辑。
                </p>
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
