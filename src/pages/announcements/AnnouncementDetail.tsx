import { FileText, Megaphone, Pencil, Pin, Trash2 } from 'lucide-react';
import { Button, Chip } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { roleName } from '@/core/roles';
import type { Announcement } from './types';
import {
  audienceForScope,
  formatDateTime,
  isScheduled,
  renderParagraphs,
  scopeTargetLabel,
  studentName,
} from './helpers';

interface AnnouncementDetailProps {
  open: boolean;
  announcement: Announcement | null;
  canManage: boolean;
  onClose: () => void;
  onEdit: (a: Announcement) => void;
  onDelete: (a: Announcement) => void;
  onUrge: (a: Announcement) => void;
}

export function AnnouncementDetail({
  open,
  announcement,
  canManage,
  onClose,
  onEdit,
  onDelete,
  onUrge,
}: AnnouncementDetailProps) {
  if (!announcement) return null;
  const a = announcement;

  const audience = audienceForScope(a.scope, a.scopeTarget);
  const total = audience.length;
  const readCount = audience.filter((s) => a.readBy.includes(s.id)).length;
  const unread = audience.filter((s) => !a.readBy.includes(s.id));
  const readRate = total > 0 ? Math.round((readCount / total) * 100) : 0;
  const scheduled = isScheduled(a);
  const paragraphs = renderParagraphs(a.content);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={a.title}
      desc={`${roleName(a.authorRole)} · ${a.authorName} · 发布于 ${formatDateTime(a.publishAt)}`}
      width={620}
      footer={
        <>
          {canManage && (
            <Button variant="danger" size="sm" onClick={() => onDelete(a)}>
              <Trash2 size={14} /> 删除
            </Button>
          )}
          {canManage && (
            <Button variant="ghost" size="sm" onClick={() => onEdit(a)}>
              <Pencil size={14} /> 编辑
            </Button>
          )}
          <Button size="sm" onClick={onClose}>
            关闭
          </Button>
        </>
      }
    >
      <div className="grid gap-4 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {a.pinned && (
            <Chip tone="accent">
              <Pin size={10} /> 置顶
            </Chip>
          )}
          {scheduled && (
            <Chip tone="warn">
              定时发布 · {formatDateTime(a.publishAt)}
            </Chip>
          )}
          {a.needReceipt && <Chip tone="ok">需回执</Chip>}
          <Chip tone="muted">{scopeTargetLabel(a.scope, a.scopeTarget)}</Chip>
        </div>

        {a.attachments.length > 0 && (
          <div className="grid gap-1.5">
            {a.attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 rounded-field border border-line bg-surface2 px-3 py-2"
              >
                <FileText size={14} className="text-accent" />
                <span className="text-subhead text-ink">{att.name}</span>
              </div>
            ))}
          </div>
        )}

        <div className="grid gap-2.5">
          {paragraphs.map((p, i) => (
            <p key={i} className="whitespace-pre-line text-body leading-relaxed text-ink">
              {p}
            </p>
          ))}
        </div>

        {a.needReceipt && (
          <div className="rounded-panel border border-line bg-surface2 px-4 py-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone size={15} className="text-accent" />
                <span className="text-headline text-ink">回执统计</span>
              </div>
              <span className="text-subhead text-muted">
                已读 <strong className="text-ink">{readCount}</strong> / {total}
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-pill bg-[rgba(120,120,128,0.16)]">
              <div
                className="h-full rounded-pill bg-ok transition-all duration-500"
                style={{ width: `${readRate}%` }}
              />
            </div>
            <p className="mt-1.5 text-tiny text-faint">阅读率 {readRate}%</p>

            {unread.length > 0 ? (
              canManage ? (
                <div className="mt-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-footnote text-muted">未读名单（{unread.length} 人）</span>
                    <Button size="sm" variant="ghost" onClick={() => onUrge(a)}>
                      一键催读
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {unread.map((s) => (
                      <Chip key={s.id} tone="warn">
                        {studentName(s.id)}
                      </Chip>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-footnote text-muted">
                  还有 {unread.length} 人未读，未读名单仅班长与团支书可见。
                </p>
              )
            ) : (
              <p className="mt-3 text-footnote text-ok">全部已读，无需催读。</p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
