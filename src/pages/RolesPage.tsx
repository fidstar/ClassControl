import { AlertTriangle, ArrowRightLeft, CheckCircle2, Eye, EyeOff, KeyRound, Link2Off, RotateCcw, Save, ShieldCheck, Store, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Chip, PageHeader, Switch } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { ServerError } from '@/api/server';
import { ALL_NAV_ITEMS } from '@/core/nav';
import { ROLES, roleName } from '@/core/roles';
import { IS_DEMO } from '@/demo/config';
import { clearDemoBinding, demoTakenRoles } from '@/demo/bindings';
import { DEMO_CODES, DEMO_PREFIX } from '@/demo/people';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useTaskStore } from '@/pages/tasks/store';
import { useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';
import type { RoleId } from '@/types';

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
  const currentRole = useAppStore((s) => s.currentRole);
  const pushAudit = useAppStore((s) => s.pushAudit);
  const auditLogs = useAppStore((s) => s.auditLogs);
  const classInfo = useAppStore((s) => s.classInfo);
  const setClassInfo = useAppStore((s) => s.setClassInfo);
  const workflowAutoApprove = useAppStore((s) => s.workflowAutoApprove);
  const setWorkflowAutoApprove = useAppStore((s) => s.setWorkflowAutoApprove);
  const students = useDataStore((s) => s.students);
  const tasks = useTaskStore((s) => s.items);
  const workflows = useDataStore((s) => s.workflows);
  const toast = useToastStore((s) => s.push);
  const patchClass = useSessionStore((s) => s.patchClass);
  const refreshClass = useSessionStore((s) => s.refreshClass);
  const prefix = useSessionStore((s) => s.prefix);
  const roleCodes = useSessionStore((s) => s.roleCodes);
  const boundRoles = useSessionStore((s) => s.boundRoles);
  /** 演示环境用内置口令展示，正式环境用班长从服务端拉取的口令 */
  const shownPrefix = IS_DEMO ? DEMO_PREFIX : prefix;
  const shownCodes = IS_DEMO ? DEMO_CODES : roleCodes;
  const [demoBound, setDemoBound] = useState<string[]>(() => (IS_DEMO ? demoTakenRoles() : []));
  const bound: string[] = IS_DEMO ? demoBound : boundRoles;

  const [preview, setPreview] = useState<Preview | null>(null);
  const [infoDraft, setInfoDraft] = useState(classInfo);
  const [showPrefix, setShowPrefix] = useState(false);
  const [revealed, setRevealed] = useState<Partial<Record<RoleId, boolean>>>({});
  const [savingInfo, setSavingInfo] = useState(false);

  useEffect(() => {
    // 班长登录后需要拿到班级前缀与各岗位口令；演示环境没有服务端，用内置口令
    if (IS_DEMO) return;
    void refreshClass().catch(() => undefined);
  }, [refreshClass]);

  useEffect(() => {
    setInfoDraft(classInfo);
  }, [classInfo]);

  const onDuty = ROLES.filter((role) => enabledRoles.includes(role.id));
  const offDuty = ROLES.filter((role) => !enabledRoles.includes(role.id));
  const memberCount = useMemo(() => students.filter((s) => s.roles.length > 0).length, [students]);
  const countOf = (roleId: RoleId) => students.filter((s) => s.roles.includes(roleId)).length;

  const patchRoles = async (next: RoleId[], auditAction: string, target: string): Promise<boolean> => {
    if (IS_DEMO) {
      // 演示环境直接改本地状态，保证岗位开关、权限变化等交互都能体验
      useAppStore.setState({ enabledRoles: next });
      pushAudit({ actor: '班长', action: auditAction, target, scope: '全班', result: 'ok' });
      return true;
    }
    try {
      await patchClass({ enabledRoles: next });
      pushAudit({ actor: '班长', action: auditAction, target, scope: '全班', result: 'ok' });
      return true;
    } catch (error) {
      toast('保存失败', {
        tone: 'danger',
        desc: error instanceof ServerError ? error.message : '请检查网络后重试',
      });
      return false;
    }
  };

  const requestDisable = (roleId: RoleId) => {
    if (roleId === 'monitor') {
      toast('班长岗位不可关闭', { tone: 'warn', desc: '系统保留班长作为兜底角色，防止权限锁死' });
      return;
    }
    const holders = students.filter((s) => s.roles.includes(roleId)).map((s) => s.name);
    setPreview({
      roleId,
      taskCount: tasks.filter(
        (task) => task.status !== 'done' && task.owners.some((owner) => holders.includes(owner)),
      ).length,
      approvalCount: workflows.filter(
        (run) => run.status === 'pending_review' && run.nodes.some((node) => node.ownerRole === roleId),
      ).length,
      memberCount: holders.length,
    });
  };

  const confirmDisable = async () => {
    if (!preview) return;
    const roleId = preview.roleId;
    const ok = await patchRoles(
      enabledRoles.filter((id) => id !== roleId),
      '停用岗位并移交权限',
      `${roleName(roleId)} → 移交 ${preview.taskCount} 项任务、${preview.approvalCount} 项审批、${preview.memberCount} 名成员`,
    );
    setPreview(null);
    if (!ok) return;
    if (currentRole === roleId) {
      toast('当前身份已被停用', { tone: 'warn', desc: '请使用班长口令重新登录' });
      useSessionStore.getState().logout();
    }
    toast(`${roleName(roleId)} 已停用`, {
      tone: 'ok',
      desc: `权限与 ${preview.taskCount + preview.approvalCount} 项在途事项已移交班长`,
    });
  };

  const enableRole = async (roleId: RoleId) => {
    if (!(await patchRoles([...enabledRoles, roleId], '启用岗位', roleName(roleId)))) return;
    toast(`${roleName(roleId)} 已启用`, { tone: 'ok' });
  };

  const applyRosterRoles = async () => {
    const present = new Set<RoleId>(['monitor']);
    students.forEach((student) => student.roles.forEach((role) => present.add(role)));
    if (present.size <= 1) {
      toast('名册里还没有职务信息', { tone: 'warn', desc: '先导入名册，再按名册启用岗位' });
      return;
    }
    if (!(await patchRoles(Array.from(present), '按名册启用岗位', `${present.size} 个岗位`))) return;
    toast('已按名册启用岗位', { tone: 'ok', desc: `共启用 ${present.size} 个岗位` });
  };

  const rotateRoleCode = async (roleId: RoleId) => {
    // 已绑定账号的岗位：换口令等于把在岗班委锁在门外，必须先注销
    if (bound.includes(roleId)) {
      toast('该岗位已绑定账号', {
        tone: 'warn',
        desc: '先「注销岗位」解除绑定，再发放新口令；否则该班委将无法登录',
      });
      return;
    }
    if (IS_DEMO) {
      toast('演示环境口令固定，不做实际重置', { tone: 'warn' });
      return;
    }
    try {
      await patchClass({ rotateRole: roleId });
      setRevealed((prev) => ({ ...prev, [roleId]: true }));
      pushAudit({
        actor: '班长',
        action: '重置岗位口令',
        target: roleName(roleId),
        scope: '口令',
        result: 'ok',
      });
      const next = useSessionStore.getState().roleCodes?.[roleId] ?? '';
      toast(`${roleName(roleId)} 口令已重置`, {
        tone: 'ok',
        desc: `新口令 ${useSessionStore.getState().prefix}-${next}`,
      });
    } catch (error) {
      toast('操作失败', { tone: 'danger', desc: error instanceof ServerError ? error.message : '请稍后重试' });
    }
  };

  /** 注销岗位：清除密码绑定并同时换新口令，之后该班委才能重新绑定 */
  const unbindRole = async (roleId: RoleId) => {
    if (IS_DEMO) {
      clearDemoBinding(roleId);
      setDemoBound(demoTakenRoles());
      toast(`已注销「${roleName(roleId)}」`, { tone: 'warn', desc: '演示环境的密码绑定已清除' });
      return;
    }
    try {
      await patchClass({ unbindRole: roleId });
      setRevealed((prev) => ({ ...prev, [roleId]: true }));
      pushAudit({
        actor: '班长',
        action: '注销岗位绑定',
        target: roleName(roleId),
        scope: '口令',
        result: 'ok',
      });
      const next = useSessionStore.getState().roleCodes?.[roleId] ?? '';
      toast(`已注销「${roleName(roleId)}」`, {
        tone: 'warn',
        desc: `密码已清除，新口令 ${useSessionStore.getState().prefix}-${next}`,
      });
    } catch (error) {
      toast('操作失败', { tone: 'danger', desc: error instanceof ServerError ? error.message : '请稍后重试' });
    }
  };

  const rotatePrefix = async () => {
    if (IS_DEMO) {
      setShowPrefix(true);
      toast('演示环境前缀固定，不做实际重置', { tone: 'warn' });
      return;
    }
    try {
      await patchClass({ rotatePrefix: true });
      setShowPrefix(true);
      pushAudit({ actor: '班长', action: '重置班级前缀口令', target: '全部岗位', scope: '口令', result: 'ok' });
      toast('班级前缀已重置', { tone: 'warn', desc: '所有旧口令组合立即失效，请重新发放' });
    } catch (error) {
      toast('重置失败', { tone: 'danger', desc: error instanceof ServerError ? error.message : '请稍后重试' });
    }
  };

  const saveInfo = async () => {
    if (!infoDraft.className.trim()) {
      toast('班级名称不能为空', { tone: 'warn' });
      return;
    }
    setSavingInfo(true);
    if (IS_DEMO) {
      setClassInfo(infoDraft);
      pushAudit({ actor: '班长', action: '更新班级信息', target: infoDraft.className, scope: '全班', result: 'ok' });
      toast('班级信息已保存', { tone: 'ok' });
      setSavingInfo(false);
      return;
    }
    try {
      await patchClass({ className: infoDraft.className.trim(), term: infoDraft.term.trim() });
      setClassInfo(infoDraft);
      pushAudit({ actor: '班长', action: '更新班级信息', target: infoDraft.className, scope: '全班', result: 'ok' });
      toast('班级信息已保存', { tone: 'ok' });
    } catch (error) {
      toast('保存失败', { tone: 'danger', desc: error instanceof ServerError ? error.message : '请稍后重试' });
    } finally {
      setSavingInfo(false);
    }
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="设置 · 岗位与权限"
        title="岗位与权限"
        actions={
          <Button variant="ghost" size="sm" onClick={applyRosterRoles}>
            <RotateCcw size={14} /> 按名册启用
          </Button>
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
          关闭岗位会同时隐藏菜单、拦截路由，并把在途任务与审批移交班长；数据不删除，随时可重新开启。
        </p>
      </div>

      {currentRole === 'monitor' && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-panel border border-line bg-surface px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Store size={16} className="shrink-0 text-accent" />
            <p className="min-w-0 text-footnote text-muted">班级数据存放在你自己的 Gitee 仓库，令牌只保存在服务端</p>
          </div>
          <Link to="/storage" className="shrink-0 text-footnote text-accent hover:underline">
            配置 Gitee 存储 →
          </Link>
        </div>
      )}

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
              <Switch
                checked
                disabled={role.id === 'monitor'}
                onChange={() => requestDisable(role.id)}
                label={`停用${role.name}`}
              />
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
            {showPrefix ? shownPrefix ?? '•••••' : '•••••'}
          </span>
          <button
            type="button"
            onClick={() => setShowPrefix((v) => !v)}
            className="flex items-center gap-1 text-tiny text-accent hover:underline"
          >
            {showPrefix ? <EyeOff size={12} /> : <Eye size={12} />}
            {showPrefix ? '隐藏' : '显示'}
          </button>
          <Button size="sm" variant="ghost" className="ml-auto" onClick={rotatePrefix}>
            <RotateCcw size={13} /> 重置前缀
          </Button>
        </div>
        <p className="mt-2 text-tiny leading-relaxed text-faint">
          重置前缀后，所有「前缀 + 岗位口令」组合立即失效。
        </p>

        <div className="mt-4 grid gap-1.5">
          {enabledRoles.map((role) => {
            const code = shownCodes?.[role] ?? '';
            const isRevealed = Boolean(revealed[role]);
            const isBound = bound.includes(role);
            return (
              <div
                key={role}
                className="flex flex-wrap items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 py-2"
              >
                <span className="w-[74px] shrink-0 text-footnote font-medium text-ink">{roleName(role)}</span>
                <span className="font-mono text-footnote tracking-[0.18em] text-muted">
                  {isRevealed && shownPrefix ? `${shownPrefix}-${code}` : '•••••-•••••'}
                </span>
                {isBound && <Chip tone="ok">已绑定账号</Chip>}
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
                    disabled={isBound}
                    title={isBound ? '已绑定账号，先注销岗位再换口令' : '重置该岗位口令'}
                    onClick={() => void rotateRoleCode(role)}
                  >
                    <RotateCcw size={12} /> 重置
                  </Button>
                  <Button size="sm" variant="quiet" onClick={() => void unbindRole(role)}>
                    <Link2Off size={12} /> 注销岗位
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-tiny leading-relaxed text-faint">
          岗位一旦被班委绑定并设置密码，口令就不能再变更，否则该班委会被锁在门外；需要换人时先「注销岗位」，
          密码会被清除并同时换发新口令。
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
              默认关闭：团支书创建的流程会停在「待班长审核」。开启后直接生效。
            </p>
          </div>
          <Switch
            checked={workflowAutoApprove}
            onChange={(next) => {
              setWorkflowAutoApprove(next);
              toast(next ? '已开启免审核' : '已关闭免审核', { tone: next ? 'warn' : 'ok' });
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
            className="w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
          />
        </label>
        <div className="mt-3 flex items-center gap-2">
          <Button size="sm" onClick={saveInfo} disabled={savingInfo}>
            <Save size={14} /> {savingInfo ? '保存中…' : '保存班级信息'}
          </Button>
          <Link to="/audit" className="text-tiny text-accent hover:underline">
            查看审计日志
          </Link>
        </div>
      </Card>

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title="停用岗位并移交权限"
        desc="停用后该岗位成员将无法登录，在途事项移交班长"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
              取消
            </Button>
            <Button variant="danger" size="sm" onClick={confirmDisable}>
              确认停用
            </Button>
          </>
        }
      >
        {preview && (
          <div className="grid gap-2 pb-2">
            <div className="flex items-start gap-2 rounded-panel bg-surface2 px-3 py-2.5">
              <AlertTriangle size={15} className="mt-0.5 shrink-0 text-warn" />
              <p className="text-footnote leading-relaxed text-muted">
                停用「{roleName(preview.roleId)}」后，以下事项会移交班长：
              </p>
            </div>
            {[
              ['在途任务', `${preview.taskCount} 项`],
              ['待审批事项', `${preview.approvalCount} 项`],
              ['岗位成员', `${preview.memberCount} 人`],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between rounded-[10px] bg-surface2 px-3 py-2">
                <span className="text-footnote text-muted">{label}</span>
                <span className="text-subhead font-medium tabular-nums text-ink">{value}</span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
