/** 本地自然日 YYYY-MM-DD（toISOString 为 UTC，凌晨会差一天） */
export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** 与今天的自然日差值：正数表示未来，负数表示已逾期；日期非法返回 null */
export function daysFromToday(date: string): number | null {
  const target = new Date(`${date}T00:00:00`).getTime();
  if (Number.isNaN(target)) return null;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - start) / 86_400_000);
}
