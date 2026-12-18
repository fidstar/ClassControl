/** 百分比横条：用于按点名任务的出勤率 */
export function RateBars({ items }: { items: { label: string; rate: number; hint: string }[] }) {
  return (
    <div className="grid gap-3.5">
      {items.map((item) => (
        <div key={item.label}>
          <div className="flex items-baseline justify-between">
            <span className="text-footnote text-ink">{item.label}</span>
            <span className="text-tiny tabular-nums text-muted">
              <span className="font-semibold text-ink">{item.rate.toFixed(1)}</span>% · {item.hint}
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[rgba(120,120,128,0.16)]">
            <div
              className="h-full rounded-full transition-[width] duration-500 ease-apple"
              style={{
                width: `${Math.min(100, Math.max(0, item.rate))}%`,
                background: item.rate >= 95 ? 'var(--ok)' : item.rate >= 85 ? 'var(--accent)' : 'var(--warn)',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/** 周次折线：卫生检查均分 */
export function WeeklyLine({ points }: { points: { label: string; value: number }[] }) {
  const width = 640;
  const height = 210;
  const pad = { left: 38, right: 16, top: 16, bottom: 30 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const min = 60;
  const max = 100;

  const x = (index: number) =>
    pad.left + (points.length <= 1 ? innerW / 2 : (innerW / (points.length - 1)) * index);
  const y = (value: number) => pad.top + innerH - ((value - min) / (max - min)) * innerH;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="卫生检查周均分趋势">
      {[60, 70, 80, 90, 100].map((tick) => (
        <g key={tick}>
          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={y(tick)}
            y2={y(tick)}
            stroke="var(--line)"
            strokeWidth="1"
          />
          <text x={pad.left - 8} y={y(tick) + 4} textAnchor="end" fontSize="10" fill="var(--faint)">
            {tick}
          </text>
        </g>
      ))}
      <polyline
        points={points.map((point, index) => `${x(index)},${y(point.value)}`).join(' ')}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {points.map((point, index) => (
        <g key={point.label}>
          <circle cx={x(index)} cy={y(point.value)} r="3.5" fill="var(--accent)" />
          <text x={x(index)} y={y(point.value) - 9} textAnchor="middle" fontSize="10" fill="var(--muted)">
            {point.value.toFixed(1)}
          </text>
          <text x={x(index)} y={height - 10} textAnchor="middle" fontSize="10" fill="var(--faint)">
            {point.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** 状态分布横条：匿名评价 */
export function StatusBars({ items }: { items: { label: string; count: number; color: string }[] }) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  return (
    <div className="grid gap-3">
      {items.map((item) => {
        const percent = total ? (item.count / total) * 100 : 0;
        return (
          <div key={item.label}>
            <div className="flex items-baseline justify-between">
              <span className="text-footnote text-ink">{item.label}</span>
              <span className="text-tiny tabular-nums text-muted">
                {item.count} 条 · {percent.toFixed(0)}%
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[rgba(120,120,128,0.16)]">
              <div
                className="h-full rounded-full transition-[width] duration-500 ease-apple"
                style={{ width: `${percent}%`, background: item.color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
