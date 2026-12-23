import { ArrowRight, CheckCircle2, Copy, KeyRound, Lock, Plus, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandMark } from '@/components/BrandMark';
import { Button, Card, Segmented } from '@/components/ui/primitives';
import { CodeInput } from '@/components/ui/CodeInput';
import { clearLocalData, startSync } from '@/store/sync';
import { isNeedBind, useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';
import { ServerError } from '@/api/server';

type Tab = 'login' | 'create';
/** 口令 → 密码 → 首次设置密码 → 展示恢复码 / 忘记密码 */
type Step = 'code' | 'password' | 'setup' | 'recovery' | 'recover' | 'created';

function passwordIssue(password: string): string | null {
  if (password.length < 8) return '密码至少 8 位';
  if (password.length > 64) return '密码最长 64 位';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return '密码需同时包含字母和数字';
  return null;
}

export function LoginPage() {
  const navigate = useNavigate();
  const login = useSessionStore((s) => s.login);
  const bindRole = useSessionStore((s) => s.bindRole);
  const recoverPassword = useSessionStore((s) => s.recoverPassword);
  const createClass = useSessionStore((s) => s.createClass);
  const toast = useToastStore((s) => s.push);

  const [tab, setTab] = useState<Tab>('login');
  const [step, setStep] = useState<Step>('code');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [className, setClassName] = useState('');
  const [term, setTerm] = useState('');
  const [monitorCode, setMonitorCode] = useState('');
  const [bindTicket, setBindTicket] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  /** 进入页面时就已登录（刷新场景）才自动跳转；创建过程中不打扰口令展示 */
  const [initialToken] = useState(() => useSessionStore.getState().token);

  useEffect(() => {
    if (!initialToken) return;
    const session = useSessionStore.getState();
    navigate(session.storageReady ? '/dashboard' : '/storage', { replace: true });
  }, [initialToken, navigate]);

  const enter = () => {
    const session = useSessionStore.getState();
    startSync();
    navigate(session.storageReady ? '/dashboard' : '/storage', { replace: true });
  };

  const fail = (err: unknown, fallback: string) => {
    setError(err instanceof ServerError ? err.message : fallback);
  };

  const submitCode = async () => {
    if (code.length !== 10) {
      setError('请输入完整的 10 位口令');
      return;
    }
    setBusy(true);
    setError('');
    clearLocalData();
    try {
      const result = await login(code);
      if (isNeedBind(result)) {
        // 口令只作为一次性入班凭证：先设置密码，再建立会话
        setBindTicket(result.bindTicket);
        setStep('setup');
        return;
      }
      enter();
    } catch (err) {
      if (err instanceof ServerError && err.code === 'PASSWORD_REQUIRED') {
        setStep('password');
        setError('');
        return;
      }
      fail(err, '登录失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  };

  const submitPassword = async () => {
    if (!password) {
      setError('请输入密码');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await login(code, password);
      if (isNeedBind(result)) {
        setBindTicket(result.bindTicket);
        setStep('setup');
        return;
      }
      enter();
    } catch (err) {
      fail(err, '登录失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  };

  const submitSetup = async () => {
    const issue = passwordIssue(password);
    if (issue) {
      setError(issue);
      return;
    }
    if (password !== confirm) {
      setError('两次输入的密码不一致');
      return;
    }
    if (!bindTicket) {
      setError('绑定凭证已失效，请重新输入口令');
      setStep('code');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await bindRole(bindTicket, password);
      setRecoveryCode(result.recoveryCode ?? '');
      setStep('recovery');
      startSync();
      toast('岗位已绑定', { tone: 'ok', desc: '请保存恢复码，忘记密码时只能凭它重置' });
    } catch (err) {
      fail(err, '设置密码失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  };

  const submitRecover = async () => {
    const issue = passwordIssue(password);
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
      const result = await recoverPassword(code, recoveryInput, password);
      setRecoveryCode(result.recoveryCode ?? '');
      setStep('recovery');
      startSync();
      toast('密码已重置', { tone: 'ok', desc: '旧的恢复码已作废，请保存新的恢复码' });
    } catch (err) {
      fail(err, '重置失败，请核对恢复码');
    } finally {
      setBusy(false);
    }
  };

  const submitCreate = async () => {
    if (!className.trim()) {
      setError('请填写班级名称');
      return;
    }
    setBusy(true);
    setError('');
    clearLocalData();
    try {
      const created = await createClass(className.trim(), term.trim() || '本学期');
      setMonitorCode(created.monitorCode);
      setBindTicket(created.bindTicket);
      setPassword('');
      setConfirm('');
      setStep('created');
      toast('班级已创建', { tone: 'ok', desc: '接下来给班长岗位设置密码' });
    } catch (err) {
      fail(err, '创建失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label}已复制`, { tone: 'ok' });
    } catch {
      toast('复制失败，请手动记录', { tone: 'warn' });
    }
  };

  const shell = (children: ReactNode) => (
    <div className="grid min-h-screen place-items-center bg-bg px-4 py-10">
      <div className="w-full max-w-[460px]">{children}</div>
    </div>
  );

  if (step === 'recovery') {
    return shell(
      <Card>
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-accentSoft text-accent">
            <ShieldCheck size={19} />
          </span>
          <div>
            <h1 className="text-title2 text-ink">密码已生效</h1>
            <p className="text-footnote text-muted">这是你的恢复码，只展示一次</p>
          </div>
        </div>

        <div className="mt-5 rounded-panel border border-line bg-surface2 px-4 py-4 text-center">
          <p className="font-mono text-[24px] tracking-[0.28em] text-accent">{recoveryCode || '••••••••'}</p>
          <p className="mt-1 text-tiny text-faint">忘记密码时凭「口令 + 恢复码」重设，不需要通知班长</p>
        </div>

        <div className="mt-4 flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => void copyText(recoveryCode, '恢复码')}>
            <Copy size={14} /> 复制恢复码
          </Button>
          <Button size="sm" className="flex-1" onClick={enter}>
            进入班级 <ArrowRight size={14} />
          </Button>
        </div>
        <p className="mt-3 text-tiny leading-relaxed text-faint">
          恢复码丢失且忘记密码时，只能请班长注销该岗位后重新发放口令；注销会清空该岗位的密码。
        </p>
      </Card>,
    );
  }

  if (step === 'created') {
    return shell(
      <Card>
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-accentSoft text-accent">
            <CheckCircle2 size={19} />
          </span>
          <div>
            <h1 className="text-title2 text-ink">班级创建成功</h1>
            <p className="text-footnote text-muted">这是班长口令，请先保存，再设置班长密码</p>
          </div>
        </div>

        <div className="mt-5 rounded-panel border border-line bg-surface2 px-4 py-4 text-center">
          <p className="font-mono text-[24px] tracking-[0.2em] text-accent">{monitorCode}</p>
          <p className="mt-1 text-tiny text-faint">前 5 位班级前缀 · 后 5 位班长口令</p>
        </div>

        <div className="mt-4 flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => void copyText(monitorCode, '口令')}>
            <Copy size={14} /> 复制口令
          </Button>
          <Button size="sm" className="flex-1" onClick={() => setStep('setup')}>
            设置班长密码 <ArrowRight size={14} />
          </Button>
        </div>
        <p className="mt-3 text-tiny leading-relaxed text-faint">
          口令只在这里展示一次。口令用于首次绑定或换人入职，日常登录只认密码。
        </p>
      </Card>,
    );
  }

  if (step === 'setup') {
    return shell(
      <Card>
        <div className="flex items-center gap-2">
          <Lock size={16} className="text-accent" />
          <h2 className="text-headline text-ink">给岗位设置密码</h2>
        </div>
        <p className="mt-1.5 text-footnote leading-relaxed text-muted">
          口令只用于证明「你是这个岗位的入职人」，绑定后请设置只有你知道的密码；否则任何人拿到口令都能进来。
        </p>
        <label className="mt-4 block">
          <span className="mb-1 block text-footnote text-muted">新密码</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="至少 8 位，含字母和数字"
            className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
          />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-footnote text-muted">确认密码</span>
          <input
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
          />
        </label>
        {error && <p className="mt-3 text-footnote text-danger">{error}</p>}
        <Button className="mt-5 w-full" onClick={submitSetup} disabled={busy || !password || !confirm}>
          {busy ? '设置中…' : '设置密码并进入'}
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
          返回重新输入口令
        </button>
      </Card>,
    );
  }

  if (step === 'recover') {
    return shell(
      <Card>
        <div className="flex items-center gap-2">
          <KeyRound size={16} className="text-accent" />
          <h2 className="text-headline text-ink">用恢复码重设密码</h2>
        </div>
        <p className="mt-1.5 text-footnote leading-relaxed text-muted">
          恢复码在首次设置密码时展示过一次。重设成功后旧恢复码立即作废。
        </p>
        <label className="mt-4 block">
          <span className="mb-1 block text-footnote text-muted">8 位恢复码</span>
          <input
            value={recoveryInput}
            onChange={(event) => setRecoveryInput(event.target.value.toUpperCase())}
            placeholder="例如 K7M2PQ9X"
            maxLength={8}
            className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 font-mono tracking-[0.18em] text-ink outline-none focus:border-accent focus:bg-surface"
          />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-footnote text-muted">新密码</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="至少 8 位，含字母和数字"
            className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
          />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-footnote text-muted">确认新密码</span>
          <input
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
          />
        </label>
        {error && <p className="mt-3 text-footnote text-danger">{error}</p>}
        <Button className="mt-5 w-full" onClick={submitRecover} disabled={busy || !recoveryInput || !password}>
          {busy ? '重置中…' : '重设密码并进入'}
        </Button>
        <button
          type="button"
          onClick={() => {
            setStep('code');
            setError('');
          }}
          className="mt-3 text-tiny text-faint hover:text-ink"
        >
          返回登录
        </button>
      </Card>,
    );
  }

  if (step === 'password') {
    return shell(
      <Card>
        <div className="flex items-center gap-2">
          <Lock size={16} className="text-accent" />
          <h2 className="text-headline text-ink">输入岗位密码</h2>
        </div>
        <p className="mt-1.5 text-footnote text-muted">
          口令已通过验证：{code.slice(0, 5)}-•••••
        </p>
        <label className="mt-4 block">
          <span className="mb-1 block text-footnote text-muted">密码</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void submitPassword();
            }}
            autoFocus
            className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
          />
        </label>
        {error && <p className="mt-3 text-footnote text-danger">{error}</p>}
        <Button className="mt-5 w-full" onClick={submitPassword} disabled={busy || !password}>
          {busy ? '验证中…' : '进入班级'}
        </Button>
        <div className="mt-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setStep('code');
              setError('');
              setPassword('');
            }}
            className="text-tiny text-faint hover:text-ink"
          >
            重新输入口令
          </button>
          <button
            type="button"
            onClick={() => {
              setError('');
              setPassword('');
              setConfirm('');
              setStep('recover');
            }}
            className="text-tiny text-accent hover:underline"
          >
            忘记密码？用恢复码重设
          </button>
        </div>
      </Card>,
    );
  }

  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden flex-col justify-between bg-surface p-12 lg:flex">
        <div className="flex items-center gap-2.5">
          <BrandMark size={40} />
          <span className="text-title2 text-ink">ClassControl 班宝</span>
        </div>

        <div>
          <h1 className="text-large text-ink">把班级事务放回一个工作台</h1>
          <p className="mt-3 max-w-[380px] text-body leading-relaxed text-muted">
            名册导入后自动装配岗位权限：发公告、派任务、串联流程、点名与关怀记录，全部按岗位分工可见。
          </p>
          <div className="mt-8 grid gap-3 text-footnote text-muted">
            {[
              '数据存放在班长自己的 Gitee 仓库',
              '口令只用来绑定岗位，日常登录用自设密码',
              '不同岗位只看得到该看的内容',
            ].map((line) => (
              <div key={line} className="flex items-center gap-2">
                <ShieldCheck size={15} className="text-accent" />
                {line}
              </div>
            ))}
          </div>
        </div>

        <p className="text-tiny text-faint">ClassControl 班宝 · 班级协作工作台</p>
      </div>

      <div className="grid place-items-center px-4 py-10">
        <div className="w-full max-w-[440px]">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <BrandMark size={36} />
            <span className="text-headline text-ink">ClassControl 班宝</span>
          </div>

          <Segmented<Tab>
            value={tab}
            onChange={(next) => {
              setTab(next);
              setError('');
            }}
            options={[
              { value: 'login', label: '登录' },
              { value: 'create', label: '创建班级' },
            ]}
          />

          {tab === 'login' ? (
            <Card className="mt-4">
              <div className="flex items-center gap-2">
                <KeyRound size={16} className="text-accent" />
                <h2 className="text-headline text-ink">输入 10 位口令</h2>
              </div>
              <p className="mt-1.5 text-footnote leading-relaxed text-muted">
                首次使用：口令验证后设置岗位密码。之后登录只输密码。
              </p>
              <div className="mt-5">
                <CodeInput value={code} onChange={setCode} invalid={Boolean(error)} disabled={busy} />
              </div>
              {error && <p className="mt-3 text-footnote text-danger">{error}</p>}
              <Button className="mt-5 w-full" onClick={submitCode} disabled={busy || code.length !== 10}>
                {busy ? '验证中…' : '下一步'}
              </Button>
              <p className="mt-3 text-tiny text-faint">没有口令？请让班长在「岗位与权限」中查看并发给你。</p>
            </Card>
          ) : (
            <Card className="mt-4">
              <div className="flex items-center gap-2">
                <Plus size={16} className="text-accent" />
                <h2 className="text-headline text-ink">创建新班级</h2>
              </div>
              <label className="mt-4 block">
                <span className="mb-1 block text-footnote text-muted">班级名称</span>
                <input
                  value={className}
                  onChange={(event) => setClassName(event.target.value)}
                  placeholder="例如：2026 级计科 2602"
                  maxLength={40}
                  className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
                />
              </label>
              <label className="mt-3 block">
                <span className="mb-1 block text-footnote text-muted">当前学期</span>
                <input
                  value={term}
                  onChange={(event) => setTerm(event.target.value)}
                  placeholder="例如：2026-2027 第一学期"
                  maxLength={40}
                  className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
                />
              </label>
              {error && <p className="mt-3 text-footnote text-danger">{error}</p>}
              <Button className="mt-5 w-full" onClick={submitCreate} disabled={busy || !className.trim()}>
                {busy ? '创建中…' : '创建并生成班长口令'}
              </Button>
              <p className="mt-3 text-tiny text-faint">创建后需要先配置 Gitee 存储，其他功能才会开放。</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
