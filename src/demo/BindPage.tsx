import { ArrowRight, CheckCircle2, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandMark } from '@/components/BrandMark';
import { Button, Card, Chip } from '@/components/ui/primitives';
import { CodeInput } from '@/components/ui/CodeInput';
import { ROLES, roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import { useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';
import type { RoleId } from '@/types';
import {
  bindDemoRole,
  demoPasswordIssue,
  demoTakenRoles,
  verifyDemoPassword,
} from './bindings';
import { DEMO_CLASS, DEMO_CODES, DEMO_PREFIX } from './people';

/** 演示身份的可用口令（班级前缀 5 位 + 岗位 5 位，与真实规则一致） */
const DEMO_ENTRIES = ROLES.filter((role) => DEMO_CODES[role.id]).map((role) => ({
  roleId: role.id,
  label: role.name,
  code: `${DEMO_PREFIX}${DEMO_CODES[role.id] ?? ''}`,
}));

type Step = 'code' | 'password' | 'setup';

export function DemoBindPage() {
  const navigate = useNavigate();
  const toast = useToastStore((s) => s.push);
  const [step, setStep] = useState<Step>('code');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [roleId, setRoleId] = useState<RoleId | null>(null);
  const [taken, setTaken] = useState<string[]>(() => demoTakenRoles());

  const enter = (id: RoleId) => {
    useSessionStore.setState({ roleId: id });
    useAppStore.getState().setRole(id);
    toast(`已绑定为「${roleName(id)}」`, { tone: 'ok', desc: '演示环境，可随时解除绑定换身份' });
    navigate('/dashboard', { replace: true });
  };

  const submitCode = () => {
    const hit = DEMO_ENTRIES.find((entry) => entry.code === code.toUpperCase());
    if (!hit) {
      setError('演示口令不正确，可点下方任一岗位自动填入');
      return;
    }
    setError('');
    setRoleId(hit.roleId);
    setPassword('');
    setConfirm('');
    // 已设置过密码的岗位：先验密码；否则先设置密码
    setStep(demoTakenRoles().includes(hit.roleId) ? 'password' : 'setup');
  };

  const submitPassword = async () => {
    if (!roleId) return;
    setBusy(true);
    setError('');
    try {
      if (await verifyDemoPassword(roleId, password)) {
        enter(roleId);
      } else {
        setError('密码不正确');
      }
    } finally {
      setBusy(false);
    }
  };

  const submitSetup = async () => {
    if (!roleId) return;
    const issue = demoPasswordIssue(password);
    if (issue) {
      setError(issue);
      return;
    }
    if (password !== confirm) {
      setError('两次输入的密码不一致');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await bindDemoRole(roleId, password);
      setTaken(demoTakenRoles());
      toast('岗位已绑定', { tone: 'ok', desc: '之后进入同一岗位需要输入这个密码' });
      enter(roleId);
    } finally {
      setBusy(false);
    }
  };

  const shell = (children: ReactNode) => (
    <div className="grid min-h-screen bg-bg lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden flex-col justify-between bg-surface p-12 lg:flex">
        <div className="flex items-center gap-2.5">
          <BrandMark size={40} />
          <span className="text-title2 text-ink">ClassControl 班宝</span>
        </div>
        <div>
          <h1 className="text-large text-ink">演示环境 · 绑定班级身份</h1>
          <p className="mt-3 max-w-[400px] text-body leading-relaxed text-muted">
            与正式版一致：口令只用来证明「你是这个岗位的入职人」，绑定后要设置只有你知道的密码，
            之后进入同一岗位只认密码。
          </p>
          <div className="mt-8 grid gap-3 text-footnote text-muted">
            {[
              '口令 = 班级前缀 5 位 + 岗位口令 5 位',
              '口令只在首次绑定与换人时使用',
              '密码与绑定状态仅保存在本机浏览器',
            ].map((line) => (
              <div key={line} className="flex items-center gap-2">
                <ShieldCheck size={15} className="text-accent" />
                {line}
              </div>
            ))}
          </div>
        </div>
        <p className="text-tiny text-faint">{DEMO_CLASS.className} · 演示数据仅保存在本机浏览器</p>
      </div>

      <div className="grid place-items-center px-4 py-10">
        <div className="w-full max-w-[460px]">{children}</div>
      </div>
    </div>
  );

  if (step === 'password' || step === 'setup') {
    const isSetup = step === 'setup';
    return shell(
      <Card>
        <div className="flex items-center gap-2">
          {isSetup ? <Lock size={16} className="text-accent" /> : <KeyRound size={16} className="text-accent" />}
          <h2 className="text-headline text-ink">
            {isSetup ? '设置岗位密码' : `输入${roleId ? roleName(roleId) : ''}的密码`}
          </h2>
        </div>
        <p className="mt-1.5 text-footnote leading-relaxed text-muted">
          {isSetup
            ? '口令已验证通过。设置密码后，其他人即使拿到口令也进不来。'
            : '这个岗位已经绑定过，需要密码才能进入。'}
        </p>
        <label className="mt-4 block">
          <span className="mb-1 block text-footnote text-muted">{isSetup ? '新密码' : '密码'}</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !isSetup) void submitPassword();
            }}
            placeholder={isSetup ? '至少 8 位，含字母和数字' : '输入岗位密码'}
            autoFocus
            className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
          />
        </label>
        {isSetup && (
          <label className="mt-3 block">
            <span className="mb-1 block text-footnote text-muted">确认密码</span>
            <input
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
            />
          </label>
        )}
        {error && <p className="mt-3 text-footnote text-danger">{error}</p>}
        <Button
          className="mt-5 w-full"
          onClick={isSetup ? submitSetup : submitPassword}
          disabled={busy || !password || (isSetup && !confirm)}
        >
          {busy ? '处理中…' : isSetup ? '设置密码并进入' : '进入班级'}
        </Button>
        <button
          type="button"
          onClick={() => {
            setStep('code');
            setError('');
            setPassword('');
            setConfirm('');
          }}
          className="mt-3 text-tiny text-faint hover:text-ink"
        >
          返回重新选择岗位
        </button>
        <p className="mt-3 text-tiny leading-relaxed text-faint">
          演示环境没有找回入口；清空浏览器数据可重置全部绑定。
        </p>
      </Card>,
    );
  }

  return shell(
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

      <Button className="mt-5 w-full" onClick={submitCode} disabled={code.length !== 10}>
        验证口令 <ArrowRight size={15} />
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
              {taken.includes(entry.roleId) && <Chip tone="ok">已绑定</Chip>}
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
    </Card>,
  );
}
