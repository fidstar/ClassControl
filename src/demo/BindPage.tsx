import { ArrowRight, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandMark } from '@/components/BrandMark';
import { Button, Card, Chip } from '@/components/ui/primitives';
import { CodeInput } from '@/components/ui/CodeInput';
import { ROLES, roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import { useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';
import { DEMO_CLASS, DEMO_CODES, DEMO_PREFIX } from './people';

/** 演示身份的可用口令（班级前缀 5 位 + 岗位 5 位，与真实规则一致） */
const DEMO_ENTRIES = ROLES.filter((role) => DEMO_CODES[role.id]).map((role) => ({
  roleId: role.id,
  label: role.name,
  code: `${DEMO_PREFIX}${DEMO_CODES[role.id] ?? ''}`,
}));

export function DemoBindPage() {
  const navigate = useNavigate();
  const toast = useToastStore((s) => s.push);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const submit = () => {
    const hit = DEMO_ENTRIES.find((entry) => entry.code === code.toUpperCase());
    if (!hit) {
      setError('演示口令不正确，可点下方任一岗位自动填入');
      return;
    }
    useSessionStore.setState({ roleId: hit.roleId });
    useAppStore.getState().setRole(hit.roleId);
    toast(`已绑定为「${roleName(hit.roleId)}」`, { tone: 'ok', desc: '演示环境，可随时解除绑定换身份' });
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden flex-col justify-between bg-surface p-12 lg:flex">
        <div className="flex items-center gap-2.5">
          <BrandMark size={40} />
          <span className="text-title2 text-ink">ClassControl 班宝</span>
        </div>
        <div>
          <h1 className="text-large text-ink">演示环境 · 绑定班级身份</h1>
          <p className="mt-3 max-w-[400px] text-body leading-relaxed text-muted">
            真实环境里，班长导入名册后按岗位发放 10 位口令；这里用同样规则生成了一组演示口令，
            任选一个即可体验对应岗位能看到、能操作的内容。
          </p>
          <div className="mt-8 grid gap-3 text-footnote text-muted">
            {['口令 = 班级前缀 5 位 + 岗位口令 5 位', '不同岗位的菜单与操作权限不同', '数据存在本机，随时可重置'].map(
              (line) => (
                <div key={line} className="flex items-center gap-2">
                  <ShieldCheck size={15} className="text-accent" />
                  {line}
                </div>
              ),
            )}
          </div>
        </div>
        <p className="text-tiny text-faint">{DEMO_CLASS.className} · 演示数据仅保存在本机浏览器</p>
      </div>

      <div className="grid place-items-center px-4 py-10">
        <div className="w-full max-w-[460px]">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <BrandMark size={36} />
            <span className="text-headline text-ink">ClassControl 班宝</span>
          </div>

          <Card>
            <div className="flex items-center gap-2">
              <KeyRound size={16} className="text-accent" />
              <h2 className="text-headline text-ink">输入 10 位演示口令</h2>
            </div>
            <p className="mt-1.5 text-footnote leading-relaxed text-muted">
              演示班级：{DEMO_CLASS.className} · 前缀 {DEMO_PREFIX}
            </p>

            <div className="mt-5">
              <CodeInput value={code} onChange={setCode} invalid={Boolean(error)} />
            </div>
            {error && <p className="mt-3 text-footnote text-danger">{error}</p>}

            <Button className="mt-5 w-full" onClick={submit} disabled={code.length !== 10}>
              绑定并进入班级 <ArrowRight size={15} />
            </Button>

            <div className="mt-6 border-t border-line pt-4">
              <p className="flex items-center gap-1.5 text-footnote text-muted">
                <CheckCircle2 size={13} className="text-ok" /> 点一下直接填入演示口令
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {DEMO_ENTRIES.map((entry) => (
                  <button
                    key={entry.code}
                    type="button"
                    onClick={() => {
                      setCode(entry.code);
                      setError('');
                    }}
                    className="flex items-center gap-1.5 rounded-pill border border-line px-2.5 py-1 text-tiny text-muted transition-colors hover:border-accent hover:text-accent"
                  >
                    {entry.label}
                    <span className="font-mono text-[10px] tracking-[0.08em] text-faint">{entry.code}</span>
                  </button>
                ))}
              </div>
              <p className="mt-3 text-tiny leading-relaxed text-faint">
                演示环境不校验真实账号，也不连接任何服务器；正式部署时口令由班长在「岗位与权限」中生成并发放。
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Chip tone="muted">班长可见全部模块</Chip>
                <Chip tone="muted">团支书可发公告与流程</Chip>
                <Chip tone="muted">委员只看本岗位范围</Chip>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
