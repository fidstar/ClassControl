import { ScrollText } from 'lucide-react';
import { Card, Chip, EmptyState, PageHeader } from '@/components/ui/primitives';
import { useAppStore } from '@/store/appStore';
import { roleName } from '@/core/roles';

export function AuditPage() {
  const logs = useAppStore((s) => s.auditLogs);
  const currentRole = useAppStore((s) => s.currentRole);

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 03 · 审计"
        title="审计日志"
        desc="岗位开关、权限移交、敏感数据查看与配置变更都会留痕，用于责任追溯与交接。"
        actions={<Chip tone="muted">当前身份：{roleName(currentRole)}</Chip>}
      />

      <Card padded={false}>
        {logs.length === 0 ? (
          <EmptyState
            icon={<ScrollText size={20} />}
            title="还没有审计记录"
            desc="去「岗位与权限」关闭一个岗位，或切换一次身份视角，记录会实时出现在这里。"
          />
        ) : (
          <div>
            <div className="hidden grid-cols-[150px_1fr_1fr_90px] gap-3 border-b border-line px-5 py-2.5 text-tiny uppercase tracking-[0.1em] text-faint md:grid">
              <span>时间</span>
              <span>动作</span>
              <span>对象</span>
              <span className="text-right">结果</span>
            </div>
            {logs.map((log) => (
              <div
                key={log.id}
                className="grid gap-1 border-b border-line px-5 py-3 last:border-b-0 md:grid-cols-[150px_1fr_1fr_90px] md:items-center md:gap-3"
              >
                <span className="font-mono text-tiny text-faint">
                  {new Date(log.at).toLocaleString('zh-CN', { hour12: false })}
                </span>
                <span className="text-footnote text-ink">{log.action}</span>
                <span className="min-w-0 truncate text-footnote text-muted">{log.target}</span>
                <span className="md:text-right">
                  <Chip tone={log.result === 'ok' ? 'ok' : 'danger'}>
                    {log.result === 'ok' ? '成功' : '失败'}
                  </Chip>
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <p className="mt-4 text-tiny leading-relaxed text-faint">
        日志仅保留最近 100 条（前端演示阶段存于本地）；接入后端后按天分文件归档，可同步到班级 Git 私有仓库。
      </p>
    </div>
  );
}
