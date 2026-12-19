import { ArrowRight, CheckCircle2, Copy, KeyRound, Plus, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Segmented } from '@/components/ui/primitives';
import { CodeInput } from '@/components/ui/CodeInput';
import { clearLocalData, startSync } from '@/store/sync';
import { useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';
import { ServerError } from '@/api/server';

type Tab = 'login' | 'create';

export function LoginPage() {
  const navigate = useNavigate();
  const login = useSessionStore((s) => s.login);
  const createClass = useSessionStore((s) => s.createClass);
  const toast = useToastStore((s) => s.push);

  const [tab, setTab] = useState<Tab>('login');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [className, setClassName] = useState('');
  const [term, setTerm] = useState('');
  const [monitorCode, setMonitorCode] = useState('');
  /** 进入页面时就已登录（刷新场景）才自动跳转；创建过程中不打扰口令展示 */
  const initialToken = useRef(useSessionStore.getState().token).current;

  useEffect(() => {
    if (!initialToken) return;
    const session = useSessionStore.getState();
    navigate(session.storageReady ? '/dashboard' : '/storage', { replace: true });
  }, [initialToken, navigate]);

  const submitLogin = async () => {
    if (code.length !== 10) {
      setError('请输入完整的 10 位口令');
      return;
    }
    setBusy(true);
    setError('');
    clearLocalData();
    try {
      const result = await login(code);
      startSync();
      navigate(result.storageReady ? '/dashboard' : '/storage', { replace: true });
    } catch (err) {
      setError(err instanceof ServerError ? err.message : '登录失败，请稍后重试');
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
      setMonitorCode(created);
      toast('班级已创建', { tone: 'ok', desc: '请先保存班长口令，再配置 Gitee 存储' });
    } catch (err) {
      setError(err instanceof ServerError ? err.message : '创建失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(monitorCode);
      toast('口令已复制', { tone: 'ok' });
    } catch {
      toast('复制失败，请手动记录', { tone: 'warn' });
    }
  };

  if (monitorCode) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg px-4">
        <Card className="w-full max-w-[460px]">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-accentSoft text-accent">
              <CheckCircle2 size={19} />
            </span>
            <div>
              <h1 className="text-title2 text-ink">班级创建成功</h1>
              <p className="text-footnote text-muted">这是班长口令，请立即保存</p>
            </div>
          </div>

          <div className="mt-5 rounded-panel border border-line bg-surface2 px-4 py-4 text-center">
            <p className="font-mono text-[24px] tracking-[0.2em] text-accent">{monitorCode}</p>
            <p className="mt-1 text-tiny text-faint">前 5 位班级前缀 · 后 5 位班长口令</p>
          </div>

          <div className="mt-4 flex gap-2">
            <Button variant="ghost" size="sm" onClick={copyCode}>
              <Copy size={14} /> 复制口令
            </Button>
            <Button size="sm" className="flex-1" onClick={() => navigate('/storage', { replace: true })}>
              下一步：配置存储 <ArrowRight size={14} />
            </Button>
          </div>
          <p className="mt-3 text-tiny leading-relaxed text-faint">
            口令只在这里展示一次。丢失后可由班长口令在「岗位与权限」中重置，但班长口令本身无法找回。
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden flex-col justify-between bg-surface p-12 lg:flex">
        <div className="flex items-center gap-2.5">
          <span
            className="grid h-10 w-10 place-items-center rounded-[12px] text-[15px] font-semibold text-white"
            style={{ background: 'linear-gradient(135deg,var(--accent),#bf5af2)' }}
          >
            班
          </span>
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
              '班委凭口令绑定岗位，无需注册账号',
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
            <span
              className="grid h-9 w-9 place-items-center rounded-[11px] text-[14px] font-semibold text-white"
              style={{ background: 'linear-gradient(135deg,var(--accent),#bf5af2)' }}
            >
              班
            </span>
            <span className="text-headline text-ink">ClassControl 班宝</span>
          </div>

          <Segmented<Tab>
            value={tab}
            onChange={(next) => {
              setTab(next);
              setError('');
            }}
            options={[
              { value: 'login', label: '口令登录' },
              { value: 'create', label: '创建班级' },
            ]}
          />

          {tab === 'login' ? (
            <Card className="mt-4">
              <div className="flex items-center gap-2">
                <KeyRound size={16} className="text-accent" />
                <h2 className="text-headline text-ink">输入 10 位口令</h2>
              </div>
              <div className="mt-5">
                <CodeInput value={code} onChange={setCode} invalid={Boolean(error)} disabled={busy} />
              </div>
              {error && <p className="mt-3 text-footnote text-danger">{error}</p>}
              <Button className="mt-5 w-full" onClick={submitLogin} disabled={busy || code.length !== 10}>
                {busy ? '验证中…' : '进入班级'}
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
