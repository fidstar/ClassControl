import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  Link2Off,
  RotateCcw,
  Save,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card, Chip, PageHeader, Switch } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { api } from '@/api/client';
import { ALL_NAV_ITEMS } from '@/core/nav';
import { DEFAULT_ENABLED_ROLES, ROLE_MAP, ROLES, roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';
import type { RoleId, Student } from '@/types';

/** 模块 id → 中文菜单名，避免在设置页直接暴露英文 id */
const MODULE_LABEL: Record<string, string> = Object.fromEntries(
  ALL_NAV_ITEMS.map((item) => [item.module, item.label]),
);

interface Preview {
  roleId: RoleId;
  taskCount: number;
  approvalCount: number;
  memberCount: number;
}

export function RolesPage() {
  const enabledRoles = useAppStore((s) => s.enabledRoles);
  const setEnabledRoles = useAppStore((s) => s.setEnabledRoles);
  const currentRole = useAppStore((s) => s.currentRole);
  const setRole = useAppStore((s) => s.setRole);
  const pushAudit = useAppStore((s) => s.pushAudit);
  const resetRoles = useAppStore((s) => s.resetRoles);
  const auditLogs = useAppStore((s) => s.auditLogs);
  const classInfo = useAppStore((s) => s.classInfo);
  const setClassInfo = useAppStore((s) => s.setClassInfo);
  const codes = useAppStore((s) => s.codes);
  const regenerateRoleCode = useAppStore((s) => s.regenerateRoleCode);
  const regeneratePrefix = useAppStore((s) => s.regeneratePrefix);
  const unbindRole = useAppStore((s) => s.unbindRole);
  const workflowAutoApprove = useAppStore((s) => s.workflowAutoApprove);
  const setWorkflowAutoApprove = useAppStore((s) => s.setWorkflowAutoApprove);
  const toast = useToastStore((s) => s.push);

  const [students, setStudents] = useState<Student[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState<RoleId | null>(null);
  const [infoDraft, setInfoDraft] = useState(classInfo);
  const [showPrefix, setShowPrefix] = useState(false);
  const [revealed, setRevealed] = useState<Partial<Record<RoleId, boolean>>>({});
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    api
      .listStudents()
      .then(setStudents)
      .catch(() => setStudents([]));
  }, []);

  const onDuty = ROLES.filter((role) => enabledRoles.includes(role.id));
  const offDuty = ROLES.filter((role) => !enabledRoles.includes(role.id));

  const memberCount = useMemo(
    () => students.filter((s) => s.roles.length > 0).length,
    [students],
  );

  const countOf = (roleId: RoleId) => students.filter((s) => s.roles.includes(roleId)).length;

  const applyRoles = async (next: RoleId[], auditAction: string, target: string) => {
    try {
      await api.updateEnabledRoles(next);
      setEnabledRoles(next);
      pushAudit({ actor: '演示账号', action: auditAction, target, scope: '全班', result: 'ok' });
    } catch {
      toast('保存失败', { tone: 'danger', desc: '接口未响应，请稍后重试' });
    }
  };

  const requestDisable = async (roleId: RoleId) => {
    if (roleId === 'monitor') {
      toast('班长岗位不可关闭', { tone: 'warn', desc: '系统保留班长作为兜底角色，防止权限锁死' });
      return;
    }
    setLoadingPreview(roleId);
    try {
      const data = await api.handoverPreview(roleId);
      setPreview({
        roleId,
        taskCount: data.taskCount,
        approvalCount: data.approvalCount,
        memberCount: data.memberCount,
      });
    } catch {
      toast('无法获取移交清单', { tone: 'danger' });
    } finally {
      setLoadingPreview(null);
    }
  };

  const confirmDisable = async () => {
    if (!preview) return;
    const roleId = preview.roleId;
    const next = enabledRoles.filter((id) => id !== roleId);
    await applyRoles(
      next,
      '停用岗位并移交权限',
      `${roleName(roleId)} → 移交 ${preview.taskCount} 项任务、${preview.approvalCount} 项审批、${preview.memberCount} 名成员`,
    );
    if (currentRole === roleId) setRole('monitor');
    setPreview(null);
    toast(`${roleName(roleId)} 已停用`, {
      tone: 'ok',
      desc: `权限与 ${preview.taskCount + preview.approvalCount} 项在途事项已移交班长`,
    });
  };

  const enableRole = async (roleId: RoleId) => {
    const next = [...enabledRoles, roleId];
    await applyRoles(next, '启用岗位', roleName(roleId));
    toast(`${roleName(roleId)} 已启用`, { tone: 'ok', desc: '该岗位成员现在可以访问专属模块' });
  };

  /** 清空所有 classcontrol.* 本地持久化数据，回到首次进入的种子状态 */
  const resetDemoData = () => {
    const keys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && key.startsWith('classcontrol.')) keys.push(key);
    }
    keys.forEach((key) => localStorage.removeItem(key));
    location.reload();
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 03 · 岗位与权限"
        title="岗位与权限"
        desc="按班级实际岗位开关。关闭岗位时，其权限、在途任务与审批权会完整移交班长，数据不删除。"
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={resetRoles}>
              <RotateCcw size={14} /> 应用名册推荐配置
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="panel px-5 py-4">
          <p className="text-footnote text-muted">在岗岗位</p>
          <p className="mt-1 text-[30px] font-semibold tabular-nums leading-none text-ink">{onDuty.length}</p>
          <p className="mt-1.5 text-tiny text-faint">共 {ROLES.length} 个内置岗位</p>
        </div>
        <div className="panel px-5 py-4">
          <p className="text-footnote text-muted">未启用</p>
          <p className="mt-1 text-[30px] font-semibold tabular-nums leading-none text-muted">{offDuty.length}</p>
          <p className="mt-1.5 text-tiny text-faint">对应菜单不渲染</p>
        </div>
        <div className="panel px-5 py-4">
          <p className="text-footnote text-muted">有职务成员</p>
          <p className="mt-1 text-[30px] font-semibold tabular-nums leading-none text-ink">
            {memberCount}
            <span className="ml-1 text-footnote font-normal text-faint">/ {students.length} 人</span>
          </p>
          <p className="mt-1.5 text-tiny text-faint">含一人多岗</p>
        </div>
        <div className="panel px-5 py-4">
          <p className="text-footnote text-muted">移交记录</p>
          <p className="mt-1 text-[30px] font-semibold tabular-nums leading-none text-ink">
            {auditLogs.filter((log) => log.action.includes('移交')).length}
          </p>
          <p className="mt-1.5 text-tiny text-faint">均写入审计日志</p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-panel border border-line bg-surface px-4 py-3">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" />
        <p className="text-footnote leading-relaxed text-muted">
          关闭一个岗位会触发<strong className="text-ink">四层拦截 + 权限移交</strong>：导航层隐藏入口、路由层返回 403、服务层返回
          40301、权限层把任务与审批权交给你（班长）。重新开启后可一键交还，历史公告署名不变。
        </p>
      </div>

      <h2 className="mb-3 mt-7 flex items-center gap-2 text-headline text-ink">
        <CheckCircle2 size={16} className="text-ok" /> 在岗岗位
        <span className="text-footnote font-normal text-faint">{onDuty.length}</span>
      </h2>
      <div className="grid gap-3 lg:grid-cols-2">
        {onDuty.map((role) => (
          <div key={role.id} className="panel px-5 py-4">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-headline text-ink">{role.name}</p>
                  {role.id === 'monitor' && <Chip tone="warn">不可关闭</Chip>}
                  <Chip tone="muted">{countOf(role.id)} 人</Chip>
                </div>
                <p className="mt-1 text-footnote leading-relaxed text-muted">{role.desc}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {role.modules.length > 0 ? (
                    role.modules.map((module) => (
                      <span
                        key={module}
                        className="rounded-md bg-[rgba(120,120,128,0.12)] px-1.5 py-0.5 text-tiny text-muted"
                      >
                        {MODULE_LABEL[module] ?? module}
                      </span>
                    ))
                  ) : (
                    <span className="text-tiny text-faint">无专属模块</span>
                  )}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <Switch
                  checked
                  disabled={role.id === 'monitor' || loadingPreview === role.id}
                  onChange={() => requestDisable(role.id)}
                  label={`停用${role.name}`}
                />
                <button
                  type="button"
                  onClick={() => setRole(role.id)}
                  className="flex items-center gap-1 text-tiny text-accent transition-opacity hover:opacity-70"
                >
                  以此身份查看 <ChevronRight size={11} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <h2 className="mb-3 mt-7 flex items-center gap-2 text-headline text-ink">
        <ArrowRightLeft size={16} className="text-muted" /> 未启用岗位
        <span className="text-footnote font-normal text-faint">{offDuty.length}</span>
      </h2>
      <div className="grid gap-3 lg:grid-cols-2">
        {offDuty.map((role) => (
          <div key={role.id} className="panel px-5 py-4" style={{ opacity: 0.72 }}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-headline text-ink">{role.name}</p>
                  <Chip tone="muted">未启用</Chip>
                </div>
                <p className="mt-1 text-footnote leading-relaxed text-muted">{role.desc}</p>
                <p className="mt-2 text-tiny text-faint">
                  开启后该岗位成员才能看到专属模块；若名册中无此职务，建议保持关闭以减少菜单噪音。
                </p>
              </div>
              <Switch checked={false} onChange={() => enableRole(role.id)} label={`启用${role.name}`} />
            </div>
          </div>
        ))}
      </div>

      <h2 className="mb-3 mt-7 flex items-center gap-2 text-headline text-ink">
        <KeyRound size={16} className="text-accent" /> 绑定口令
        <span className="text-footnote font-normal text-faint">10 位大写字母 · 前 5 位班级前缀 · 后 5 位岗位独立</span>
      </h2>
      <Card>
        <div className="flex flex-wrap items-center gap-3 rounded-panel bg-surface2 px-4 py-3">
          <span className="text-footnote text-muted">班级前缀</span>
          <span className="font-mono text-title2 tracking-[0.22em] text-accent">
            {showPrefix ? codes.prefix : '•••••'}
          </span>
          <button
            type="button"
            onClick={() => setShowPrefix((v) => !v)}
            className="flex items-center gap-1 text-tiny text-accent hover:underline"
          >
            {showPrefix ? <EyeOff size={12} /> : <Eye size={12} />}
            {showPrefix ? '隐藏' : '显示'}
          </button>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            onClick={() => {
              const next = regeneratePrefix();
              setShowPrefix(true);
              toast('班级前缀口令已重置', {
                tone: 'warn',
                desc: `新前缀 ${next}，旧口令组合已全部失效`,
              });
            }}
          >
            <RotateCcw size={13} /> 重置前缀
          </Button>
        </div>
        <p className="mt-2 text-tiny leading-relaxed text-faint">
          重置前缀后，所有「前缀 + 岗位口令」的组合立即失效，需要把新口令重新发给各班委。
        </p>

        <div className="mt-4 grid gap-1.5">
          {enabledRoles.map((role) => {
            const code = codes.roleCodes[role] ?? '';
            const isRevealed = Boolean(revealed[role]);
            return (
              <div
                key={role}
                className="flex flex-wrap items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 py-2"
              >
                <span className="w-[74px] shrink-0 text-footnote font-medium text-ink">
                  {roleName(role)}
                </span>
                <span className="font-mono text-footnote tracking-[0.18em] text-muted">
                  {isRevealed ? `${codes.prefix}-${code}` : '•••••-•••••'}
                </span>
                <button
                  type="button"
                  onClick={() => setRevealed((prev) => ({ ...prev, [role]: !prev[role] }))}
                  className="flex items-center gap-1 text-tiny text-accent hover:underline"
                >
                  {isRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
                  {isRevealed ? '隐藏' : '显示'}
                </button>
                <div className="ml-auto flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={() => {
                      const next = regenerateRoleCode(role);
                      setRevealed((prev) => ({ ...prev, [role]: true }));
                      toast(`${roleName(role)} 口令已重置`, {
                        tone: 'ok',
                        desc: `${codes.prefix}-${next}`,
                      });
                    }}
                  >
                    <RotateCcw size={12} /> 重置
                  </Button>
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={() => {
                      unbindRole(role);
                      setRevealed((prev) => ({ ...prev, [role]: false }));
                      toast(`已解绑「${roleName(role)}」`, {
                        tone: 'warn',
                        desc: '岗位与数据保留，口令已重置',
                      });
                    }}
                  >
                    <Link2Off size={12} /> 解绑
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-tiny leading-relaxed text-faint">
          解绑只解除「人」与「岗位」的关系，岗位、权限与历史数据全部保留，但旧口令立即失效。
          绑定入口：<Link to="/bind" className="text-accent hover:underline">/bind</Link>
        </p>
      </Card>

      <h2 className="mb-3 mt-7 flex items-center gap-2 text-headline text-ink">
        <ArrowRightLeft size={16} className="text-muted" /> 工作流审核
      </h2>
      <Card>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-subhead font-medium text-ink">团支书发起的工作流免班长审核</p>
            <p className="mt-1 text-footnote leading-relaxed text-muted">
              默认关闭：团支书创建的流程会停在「待班长审核」，通过后才运行。开启后团支书创建的流程直接生效。
              无论开关状态，只有班长与团支书能搭建工作流。
            </p>
          </div>
          <Switch
            checked={workflowAutoApprove}
            onChange={(next) => {
              setWorkflowAutoApprove(next);
              toast(next ? '已开启免审核' : '已关闭免审核', {
                tone: next ? 'warn' : 'ok',
                desc: next ? '团支书创建的流程将直接运行' : '团支书创建的流程需你审核',
              });
            }}
            label="团支书工作流免审核"
          />
        </div>
      </Card>

      <h2 className="mb-3 mt-7 flex items-center gap-2 text-headline text-ink">
        <Users size={16} className="text-muted" /> 班级信息
      </h2>
      <Card>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ['className', '班级名称'],
              ['term', '当前学期'],
              ['slogan', '班级口号'],
              ['masterName', '班主任'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block">
              <span className="mb-1 block text-footnote text-muted">{label}</span>
              <input
                value={infoDraft[key]}
                onChange={(event) => setInfoDraft({ ...infoDraft, [key]: event.target.value })}
                className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none transition-colors focus:border-accent focus:bg-surface"
              />
            </label>
          ))}
        </div>
        <label className="mt-3 block">
          <span className="mb-1 block text-footnote text-muted">备注</span>
          <textarea
            value={infoDraft.note}
            onChange={(event) => setInfoDraft({ ...infoDraft, note: event.target.value })}
            rows={3}
            className="w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-subhead text-ink outline-none transition-colors focus:border-accent focus:bg-surface"
          />
        </label>
        <div className="mt-3 flex items-center gap-2.5">
          <Button
            size="sm"
            onClick={() => {
              setClassInfo(infoDraft);
              pushAudit({
                actor: '演示账号',
                action: '更新班级信息',
                target: infoDraft.className,
                scope: '全班',
                result: 'ok',
              });
              toast('班级信息已保存', { tone: 'ok' });
            }}
          >
            <Save size={14} /> 保存
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setInfoDraft(classInfo)}>
            还原
          </Button>
        </div>
      </Card>

      <Card className="mt-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-headline text-ink">最近的权限变更</h2>
            <p className="mt-0.5 text-footnote text-muted">每一次开关与移交都会写入审计日志</p>
          </div>
          <Link to="/audit" className="flex items-center gap-1 text-footnote text-accent hover:underline">
            查看全部 <ChevronRight size={12} />
          </Link>
        </div>
        <div className="mt-4 grid gap-2">
          {auditLogs.slice(0, 4).map((log) => (
            <div key={log.id} className="flex items-start gap-3 rounded-[10px] bg-surface2 px-3 py-2.5">
              <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <div className="min-w-0 flex-1">
                <p className="text-footnote text-ink">
                  {log.action} · <span className="text-muted">{log.target}</span>
                </p>
                <p className="text-tiny text-faint">
                  {new Date(log.at).toLocaleString('zh-CN')} · {log.actor}
                </p>
              </div>
            </div>
          ))}
          {auditLogs.length === 0 && (
            <div className="flex items-center gap-2 rounded-[10px] bg-surface2 px-3 py-3 text-footnote text-muted">
              <Users size={14} /> 暂无变更记录，试着关闭一个岗位看看
            </div>
          )}
        </div>
      </Card>

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview ? `停用「${roleName(preview.roleId)}」并移交权限` : '停用岗位'}
        desc="以下事项将立即转由班长接管，数据本身不会被删除"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
              取消
            </Button>
            <Button variant="danger" size="sm" onClick={confirmDisable}>
              确认停用并移交
            </Button>
          </>
        }
      >
        {preview && (
          <div className="grid gap-2.5 pb-2">
            <Row label="进行中的任务" value={`${preview.taskCount} 项`} />
            <Row label="待审批事项" value={`${preview.approvalCount} 项`} />
            <Row label="已任命成员" value={`${preview.memberCount} 人`} />
            <Row label="专属模块" value={ROLE_MAP[preview.roleId].modules.join('、') || '无'} />
            <Row label="权限范围" value="全部移交班长" />
            <div className="mt-1 flex items-start gap-2 rounded-panel bg-[rgba(255,149,0,0.12)] px-3 py-2.5">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" />
              <p className="text-tiny leading-relaxed text-ink">
                关闭后，导航入口消失、直接访问 URL 返回 403，接口返回 40301。重新开启不会自动交还，需要你在设置中手动操作。
              </p>
            </div>
          </div>
        )}
      </Modal>

      <p className="mt-6 text-tiny leading-relaxed text-faint">
        内置 {ROLES.length} 个岗位，默认在岗 {DEFAULT_ENABLED_ROLES.length} 个。岗位与成员是多对多关系：一人可多岗，
        一个岗位可多人；班长岗位始终保留，防止权限锁死。
      </p>

      <Card className="mt-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-headline text-ink">重置演示数据</h2>
            <p className="mt-0.5 max-w-[52ch] text-footnote leading-relaxed text-muted">
              清空本机保存的全部演示数据，回到最初的种子状态。只影响当前浏览器，不动仓库与线上接口。
            </p>
          </div>
          <Button variant="danger" size="sm" onClick={() => setResetOpen(true)}>
            <AlertTriangle size={14} /> 重置演示数据
          </Button>
        </div>
      </Card>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="重置演示数据"
        desc="以下本地数据会被永久删除，无法恢复"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setResetOpen(false)}>
              取消
            </Button>
            <Button variant="danger" size="sm" onClick={resetDemoData}>
              确认清空并刷新
            </Button>
          </>
        }
      >
        <div className="grid gap-2.5 pb-2">
          <Row label="范围" value="本浏览器 classcontrol.* 全部键" />
          <Row label="包含" value="待办、公告、任务、成绩、点名、班费、评价、岗位配置" />
          <div className="mt-1 flex items-start gap-2 rounded-panel bg-[rgba(255,59,48,0.1)] px-3 py-2.5">
            <AlertTriangle size={14} className="mt-0.5 shrink-0 text-danger" />
            <p className="text-tiny leading-relaxed text-ink">
              确认后立即清空并刷新页面，未导出或未截图的内容将无法找回。
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-[10px] bg-surface2 px-3.5 py-2.5">
      <span className="text-footnote text-muted">{label}</span>
      <span className="text-footnote font-medium text-ink">{value}</span>
    </div>
  );
}
