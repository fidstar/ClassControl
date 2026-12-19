import { Check, ImagePlus, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button, Card, PageHeader, Segmented } from '@/components/ui/primitives';
import { THEME_SPECS } from '@/core/themes';
import type { ThemeMode } from '@/core/themes';
import { readBackgroundImage, useThemeStore } from '@/store/themeStore';
import { useToastStore } from '@/store/toastStore';

export function ThemePage() {
  const mode = useThemeStore((s) => s.mode);
  const themeId = useThemeStore((s) => s.themeId);
  const background = useThemeStore((s) => s.background);
  const blur = useThemeStore((s) => s.blur);
  const setMode = useThemeStore((s) => s.setMode);
  const setTheme = useThemeStore((s) => s.setTheme);
  const setBackground = useThemeStore((s) => s.setBackground);
  const setBlur = useThemeStore((s) => s.setBlur);
  const reset = useThemeStore((s) => s.reset);
  const toast = useToastStore((s) => s.push);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const dataUrl = await readBackgroundImage(file);
      // localStorage 上限约 5MB，超过 2MB 的图会挤掉业务数据
      if (dataUrl.length > 2_000_000) {
        toast('图片过大', { tone: 'warn', desc: '请换一张尺寸更小的图片' });
        return;
      }
      setBackground(dataUrl);
      toast('背景已更新', { tone: 'ok' });
    } catch (error) {
      toast('背景设置失败', { tone: 'danger', desc: (error as Error).message });
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="外观"
        title="主题"
        actions={
          <Button size="sm" variant="ghost" onClick={reset}>
            <RotateCcw size={14} /> 恢复默认
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="grid gap-4">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-headline text-ink">明暗模式</h2>
              <Segmented<ThemeMode>
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'light', label: '日间' },
                  { value: 'dark', label: '夜间' },
                ]}
              />
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setMode('light')}
                className={`flex flex-1 items-center gap-2.5 rounded-panel border px-3 py-2.5 text-left transition-colors ${
                  mode === 'light' ? 'border-accent bg-accentSoft' : 'border-line'
                }`}
              >
                <Sun size={16} className="text-warn" />
                <span className="text-subhead text-ink">日间</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('dark')}
                className={`flex flex-1 items-center gap-2.5 rounded-panel border px-3 py-2.5 text-left transition-colors ${
                  mode === 'dark' ? 'border-accent bg-accentSoft' : 'border-line'
                }`}
              >
                <Moon size={16} className="text-accent" />
                <span className="text-subhead text-ink">夜间</span>
              </button>
            </div>
          </Card>

          <Card>
            <h2 className="text-headline text-ink">主题色</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {THEME_SPECS.map((spec) => {
                const active = spec.id === themeId;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => setTheme(spec.id)}
                    aria-pressed={active}
                    className={`flex items-center gap-2.5 rounded-panel border px-3 py-2.5 text-left transition-all duration-200 ${
                      active ? 'border-accent bg-accentSoft' : 'border-line hover:border-lineStrong'
                    }`}
                  >
                    <span className="flex shrink-0 gap-1">
                      <span
                        className="h-5 w-3 rounded-[4px] border border-black/5"
                        style={{ background: spec.primaryDeep }}
                      />
                      <span
                        className="h-5 w-3 rounded-[4px] border border-black/5"
                        style={{ background: spec.bg }}
                      />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-footnote text-ink">{spec.label}</span>
                    {active && <Check size={13} className="shrink-0 text-accent" />}
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-headline text-ink">自定义背景</h2>
            {background && (
              <Button size="sm" variant="quiet" onClick={() => setBackground(null)}>
                <Trash2 size={13} /> 移除
              </Button>
            )}
          </div>

          <div
            className="mt-3 grid h-[180px] place-items-center rounded-panel border border-dashed border-lineStrong bg-surface2 bg-cover bg-center"
            style={background ? { backgroundImage: `url(${background})` } : undefined}
          >
            {!background && (
              <div className="grid place-items-center gap-2 text-faint">
                <ImagePlus size={22} />
                <span className="text-footnote">未设置背景图</span>
              </div>
            )}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload(file);
            }}
          />
          <Button
            className="mt-3 w-full"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus size={14} /> {busy ? '处理中…' : background ? '更换图片' : '导入图片'}
          </Button>

          <label className="mt-5 block">
            <span className="mb-1.5 flex items-center justify-between text-footnote text-muted">
              模糊程度
              <span className="tabular-nums text-ink">{blur}px</span>
            </span>
            <input
              type="range"
              min={0}
              max={30}
              step={1}
              value={blur}
              disabled={!background}
              onChange={(event) => setBlur(Number(event.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-pill bg-[rgba(120,120,128,0.25)] accent-[var(--accent)] disabled:opacity-40"
              style={{ accentColor: 'var(--accent)' }}
            />
          </label>
        </Card>
      </div>
    </div>
  );
}
