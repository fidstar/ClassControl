import { ArrowRight, Check, ClipboardList, Clock, Plus, ShieldAlert, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Card, Chip, EmptyState, PageHeader } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { roleName } from '@/core/roles';
import { rosterName } from '@/core/roster';
import type { RoleId } from '@/types';

interface TemplateNode {
  title: string;
  ownerRole: RoleId;
}

const TEMPLATES: { name: string; nodes: TemplateNode[] }[] = [
  {
    name: '评奖助学金',
    nodes: [
      { title: '发布评定通知', ownerRole: 'secretary' },
      { title: '收集申请材料', ownerRole: 'organize' },
      { title: '核算学业成绩', ownerRole: 'academic' },
      { title: '班委评议与汇总', ownerRole: 'monitor' },
      { title: '公示与归档', ownerRole: 'monitor' },
    ],
  },
  {
    name: '团日活动',
    nodes: [
      { title: '确定主题与分工', ownerRole: 'secretary' },
      { title: '物料准备', ownerRole: 'organize' },
      { title: '活动开展', ownerRole: 'artsport' },
      { title: '宣传稿与材料提交', ownerRole: 'publicity' },
    ],
  },
  {
    name: '心理普查',
    nodes: [
      { title: '发布普查通知', ownerRole: 'secretary' },
      { title: '组织填写', ownerRole: 'psych' },
      { title: '数据核对', ownerRole: 'psych' },
      { title: '关怀跟进', ownerRole: 'welfare' },
    ],
  },
  {
    name: '宿舍卫生检查',
    nodes: [
      { title: '排班与通知', ownerRole: 'life' },
      { title: '现场检查评分', ownerRole: 'dormhead' },
      { title: '成绩录入', ownerRole: 'life' },
      { title: '不合格寝室整改', ownerRole: 'life' },
    ],
  },
  {
    name: '期末成绩分析',
    nodes: [
      { title: '收集成绩', ownerRole: 'academic' },
      { title: '导入与分析', ownerRole: 'academic' },
      { title: '需关注名单沟通', ownerRole: 'monitor' },
    ],
  },
];

const STATUS_LABEL: Record<string, string> = {
  pending_review: '待班长审核',
  running: '进行中',
  rejected: '已驳回',
  done: '已完成',
};

const STATUS_TONE: Record<string, 'warn' | 'accent' | 'danger' | 'ok'> = {
  pending_review: 'warn',
  running: 'accent',
  rejected: 'danger',
  done: 'ok',
};

/** 流程已运行天数（节点没有独立时间戳，统一按创建时间估算） */
function elapsedDays(iso: string): number {
  const start = new Date(iso).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.floor((Date.now() - start) / 86400000));
}

export function WorkflowPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const autoApprove = useAppStore((s) => s.workflowAutoApprove);
  const pushAudit = useAppStore((s) => s.pushAudit);
  const workflows = useDataStore((s) => s.workflows);
  const addWorkflow = useDataStore((s) => s.addWorkflow);
  const reviewWorkflow = useDataStore((s) => s.reviewWorkflow);
  const completeNode = useDataStore((s) => s.completeNode);
  const toast = useToastStore((s) => s.push);

  const canBuild = currentRole === 'monitor' || currentRole === 'secretary';
  const [open, setOpen] = useState(false);
  const [template, setTemplate] = useState(TEMPLATES[0].name);
  const [title, setTitle] = useState('');
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const pending = useMemo(
    () => workflows.filter((run) => run.status === 'pending_review'),
    [workflows],
  );

  const create = () => {
    const tpl = TEMPLATES.find((item) => item.name === template)!;
    const name = title.trim() || `${tpl.name} · ${new Date().toLocaleDateString('zh-CN')}`;
    const status: 'running' | 'pending_review' =
      currentRole === 'monitor' || (currentRole === 'secretary' && autoApprove) ? 'running' : 'pending_review';

    addWorkflow({
      title: name,
      template: tpl.name,
      createdBy: currentRole,
      createdByName: rosterName(currentRole),
      status,
      nodes: tpl.nodes.map((node, index) => ({
        id: `n${index + 1}`,
        title: node.title,
        ownerRole: node.ownerRole,
        status: index === 0 ? 'doing' : 'pending',
        days: 0,
      })),
    });
    pushAudit({
      actor: rosterName(currentRole),
      action: status === 'running' ? '创建并启动工作流' : '创建工作流并提交审核',
      target: name,
      scope: '全班',
      result: 'ok',
    });
    setOpen(false);
    setTitle('');
    toast(status === 'running' ? '流程已启动' : '已提交班长审核', {
      tone: status === 'running' ? 'ok' : 'warn',
      desc:
        status === 'pending_review'
          ? '团支书发起的流程需班长审核通过后才会运行'
          : autoApprove && currentRole === 'secretary'
            ? '班长已为你开启免审核'
            : undefined,
    });
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 工作流"
        title="串联工作流"
        desc="只有班长与团支书可以搭建流程；团支书发起的流程默认需要班长审核，班长可在设置中为其开放免审核。"
        actions={
          canBuild ? (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus size={15} /> 新建流程
            </Button>
          ) : (
            <Chip tone="muted">当前岗位无搭建权限</Chip>
          )
        }
      />

      {currentRole === 'monitor' && pending.length > 0 && (
        <Card className="mb-4 border-[rgba(255,149,0,0.35)]">
          <div className="flex items-center gap-2">
            <ShieldAlert size={16} className="text-warn" />
            <h2 className="text-headline text-ink">待我审核（{pending.length}）</h2>
          </div>
          <div className="mt-3 grid gap-2">
            {pending.map((run) => (
              <div key={run.id} className="rounded-panel bg-surface2 px-3.5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-subhead font-medium text-ink">{run.title}</p>
                  <Chip tone="warn">团支书发起</Chip>
                  <Chip tone="muted">{run.createdByName}</Chip>
                </div>
                <p className="mt-1 text-footnote text-muted">
                  {run.nodes.length} 个节点 · 启动后自动通知各节点负责人
                </p>
                <div className="mt-2.5 flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      reviewWorkflow(run.id, true);
                      pushAudit({
                        actor: '班长',
                        action: '审核通过工作流',
                        target: run.title,
                        scope: '工作流',
                        result: 'ok',
                      });
                      toast('已通过，流程进入运行', { tone: 'ok' });
                    }}
                  >
                    <Check size={14} /> 通过并启动
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setRejecting(run.id)}>
                    <X size={14} /> 驳回
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {workflows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardList size={20} />}
            title="还没有流程"
            desc="从模板新建一个流程，例如评奖助学金、团日活动或宿舍卫生检查。"
            action={
              canBuild ? (
                <Button size="sm" onClick={() => setOpen(true)}>
                  <Plus size={14} /> 新建流程
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid gap-3">
          {workflows.map((run) => {
            const myNodes = run.nodes.filter((node) => node.ownerRole === currentRole);
            const visibleNodes = currentRole === 'monitor' || currentRole === 'secretary' ? run.nodes : myNodes;
            const stuck = run.nodes.filter((node) => node.status !== 'done').sort((a, b) => b.days - a.days)[0];
            return (
              <Card key={run.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-headline text-ink">{run.title}</h2>
                      <Chip tone={STATUS_TONE[run.status]}>{STATUS_LABEL[run.status]}</Chip>
                      <Chip tone="muted">模板：{run.template}</Chip>
                    </div>
                    <p className="mt-1 text-footnote text-muted">
                      发起人 {run.createdByName}（{roleName(run.createdBy)}） · 创建于{' '}
                      {new Date(run.createdAt).toLocaleDateString('zh-CN')}
                    </p>
                    {run.reviewNote && <p className="mt-1 text-footnote text-danger">驳回原因：{run.reviewNote}</p>}
                  </div>
                  {stuck && run.status === 'running' && (
                    <Chip tone="warn">
                      <Clock size={11} /> 卡在「{stuck.title}」· 已运行 {elapsedDays(run.createdAt)} 天
                    </Chip>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {visibleNodes.map((node, index) => (
                    <div key={node.id} className="flex items-center gap-1.5">
                      {index > 0 && <ArrowRight size={13} className="text-faint" />}
                      <div
                        className={`rounded-panel border px-2.5 py-1.5 ${
                          node.status === 'done'
                            ? 'border-[rgba(52,199,89,0.3)] bg-[rgba(52,199,89,0.08)]'
                            : node.status === 'doing'
                              ? 'border-[rgba(0,113,227,0.3)] bg-accentSoft'
                              : 'border-line bg-surface2'
                        }`}
                      >
                        <p className="text-tiny text-ink">{node.title}</p>
                        <p className="text-[10px] text-faint">
                          {roleName(node.ownerRole)} ·{' '}
                          {node.status === 'done' ? '已完成' : node.status === 'doing' ? '进行中' : '未开始'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {run.status === 'running' && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {visibleNodes
                      .filter((node) => node.status !== 'done')
                      .slice(0, 1)
                      .map((node) =>
                        node.ownerRole === currentRole || currentRole === 'monitor' ? (
                          <Button
                            key={node.id}
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              completeNode(run.id, node.id);
                              toast(`已完成「${node.title}」`, { tone: 'ok' });
                            }}
                          >
                            <Check size={13} /> 完成「{node.title}」
                          </Button>
                        ) : (
                          <Chip key={node.id} tone="muted">
                            等待 {roleName(node.ownerRole)} 处理
                          </Chip>
                        ),
                      )}
                  </div>
                )}
                {run.status === 'pending_review' && currentRole !== 'monitor' && (
                  <p className="mt-3 text-footnote text-warn">流程待班长审核，通过后才会开始运行。</p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="新建工作流"
        desc={
          currentRole === 'secretary' && !autoApprove
            ? '你发起的流程需要班长审核通过后才会运行'
            : '选择模板后将自动生成节点与负责人'
        }
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              取消
            </Button>
            <Button size="sm" onClick={create}>
              创建流程
            </Button>
          </>
        }
      >
        <div className="grid gap-3 pb-2">
          <label className="block">
            <span className="mb-1 block text-footnote text-muted">流程名称</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="留空则按模板自动命名"
              className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead outline-none focus:border-accent focus:bg-surface"
            />
          </label>
          <div>
            <span className="mb-1.5 block text-footnote text-muted">选择模板</span>
            <div className="grid gap-1.5">
              {TEMPLATES.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setTemplate(item.name)}
                  className={`flex items-center gap-2 rounded-panel border px-3 py-2 text-left transition-colors ${
                    template === item.name
                      ? 'border-accent bg-accentSoft'
                      : 'border-line hover:border-lineStrong'
                  }`}
                >
                  <span className="flex-1 text-subhead text-ink">{item.name}</span>
                  <span className="text-tiny text-faint">{item.nodes.length} 个节点</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title="驳回流程"
        desc="请说明需要修改的地方，团支书可据此调整后重新提交"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setRejecting(null)}>
              取消
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (rejecting) {
                  reviewWorkflow(rejecting, false, rejectNote || '请补充节点负责人');
                  toast('已驳回', { tone: 'warn' });
                }
                setRejecting(null);
                setRejectNote('');
              }}
            >
              确认驳回
            </Button>
          </>
        }
      >
        <textarea
          rows={3}
          value={rejectNote}
          onChange={(event) => setRejectNote(event.target.value)}
          placeholder="例如：材料收集节点缺少负责人"
          className="mb-2 w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-subhead outline-none focus:border-accent focus:bg-surface"
        />
      </Modal>
    </div>
  );
}
