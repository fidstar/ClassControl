import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BrandMark } from '@/components/BrandMark';
import { Button, Card, Chip } from '@/components/ui/primitives';
import { ROLES, roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import { useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';
import type { RoleId } from '@/types';
import { DEMO_CLASS, DEMO_CODES, DEMO_PREFIX } from './people';

/** 演示身份：点一下直接进入，省掉口令输入与设置密码，先把功能看到 */
const DEMO_ENTRIES = ROLES.filter((role) => DEMO_CODES[role.id]).map((role) => ({
  roleId: role.id,
  label: role.name,
  code: `${DEMO_PREFIX}${DEMO_CODES[role.id] ?? ''}`,
}));

export function DemoBindPage() {
  const navigate = useNavigate();
  const toast = useToastStore((s) => s.push);

  const enter = (roleId: RoleId) => {
    useSessionStore.setState({ roleId });
    useAppStore.getState().setRole(roleId);
    toast(`已进入「${roleName(roleId)}」视角`, { tone: 'ok', desc: '右上角可随时切换身份' });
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
          <h1 className="text-large text-ink">演示环境 · 直接进去看</h1>
          <p className="mt-3 max-w-[400px] text-body leading-relaxed text-muted">
            演示版预置了一个班的完整数据。选好身份就能看到对应岗位的菜单、权限与 AI 入口，
            不用注册、不用配置存储，改坏了一键重置。
          </p>
          <div className="mt-8 grid gap-3 text-footnote text-muted">
            {[
              '演示数据只保存在本机浏览器',
              '正式版：口令只用于首次绑定，之后需设置自己的密码',
              '换身份、重置数据都在右上角头像菜单里',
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
        <div className="w-full max-w-[460px]">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <BrandMark size={36} />
            <span className="text-headline text-ink">ClassControl 班宝</span>
          </div>

          <Card>
            <div className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-accent" />
              <h2 className="text-headline text-ink">选择演示身份</h2>
            </div>
            <p className="mt-1.5 text-footnote leading-relaxed text-muted">
              先以班长身份看全貌，再换其他岗位体会权限差异。
            </p>

            <Button className="mt-4 w-full" onClick={() => enter('monitor')}>
              以班长身份进入 <ArrowRight size={15} />
            </Button>

            <div className="mt-5 border-t border-line pt-4">
              <p className="text-footnote text-muted">其他岗位</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {DEMO_ENTRIES.filter((entry) => entry.roleId !== 'monitor').map((entry) => (
                  <button
                    key={entry.code}
                    type="button"
                    onClick={() => enter(entry.roleId)}
                    className="flex items-center gap-1.5 rounded-pill border border-line px-2.5 py-1 text-tiny text-muted transition-colors hover:border-accent hover:text-accent"
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 rounded-panel bg-surface2 px-3 py-2.5">
              <p className="text-tiny leading-relaxed text-faint">
                正式版里，班委凭「班级前缀 5 位 + 岗位口令 5 位」首次绑定岗位，并必须设置只有自己知道的密码；
                口令绑定后班长不能再改，需要换人时先「注销岗位」。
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
