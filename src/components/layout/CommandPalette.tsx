import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CornerDownLeft, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useVisibleNav } from '@/hooks/useVisibleNav';
import { Modal } from '@/components/ui/Modal';
import { canView } from '@/core/permissions';
import { useAppStore } from '@/store/appStore';
import { roleName } from '@/core/roles';

interface Entry {
  key: string;
  label: string;
  hint: string;
  run: () => void;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const groups = useVisibleNav();
  const setRole = useAppStore((s) => s.setRole);
  const enabledRoles = useAppStore((s) => s.enabledRoles);
  const currentRole = useAppStore((s) => s.currentRole);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  const entries = useMemo<Entry[]>(() => {
    const navEntries: Entry[] = groups.flatMap((group) =>
      group.items.map((item) => ({
        key: `nav-${item.path}`,
        label: item.label,
        hint: `${group.label} · ${item.desc}`,
        run: () => navigate(item.path),
      })),
    );
    const roleEntries: Entry[] = enabledRoles
      .filter((role) => role !== currentRole && canView('dashboard', role))
      .map((role) => ({
        key: `role-${role}`,
        label: `切换到 ${roleName(role)} 视角`,
        hint: '演示模式 · 权限即时重算',
        run: () => setRole(role),
      }));
    return [...navEntries, ...roleEntries];
  }, [groups, enabledRoles, currentRole, navigate, setRole]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return entries.slice(0, 10);
    return entries
      .filter((entry) => `${entry.label}${entry.hint}`.toLowerCase().includes(keyword))
      .slice(0, 10);
  }, [entries, query]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  const exec = (entry?: Entry) => {
    if (!entry) return;
    entry.run();
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="快速跳转" desc="搜索模块名称，或直接切换身份视角" width={560}>
      <div className="flex items-center gap-2.5 rounded-field border border-line bg-surface2 px-3 py-2.5">
        <Search size={16} className="text-faint" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setActive((i) => Math.min(i + 1, filtered.length - 1));
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            }
            if (event.key === 'Enter') {
              event.preventDefault();
              exec(filtered[active]);
            }
          }}
          placeholder="输入关键词，例如：成绩 / 岗位 / 工单"
          className="w-full bg-transparent text-subhead text-ink outline-none placeholder:text-faint"
        />
        <span className="flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 text-tiny text-faint">
          <CornerDownLeft size={11} /> 回车
        </span>
      </div>

      <div className="mt-2 pb-1">
        {filtered.length === 0 && (
          <p className="py-8 text-center text-subhead text-muted">没有匹配的模块，换个关键词试试</p>
        )}
        {filtered.map((entry, index) => (
          <button
            key={entry.key}
            type="button"
            onMouseEnter={() => setActive(index)}
            onClick={() => exec(entry)}
            className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors ${
              index === active ? 'bg-accentSoft' : 'hover:bg-[rgba(120,120,128,0.10)]'
            }`}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-subhead text-ink">{entry.label}</span>
              <span className="block truncate text-tiny text-faint">{entry.hint}</span>
            </span>
            <ArrowRight size={14} className={index === active ? 'text-accent' : 'text-faint'} />
          </button>
        ))}
      </div>
    </Modal>
  );
}
