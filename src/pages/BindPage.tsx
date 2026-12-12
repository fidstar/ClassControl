import { CheckCircle2, KeyRound, Link2Off, ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Chip, PageHeader } from '@/components/ui/primitives';
import { CodeInput } from '@/components/ui/CodeInput';
import { useAppStore } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';
import { ROLE_MAP, ROLES, roleName } from '@/core/roles';
import type { RoleId } from '@/types';

export function BindPage() {
  const navigate = useNavigate();
  const codes = useAppStore((s) => s.codes);
  const enabledRoles = useAppStore((s) => s.enabledRoles);
  const bindRole = useAppStore((s) => s.bindRole);
  const unbindRole = useAppStore((s) => s.unbindRole);
  const toast = useToastStore((s) => s.push);

  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [bound, setBound] = useState<RoleId | null>(codes.boundRole);
  const attempts = useRef<number[]>([]);

  const submit = () => {
    const now = Date.now();
    attempts.current = attempts.current.filter((time) => now - time < 60_000);
    if (attempts.current.length >= 5) {
      setError('尝试次数过多，请 1 分钟后再试');
      return;
    }
    attempts.current.push(now);

    if (value.length !== 10) {
      setError('请输入完整的 10 位口令');
      return;
    }
    const prefix = value.slice(0, 5);
    const suffix = value.slice(5);

    if (prefix !== codes.prefix) {
      setError('班级前缀口令不正确，请向班长确认');
      return;
    }

    const matched = ROLES.find(
      (role) => enabledRoles.includes(role.id) && codes.roleCodes[role.id] === suffix,
    );
    if (!matched) {
      setError('岗位口令不匹配，或该岗位尚未启用');
      return;
    }

    bindRole(matched.id);
    setBound(matched.id);
    setError('');
    setValue('');
    toast(`已绑定「${matched.name}」`, { tone: 'ok', desc: '现在可以进入该岗位的工作台' });
  };

  const currentRole = bound ? bound : null;

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="ONBOARDING · 岗位绑定"
        title="绑定岗位"
        desc="输入班长发给你的 10 位口令：前 5 位是班级口令，后 5 位是你所在岗位的口令。"
        actions={
          <Chip tone={bound ? 'ok' : 'warn'}>
            {bound ? `已绑定：${roleName(bound)}` : '尚未绑定'}
          </Chip>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-accentSoft text-accent">
              <KeyRound size={17} />
            </span>
            <div>
              <h2 className="text-headline text-ink">输入口令</h2>
              <p className="text-footnote text-muted">支持一次粘贴 10 位，会自动大写并过滤非字母</p>
            </div>
          </div>

          <div className="mt-6 flex justify-center sm:justify-start">
            <CodeInput value={value} onChange={setValue} invalid={Boolean(error)} disabled={Boolean(bound)} />
          </div>

          {error && <p className="mt-3 text-footnote text-danger">{error}</p>}

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Button onClick={submit} disabled={Boolean(bound) || value.length !== 10}>
              <ShieldCheck size={15} /> 验证并绑定
            </Button>
            {bound && (
              <Button variant="ghost" onClick={() => setBound(null)}>
                重新输入
              </Button>
            )}
            <span className="text-tiny text-faint">同一设备 1 分钟内最多尝试 5 次</span>
          </div>

          <div className="mt-6 rounded-panel bg-surface2 p-4">
            <p className="text-footnote font-medium text-ink">口令结构</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {Array.from({ length: 5 }).map((_, index) => (
                <span
                  key={`p-${index}`}
                  className="grid h-8 w-7 place-items-center rounded-md border border-line bg-surface text-footnote font-semibold text-accent"
                >
                  {codes.prefix[index] ?? '·'}
                </span>
              ))}
              <span className="px-1 text-muted">-</span>
              {Array.from({ length: 5 }).map((_, index) => (
                <span
                  key={`s-${index}`}
                  className="grid h-8 w-7 place-items-center rounded-md border border-line bg-surface text-footnote font-semibold text-muted"
                >
                  ?
                </span>
              ))}
            </div>
            <p className="mt-2 text-tiny leading-relaxed text-faint">
              前 5 位为班级前缀（全岗位共用），后 5 位为各岗位独立口令。班长可在「岗位与权限」中重置或解绑。
            </p>
          </div>
        </Card>

        <Card>
          <h2 className="text-headline text-ink">绑定状态</h2>
          <p className="mt-0.5 text-footnote text-muted">解绑会保留岗位与全部数据，但旧口令立即失效</p>

          {currentRole ? (
            <div className="mt-4 rounded-panel border border-line bg-surface2 p-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-ok" />
                <p className="text-subhead font-medium text-ink">{roleName(currentRole)}</p>
                <Chip tone="muted">{ROLE_MAP[currentRole]?.modules.length ?? 0} 个专属模块</Chip>
              </div>
              <p className="mt-2 text-footnote leading-relaxed text-muted">
                {ROLE_MAP[currentRole]?.desc}
              </p>
              <div className="mt-4 flex gap-2">
                <Button size="sm" onClick={() => navigate('/dashboard')}>
                  进入工作台
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    unbindRole(currentRole);
                    setBound(null);
                    toast('已解绑该岗位', { tone: 'warn', desc: '岗位口令已重置，需重新绑定' });
                  }}
                >
                  <Link2Off size={14} /> 解绑
                </Button>
              </div>
            </div>
          ) : (
            <p className="mt-4 rounded-panel bg-surface2 p-4 text-footnote leading-relaxed text-muted">
              还没有绑定任何岗位。绑定成功后，侧边栏与工作台会按该岗位权限重新装配。
            </p>
          )}

          <div className="mt-5 border-t border-line pt-4">
            <p className="text-footnote font-medium text-ink">已启用岗位</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {enabledRoles.map((role) => (
                <span
                  key={role}
                  className="rounded-md bg-[rgba(120,120,128,0.12)] px-2 py-0.5 text-tiny text-muted"
                >
                  {roleName(role)}
                </span>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
