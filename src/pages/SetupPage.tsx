import { Check, ChevronRight, Circle, ShieldCheck, Store, Upload } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Chip } from '@/components/ui/primitives';
import { roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useSessionStore } from '@/store/sessionStore';

/**
 * 首次配置引导：班长建好班级后必须先完成存储、名册与岗位配置，
 * 未完成前所有功能（含预览）都会被路由拦回这里。
 */
export function SetupPage() {
  const navigate = useNavigate();
  const storageReady = useSessionStore((s) => s.storageReady);
  const roleId = useSessionStore((s) => s.roleId);
  const students = useDataStore((s) => s.students);
  const enabledRoles = useAppStore((s) => s.enabledRoles);
  const className = useAppStore((s) => s.className);

  const steps = [
    {
      key: 'storage',
      title: '配置 Gitee 存储',
      desc: '班级数据存在你自己的 Gitee 私有仓库，令牌只保存在服务端。',
      done: storageReady,
      to: '/storage',
      action: storageReady ? '已连接，可重新配置' : '去配置存储',
      icon: <Store size={17} />,
    },
    {
      key: 'roster',
      title: '上传班级名单',
      desc: '导入 A–G 七列花名册（姓名 / 性别 / 学号 / 职务 / 寝室号 / 联系电话 / 籍贯）。',
      done: students.length > 0,
      to: '/students',
      action: students.length > 0 ? `已导入 ${students.length} 人` : '去导入名单',
      icon: <Upload size={17} />,
    },
    {
      key: 'roles',
      title: '启用岗位与口令',
      desc: '按名册启用班委岗位，生成并分发 10 位口令给对应同学。',
      done: enabledRoles.length > 1,
      to: '/settings',
      action: enabledRoles.length > 1 ? `已启用 ${enabledRoles.length} 个岗位` : '去启用岗位',
      icon: <ShieldCheck size={17} />,
    },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  const ready = doneCount === steps.length;

  if (roleId && roleId !== 'monitor') {
    // 班委走不到这里；万一被停用，给一个明确出口
    return (
      <div className="grid min-h-screen place-items-center bg-bg px-4">
        <Card className="w-full max-w-[420px] text-center">
          <h1 className="text-title2 text-ink">等待班长完成初始化</h1>
          <p className="mt-2 text-footnote leading-relaxed text-muted">
            班长完成存储、名单与岗位配置后，刷新页面即可进入工作台。
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid min-h-screen place-items-center bg-bg px-4 py-10">
      <div className="w-full max-w-[720px]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-caption font-semibold uppercase tracking-[0.18em] text-accent">首次配置</p>
            <h1 className="mt-1.5 text-title1 text-ink">{className || '新班级'} · 完成初始化</h1>
            <p className="mt-2 text-subhead text-muted">
              三步配置完成前，班级功能不会开放，避免数据存在不完整的状态。
            </p>
          </div>
          <Chip tone={ready ? 'ok' : 'warn'}>
            {doneCount} / {steps.length} 已完成
          </Chip>
        </div>

        <div className="mt-6 grid gap-3">
          {steps.map((step, index) => (
            <Card key={step.key} className={step.done ? 'border-[rgba(52,199,89,0.35)]' : undefined}>
              <div className="flex items-start gap-3">
                <span
                  className={
                    step.done
                      ? 'grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[rgba(52,199,89,0.14)] text-ok'
                      : 'grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-accentSoft text-accent'
                  }
                >
                  {step.done ? <Check size={18} /> : step.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-headline text-ink">
                      {index + 1}. {step.title}
                    </p>
                    {step.done ? <Chip tone="ok">已完成</Chip> : <Chip tone="muted">待完成</Chip>}
                  </div>
                  <p className="mt-1 text-footnote leading-relaxed text-muted">{step.desc}</p>
                  <Link
                    to={step.to}
                    className="mt-2.5 inline-flex items-center gap-1 text-footnote font-medium text-accent hover:underline"
                  >
                    {step.action} <ChevronRight size={13} />
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-surface px-4 py-3">
          <p className="flex items-start gap-2 text-tiny leading-relaxed text-muted">
            <Circle size={9} className="mt-1 shrink-0 text-faint" />
            配置过程中不会同步班级数据；完成后进入工作台，班委即可用口令登录。
          </p>
          <Button size="sm" disabled={!ready} onClick={() => navigate('/dashboard', { replace: true })}>
            {ready ? '进入工作台' : '完成全部步骤后可进入'}
          </Button>
        </div>

        <p className="mt-4 text-center text-tiny text-faint">
          当前身份：{roleName(roleId ?? 'monitor')} · 需要协助请联系班长
        </p>
      </div>
    </div>
  );
}
