import { Plus, Receipt, Trash2, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Card, Chip, PageHeader } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { canEdit } from '@/core/permissions';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { roleName } from '@/core/roles';

/** 本地日期（toISOString 为 UTC，凌晨记账会记到前一天） */
function localDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function LedgerPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const ledger = useDataStore((s) => s.ledger);
  const addLedgerEntry = useDataStore((s) => s.addLedgerEntry);
  const removeLedgerEntry = useDataStore((s) => s.removeLedgerEntry);
  const toast = useToastStore((s) => s.push);

  const editable = canEdit('ledger', currentRole);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ type: 'out' as 'in' | 'out', amount: '', reason: '' });

  const { balance, income, expense } = useMemo(() => {
    const inc = ledger.filter((item) => item.type === 'in').reduce((sum, item) => sum + item.amount, 0);
    const exp = ledger.filter((item) => item.type === 'out').reduce((sum, item) => sum + item.amount, 0);
    return { balance: inc - exp, income: inc, expense: exp };
  }, [ledger]);

  const submit = () => {
    const amount = Number(draft.amount);
    if (!draft.reason.trim() || !Number.isFinite(amount) || amount <= 0) {
      toast('请填写金额与事由', { tone: 'warn' });
      return;
    }
    addLedgerEntry({
      date: localDate(),
      type: draft.type,
      amount,
      reason: draft.reason.trim(),
      by: roleName(currentRole),
    });
    setOpen(false);
    setDraft({ type: 'out', amount: '', reason: '' });
    toast('已记账', { tone: 'ok' });
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 班费"
        title="班费与物资"
        desc="生活委员负责记账与公示；班长、团支书与其他岗位只能查看，不能修改。"
        actions={
          editable ? (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus size={15} /> 记一笔
            </Button>
          ) : (
            <Chip tone="muted">只读</Chip>
          )
        }
      />

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="panel px-3 py-3 sm:px-5 sm:py-4">
          <p className="flex items-center gap-1.5 text-footnote text-muted">
            <Wallet size={13} /> 当前余额
          </p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums leading-none text-ink sm:text-[30px]">¥{balance}</p>
        </div>
        <div className="panel px-3 py-3 sm:px-5 sm:py-4">
          <p className="text-footnote text-muted">累计收入</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums leading-none text-ok sm:text-[30px]">¥{income}</p>
        </div>
        <div className="panel px-3 py-3 sm:px-5 sm:py-4">
          <p className="text-footnote text-muted">累计支出</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums leading-none text-danger sm:text-[30px]">¥{expense}</p>
        </div>
      </div>

      <Card className="mt-4" padded={false}>
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h2 className="flex items-center gap-2 text-headline text-ink">
            <Receipt size={16} className="text-muted" /> 收支明细
          </h2>
          <span className="text-tiny text-faint">{ledger.length} 条</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-footnote">
            <thead className="bg-surface2 text-tiny text-faint">
              <tr>
                <th className="px-5 py-2 text-left font-normal">日期</th>
                <th className="px-3 py-2 text-left font-normal">类型</th>
                <th className="px-3 py-2 text-left font-normal">金额</th>
                <th className="px-3 py-2 text-left font-normal">事由</th>
                <th className="px-3 py-2 text-left font-normal">经手人</th>
                <th className="px-5 py-2 text-right font-normal">操作</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((item) => (
                <tr key={item.id} className="border-t border-line">
                  <td className="px-5 py-2.5 font-mono text-tiny text-muted">{item.date}</td>
                  <td className="px-3 py-2.5">
                    <Chip tone={item.type === 'in' ? 'ok' : 'muted'}>{item.type === 'in' ? '收入' : '支出'}</Chip>
                  </td>
                  <td
                    className={`px-3 py-2.5 tabular-nums ${item.type === 'in' ? 'text-ok' : 'text-danger'}`}
                  >
                    {item.type === 'in' ? '+' : '-'}
                    {item.amount}
                  </td>
                  <td className="px-3 py-2.5 text-ink">{item.reason}</td>
                  <td className="px-3 py-2.5 text-muted">{item.by}</td>
                  <td className="px-5 py-2.5 text-right">
                    {editable ? (
                      <button
                        type="button"
                        onClick={() => {
                          removeLedgerEntry(item.id);
                          toast('已删除该笔记录', { tone: 'warn' });
                        }}
                        aria-label="删除记录"
                        className="text-faint transition-colors hover:text-danger"
                      >
                        <Trash2 size={14} />
                      </button>
                    ) : (
                      <span className="text-tiny text-faint">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-5 py-3 text-tiny leading-relaxed text-faint">
          公示版会隐藏经手人之外的任何个人信息；班费明细不进入 Git 同步范围。
        </p>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="记一笔"
        desc="生活委员专属操作"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              取消
            </Button>
            <Button size="sm" onClick={submit}>
              保存
            </Button>
          </>
        }
      >
        <div className="grid gap-3 pb-2">
          <div className="flex gap-2">
            {(['in', 'out'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setDraft({ ...draft, type })}
                className={`flex-1 rounded-panel border py-2 text-subhead transition-colors ${
                  draft.type === type
                    ? 'border-accent bg-accentSoft text-accent'
                    : 'border-line text-muted hover:text-ink'
                }`}
              >
                {type === 'in' ? '收入' : '支出'}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="mb-1 block text-footnote text-muted">金额</span>
            <input
              value={draft.amount}
              inputMode="decimal"
              onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
              placeholder="0.00"
              className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead outline-none focus:border-accent focus:bg-surface"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-footnote text-muted">事由</span>
            <input
              value={draft.reason}
              onChange={(event) => setDraft({ ...draft, reason: event.target.value })}
              placeholder="例如：团日活动物料"
              className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead outline-none focus:border-accent focus:bg-surface"
            />
          </label>
        </div>
      </Modal>
    </div>
  );
}
