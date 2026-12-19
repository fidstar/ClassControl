import { CheckCircle2, ExternalLink, KeyRound, Link2, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card } from '@/components/ui/primitives';
import { serverApi, ServerError } from '@/api/server';
import type { ServerClass } from '@/api/server';
import { pullNow, startSync } from '@/store/sync';
import { useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';

export function StoragePage() {
  const navigate = useNavigate();
  const token = useSessionStore((s) => s.token);
  const roleId = useSessionStore((s) => s.roleId);
  const storageReady = useSessionStore((s) => s.storageReady);
  const setStorageReady = useSessionStore((s) => s.setStorageReady);
  const toast = useToastStore((s) => s.push);

  const [owner, setOwner] = useState('');
  const [repo, setRepo] = useState('');
  const [branch, setBranch] = useState('master');
  const [path, setPath] = useState('classcontrol/data.json');
  const [tokenValue, setTokenValue] = useState('');
  const [busy, setBusy] = useState<'test' | 'save' | null>(null);
  const [storage, setStorage] = useState<ServerClass['storage'] | null>(null);

  useEffect(() => {
    if (!token) {
      navigate('/login', { replace: true });
      return;
    }
    if (roleId && roleId !== 'monitor' && storageReady) {
      navigate('/dashboard', { replace: true });
      return;
    }
    serverApi
      .getClass(token)
      .then(({ class: serverClass }) => {
        setStorage(serverClass.storage);
        if (serverClass.storage.configured) {
          setOwner(serverClass.storage.owner ?? '');
          setRepo(serverClass.storage.repo ?? '');
          setBranch(serverClass.storage.branch ?? 'master');
          setPath(serverClass.storage.path ?? 'classcontrol/data.json');
          // 本机残留的「未配置」标记（换设备 / 班长已配置）直接对齐，避免卡在等待页
          if (!useSessionStore.getState().storageReady) {
            setStorageReady(true);
            startSync();
            navigate('/dashboard', { replace: true });
          }
        }
      })
      .catch(() => undefined);
  }, [token, navigate, roleId, storageReady, setStorageReady]);

  if (roleId !== 'monitor') {
    return (
      <div className="grid min-h-screen place-items-center bg-bg px-4">
        <Card className="w-full max-w-[440px] text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-accentSoft text-accent">
            <Lock size={20} />
          </span>
          <h1 className="mt-3 text-title2 text-ink">等待班长配置存储</h1>
          <p className="mt-2 text-footnote leading-relaxed text-muted">
            班级数据存放在班长的 Gitee 仓库。班长完成配置后，你刷新页面即可进入工作台。
          </p>
          <Button
            className="mt-4 w-full"
            variant="ghost"
            onClick={async () => {
              const serverClass = await useSessionStore.getState().refreshClass().catch(() => null);
              if (!serverClass?.storage.configured) {
                toast('班长尚未完成存储配置，请稍后再试', { tone: 'warn' });
                return;
              }
              await pullNow(true);
              navigate('/dashboard', { replace: true });
            }}
          >
            我已知晓，重试进入
          </Button>
        </Card>
      </div>
    );
  }

  const submit = async (mode: 'test' | 'save') => {
    if (!token) return;
    setBusy(mode);
    try {
      const input = { owner: owner.trim(), repo: repo.trim(), branch: branch.trim() || 'master', path: path.trim(), token: tokenValue.trim() };
      if (mode === 'test') {
        const result = await serverApi.testStorage(token, input);
        toast(result.message, { tone: 'ok' });
      } else {
        const { class: serverClass } = await serverApi.saveStorage(token, input);
        setStorage(serverClass.storage);
        setStorageReady(true);
        startSync();
        await pullNow(true);
        toast('存储已连接', { tone: 'ok', desc: '班级数据将同步到该仓库' });
        navigate('/dashboard', { replace: true });
      }
    } catch (error) {
      const message = error instanceof ServerError ? error.message : '操作失败，请检查网络';
      toast(mode === 'test' ? '连接失败' : '保存失败', { tone: 'danger', desc: message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-bg px-4 py-10">
      <div className="mx-auto grid w-full max-w-[980px] gap-4 lg:grid-cols-[1fr_1.1fr]">
        <Card>
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-accentSoft text-accent">
              <Link2 size={18} />
            </span>
            <div>
              <h1 className="text-title2 text-ink">Gitee 存储</h1>
              <p className="text-footnote text-muted">班级数据只存在你自己的仓库里</p>
            </div>
          </div>

          <ol className="mt-5 grid gap-3">
            {[
              {
                title: '新建一个仓库',
                desc: '建议设为私有仓库，仓库名任意',
                href: 'https://gitee.com/projects/new',
                action: '去创建仓库',
                icon: <Link2 size={14} />,
              },
              {
                title: '生成私人令牌',
                desc: '勾选 projects 权限，复制生成的令牌',
                href: 'https://gitee.com/profile/personal_access_tokens',
                action: '生成令牌',
                icon: <KeyRound size={14} />,
              },
              {
                title: '填写并测试连接',
                desc: '右侧填写仓库拥有者、仓库名与令牌',
                icon: <ShieldCheck size={14} />,
              },
            ].map((step, index) => (
              <li key={step.title} className="flex gap-3 rounded-panel bg-surface2 px-3.5 py-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-[12px] font-semibold text-white">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-subhead text-ink">{step.title}</p>
                  <p className="mt-0.5 text-footnote text-muted">{step.desc}</p>
                  {step.href && (
                    <a
                      href={step.href}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-footnote text-accent hover:underline"
                    >
                      {step.icon} {step.action} <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ol>

          <p className="mt-4 text-tiny leading-relaxed text-faint">
            令牌只保存在服务端，用于读写该仓库；更换或删除令牌会同时断开班级存储。
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-headline text-ink">仓库配置</h2>
            {storage?.configured && (
              <span className="flex items-center gap-1 text-footnote text-ok">
                <CheckCircle2 size={13} /> 已连接
              </span>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="仓库拥有者" value={owner} onChange={setOwner} placeholder="例如 fidstar" />
            <Field label="仓库名" value={repo} onChange={setRepo} placeholder="例如 classcontrol-data" />
            <Field label="分支" value={branch} onChange={setBranch} placeholder="master" />
            <Field label="数据文件路径" value={path} onChange={setPath} placeholder="classcontrol/data.json" />
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-footnote text-muted">私人令牌</span>
              <input
                type="password"
                value={tokenValue}
                onChange={(event) => setTokenValue(event.target.value)}
                placeholder={storage?.configured ? '重新填写令牌以更新配置' : '粘贴 Gitee 私人令牌'}
                className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={busy !== null || !owner || !repo || !tokenValue}
              onClick={() => submit('test')}
            >
              {busy === 'test' ? '测试中…' : '测试连接'}
            </Button>
            <Button
              size="sm"
              className="flex-1"
              disabled={busy !== null || !owner || !repo || !tokenValue}
              onClick={() => submit('save')}
            >
              {busy === 'save' ? '保存中…' : '保存并进入工作台'}
            </Button>
          </div>
          {storageReady && (
            <p className="mt-3 text-tiny text-faint">当前已连接 {storage?.owner}/{storage?.repo} · {storage?.branch}</p>
          )}
        </Card>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-footnote text-muted">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-[44px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
      />
    </label>
  );
}
