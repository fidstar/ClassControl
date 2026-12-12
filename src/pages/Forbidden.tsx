import { ArrowLeft, Lock, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Card } from '@/components/ui/primitives';
import { NAV_BY_PATH } from '@/core/nav';
import { useAppStore } from '@/store/appStore';
import { roleName } from '@/core/roles';

export function Forbidden({ path }: { path?: string }) {
  const navigate = useNavigate();
  const currentRole = useAppStore((s) => s.currentRole);
  const item = path ? NAV_BY_PATH[path] : undefined;

  return (
    <div className="animate-rise grid min-h-[62vh] place-items-center">
      <Card className="max-w-[460px] p-8 text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[rgba(255,59,48,0.12)] text-danger">
          <ShieldAlert size={26} />
        </div>
        <h1 className="text-title2 text-ink">403 · 无权访问</h1>
        <p className="mt-2 text-subhead leading-relaxed text-muted">
          {item ? `「${item.label}」` : '该页面'}未对「{roleName(currentRole)}」开放，或所属岗位已被班长停用。
        </p>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-tiny text-faint">
          <Lock size={11} /> 错误码 40301 · ROLE_DISABLED
        </p>
        <div className="mt-6 flex justify-center gap-2.5">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft size={14} /> 返回上一页
          </Button>
          <Button size="sm" onClick={() => navigate('/dashboard')}>
            回到工作台
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="animate-rise grid min-h-[62vh] place-items-center">
      <Card className="max-w-[460px] p-8 text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accentSoft text-accent">
          <Lock size={26} />
        </div>
        <h1 className="text-title2 text-ink">404 · 页面不存在</h1>
        <p className="mt-2 text-subhead text-muted">这个地址没有对应的模块，可能已被移动或尚未实现。</p>
        <Button className="mt-6" size="sm" onClick={() => navigate('/dashboard')}>
          回到工作台
        </Button>
      </Card>
    </div>
  );
}
