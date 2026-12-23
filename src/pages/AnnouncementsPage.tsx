import { useMemo, useState } from 'react';
import {
  BellRing,
  CalendarClock,
  Megaphone,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  PageHeader,
  Segmented,
  StatBlock,
} from '@/components/ui/primitives';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { can, canDelete, permissionOf, PERMISSION_LABEL } from '@/core/permissions';
import { roleName } from '@/core/roles';
import { rosterName } from '@/core/roster';
import { AiAssistButton } from '@/pages/ai/AiDrawer';
import { AnnouncementEditor } from './announcements/AnnouncementEditor';
import type { EditorDraft } from './announcements/AnnouncementEditor';
import { AnnouncementDetail } from './announcements/AnnouncementDetail';
import { useAnnouncementStore } from './announcements/store';
import type { Announcement } from './announcements/types';
import {
  audienceForScope,
  FIELD_CLASS,
  formatDateTime,
  isScheduled,
  scopeTargetLabel,
  viewerStudentId,
} from './announcements/helpers';

type FilterKey = 'all' | 'receipt' | 'unread' | 'pinned';

function excerpt(content: string, max = 64): string {
  const first = content.split('\n').map((l) => l.trim()).find(Boolean) ?? '';
  return first.length > max ? `${first.slice(0, max)}…` : first;
}

function unreadCount(a: Announcement): number {
  return audienceForScope(a.scope, a.scopeTarget).filter((s) => !a.readBy.includes(s.id)).length;
}

/** 本地日期（toISOString 为 UTC，凌晨会记到前一天） */
function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function AnnouncementsPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const items = useAnnouncementStore((s) => s.items);
  const addItem = useAnnouncementStore((s) => s.addAnnouncement);
  const updateItem = useAnnouncementStore((s) => s.updateAnnouncement);
  const removeItem = useAnnouncementStore((s) => s.removeAnnouncement);
  const markRead = useAnnouncementStore((s) => s.markRead);
  const addTodo = useDataStore((s) => s.addTodo);
  const toast = useToastStore((s) => s.push);

  const perm = permissionOf('announcements', currentRole);
  const canManage = can('announcements', currentRole, 'create');
  const canRemove = canDelete('announcements', currentRole);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [active, setActive] = useState<Announcement | null>(null);

  const myName = rosterName(currentRole);
  const viewerId = viewerStudentId(currentRole);

  /** 可见范围过滤：非管理岗位只能看到发给自己范围内的公告（定时公告到点才出现） */
  const scopedItems = useMemo(() => {
    if (canManage) return items;
    return items.filter((a) => {
      if (isScheduled(a)) return false;
      return audienceForScope(a.scope, a.scopeTarget).some((student) => student.id === viewerId);
    });
  }, [items, canManage, viewerId]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = scopedItems.filter((a) => {
      if (filter === 'receipt' && !a.needReceipt) return false;
      if (filter === 'unread' && unreadCount(a) === 0) return false;
      if (filter === 'pinned' && !a.pinned) return false;
      if (!q) return true;
      return a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q);
    });
    // 置顶优先，其余按发布时间倒序（最新在前）
    list = [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime();
    });
    return list;
  }, [scopedItems, query, filter]);

  const stats = useMemo(() => {
    const published = scopedItems.filter((a) => !isScheduled(a)).length;
    const pending = scopedItems.filter((a) => a.needReceipt && !isScheduled(a) && unreadCount(a) > 0).length;
    return {
      total: scopedItems.length,
      published,
      pending,
      // 定时公告只对管理者有意义（普通读者看不到）
      scheduled: canManage ? items.filter((a) => isScheduled(a)).length : 0,
    };
  }, [scopedItems, items, canManage]);

  const openCreate = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  const openDetail = (a: Announcement) => {
    markRead(a.id, viewerStudentId(currentRole));
    setActive(a);
    setDetailOpen(true);
  };

  const openEdit = (a: Announcement) => {
    setDetailOpen(false);
    setEditing(a);
    setEditorOpen(true);
  };

  const handleSave = (draft: EditorDraft) => {
    if (editing) {
      updateItem(editing.id, {
        title: draft.title.trim(),
        content: draft.content,
        scope: draft.scope,
        scopeTarget: draft.scope === 'class' ? '' : draft.scopeTarget,
        pinned: draft.pinned,
        needReceipt: draft.needReceipt,
        attachments: draft.attachments,
        publishAt: new Date(draft.publishAt).toISOString(),
      });
      toast('公告已更新', { tone: 'ok' });
    } else {
      addItem({
        title: draft.title.trim(),
        content: draft.content,
        authorRole: currentRole,
        authorName: myName,
        scope: draft.scope,
        scopeTarget: draft.scope === 'class' ? '' : draft.scopeTarget,
        pinned: draft.pinned,
        needReceipt: draft.needReceipt,
        attachments: draft.attachments,
        publishAt: new Date(draft.publishAt).toISOString(),
      });
      toast('公告已发布', {
        tone: 'ok',
        desc: draft.needReceipt ? '已开启回执，可在详情中查看已读情况' : undefined,
      });
    }
    setEditorOpen(false);
    setEditing(null);
  };

  const handleDelete = (a: Announcement) => {
    removeItem(a.id);
    setDetailOpen(false);
    setActive(null);
    toast('公告已删除', { tone: 'warn' });
  };

  const handleUrge = (a: Announcement) => {
    const unread = audienceForScope(a.scope, a.scopeTarget).filter((s) => !a.readBy.includes(s.id));
    if (unread.length === 0) {
      toast('全员已读，无需催读', { tone: 'info' });
      return;
    }
    addTodo({
      title: `催读公告：${a.title}`,
      note: `未读 ${unread.length} 人：${unread.map((s) => s.name).join('、')}`,
      date: localToday(),
      remindAt: undefined,
      ownerName: myName,
      sharedWith: [],
      done: false,
    });
    toast('已生成催读待办', {
      tone: 'ok',
      desc: `已向未读的 ${unread.length} 人发起催读提醒`,
    });
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 03 · 事务"
        title="通知公告"
        desc="班长、团支书可发布并设置可见范围，其余岗位阅览。"
        actions={
          <>
            <AiAssistButton module="announcements" />
            <Chip tone={perm === 'none' ? 'muted' : 'accent'}>
              {roleName(currentRole)}：{PERMISSION_LABEL[perm]}
            </Chip>
            {canManage && (
              <Button size="sm" onClick={openCreate}>
                <Plus size={15} /> 新建公告
              </Button>
            )}
          </>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatBlock label="公告总数" value={stats.total} unit="条" />
        <StatBlock label="已发布" value={stats.published} unit="条" tone="ok" />
        <StatBlock
          label="待催读"
          value={stats.pending}
          unit="条"
          tone={stats.pending > 0 ? 'danger' : 'default'}
          hint="需回执且仍有未读"
        />
        <StatBlock label="定时发布" value={stats.scheduled} unit="条" hint="晚于当前时间" />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索公告标题或正文…"
            className={`${FIELD_CLASS} pl-9`}
          />
        </div>
        <Segmented
          value={filter}
          onChange={(v) => setFilter(v as FilterKey)}
          options={[
            { value: 'all', label: '全部' },
            { value: 'receipt', label: '需回执' },
            { value: 'unread', label: '有未读' },
            { value: 'pinned', label: '置顶' },
          ]}
        />
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Megaphone size={22} />}
            title={items.length === 0 ? '还没有公告' : '没有匹配的公告'}
            desc={
              items.length === 0
                ? canManage
                  ? '发布第一条公告，让全班信息有一个统一出口。'
                  : '暂无公告，有新通知时会显示在这里。'
                : '换个关键词或筛选条件试试。'
            }
            action={
              canManage && items.length === 0 ? (
                <Button size="sm" onClick={openCreate}>
                  <Plus size={15} /> 发布公告
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid gap-3">
          {visible.map((a) => {
            const scheduled = isScheduled(a);
            const total = audienceForScope(a.scope, a.scopeTarget).length;
            const read = total - unreadCount(a);
            return (
              <div
                key={a.id}
                className="cursor-pointer"
                onClick={() => openDetail(a)}
              >
                <Card hover padded>
                <div className="flex items-start gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {a.pinned && (
                        <Chip tone="accent">
                          <Pin size={10} /> 置顶
                        </Chip>
                      )}
                      {scheduled && (
                        <Chip tone="warn">
                          <CalendarClock size={10} /> 定时
                        </Chip>
                      )}
                      {a.needReceipt && (
                        <Chip tone="ok">
                          <BellRing size={10} /> 需回执 {read}/{total}
                        </Chip>
                      )}
                      <Chip tone="muted">{scopeTargetLabel(a.scope, a.scopeTarget)}</Chip>
                    </div>
                    <h3 className="mt-2 text-headline text-ink">{a.title}</h3>
                    <p className="mt-1 line-clamp-2 text-subhead text-muted">{excerpt(a.content)}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-footnote text-faint">
                      <span>{roleName(a.authorRole)} · {a.authorName}</span>
                      <span>发布于 {formatDateTime(a.publishAt)}</span>
                      {a.attachments.length > 0 && <span>附件 {a.attachments.length}</span>}
                    </div>
                  </div>
                  {canManage && (
                    <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => openEdit(a)}
                        aria-label="编辑公告"
                        className="icon-btn h-10 w-10 text-muted transition-colors hover:text-accent"
                      >
                        <Pencil size={15} />
                      </button>
                      {canRemove && (
                        <button
                          type="button"
                          onClick={() => handleDelete(a)}
                          aria-label="删除公告"
                          className="icon-btn h-10 w-10 text-muted transition-colors hover:text-danger"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      <AnnouncementEditor
        open={editorOpen}
        initial={editing}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
        onSave={handleSave}
      />

      <AnnouncementDetail
        open={detailOpen}
        announcement={active}
        canManage={canManage}
        onClose={() => {
          setDetailOpen(false);
          setActive(null);
        }}
        onEdit={openEdit}
        onDelete={handleDelete}
        onUrge={handleUrge}
      />
    </div>
  );
}
