const SERIES_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
];

/** 分数分布柱状图 */
export function DistributionChart({ buckets }: { buckets: { label: string; count: number }[] }) {
  const width = 520;
  const height = 230;
  const pad = { left: 34, right: 12, top: 18, bottom: 34 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = Math.max(1, ...buckets.map((bucket) => bucket.count));
  const slot = innerW / buckets.length;
  const barW = Math.min(58, slot * 0.56);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="班级分数分布">
      {[0, 0.5, 1].map((ratio) => {
        const yPos = pad.top + innerH * (1 - ratio);
        return (
          <g key={ratio}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={yPos}
              y2={yPos}
              stroke="var(--line)"
              strokeWidth="1"
            />
            <text x={pad.left - 8} y={yPos + 4} textAnchor="end" fontSize="10" fill="var(--faint)">
              {Math.round(max * ratio)}
            </text>
          </g>
        );
      })}
      {buckets.map((bucket, index) => {
        const barH = (bucket.count / max) * innerH;
        const xPos = pad.left + slot * index + (slot - barW) / 2;
        const yPos = pad.top + innerH - barH;
        return (
          <g key={bucket.label}>
            <rect
              x={xPos}
              y={yPos}
              width={barW}
              height={Math.max(bucket.count ? 2 : 0, barH)}
              rx="6"
              fill={index === 0 ? 'var(--danger)' : 'var(--accent)'}
              opacity={index === 0 ? 0.85 : 0.9}
            />
            <text
              x={xPos + barW / 2}
              y={yPos - 6}
              textAnchor="middle"
              fontSize="11"
              fill="var(--muted)"
            >
              {bucket.count}
            </text>
            <text
              x={pad.left + slot * index + slot / 2}
              y={height - 12}
              textAnchor="middle"
              fontSize="10"
              fill="var(--faint)"
            >
              {bucket.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** 科目均分横条 */
export function SubjectAvgBars({
  items,
}: {
  items: { subject: string; average: number; passRate: number; count?: number }[];
}) {
  if (!items.length) {
    return <p className="text-footnote text-muted">这场考试还没有科目，可在「考试设置」中添加。</p>;
  }
  return (
    <div className="grid gap-3">
      {items.map((item, index) => (
        <div key={item.subject}>
          <div className="flex items-baseline justify-between">
            <span className="text-footnote text-ink">{item.subject}</span>
            {item.count === 0 ? (
              <span className="text-tiny text-faint">暂无成绩</span>
            ) : (
              <span className="text-tiny tabular-nums text-muted">
                均分 <span className="font-semibold text-ink">{item.average.toFixed(1)}</span> · 及格率{' '}
                {item.passRate.toFixed(0)}%
              </span>
            )}
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[rgba(120,120,128,0.16)]">
            <div
              className="h-full rounded-full transition-[width] duration-500 ease-apple"
              style={{
                width: `${Math.min(100, item.count === 0 ? 0 : item.average)}%`,
                background: SERIES_COLORS[index % SERIES_COLORS.length],
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/** 学期均分趋势 */
export function TermTrend({ points }: { points: { label: string; value: number }[] }) {
  const width = 680;
  const height = 220;
  const pad = { left: 40, right: 16, top: 18, bottom: 32 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const values = points.map((point) => point.value);
  const lowest = values.length ? Math.min(...values) : 60;
  const highest = values.length ? Math.max(...values) : 90;
  const min = Math.max(0, Math.floor((lowest - 5) / 10) * 10);
  const max = Math.min(100, Math.max(min + 10, Math.ceil((highest + 5) / 10) * 10));
  const ticks: number[] = [];
  for (let tick = min; tick <= max; tick += 10) ticks.push(tick);

  const x = (index: number) =>
    pad.left + (points.length <= 1 ? innerW / 2 : (innerW / (points.length - 1)) * index);
  const y = (value: number) => pad.top + innerH - ((value - min) / (max - min)) * innerH;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="学期班级均分趋势">
      {ticks.map((tick) => (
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
          <text
            x={x(index)}
            y={y(point.value) - 9}
            textAnchor="middle"
            fontSize="10"
            fill="var(--muted)"
          >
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
