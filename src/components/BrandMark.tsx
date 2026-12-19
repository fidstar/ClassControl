import { useId } from 'react';

/**
 * 品牌标识（#07 四宫格）：青瓷渐变圆角底 + 四宫格，
 * 一格实心代表「正在处理的那件事」，其余为各岗位模块。
 */
export function BrandMark({ size = 36, className }: { size?: number; className?: string }) {
  const gradientId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="ClassControl 班宝"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--accent-hover)" />
          <stop offset="100%" stopColor="var(--accent)" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradientId})`} />
      <rect
        x="1.2"
        y="1.2"
        width="61.6"
        height="61.6"
        rx="14.8"
        fill="none"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1.6"
      />
      <g fill="none" stroke="#fff" strokeWidth="3.2" strokeLinejoin="round">
        <rect x="16" y="16" width="14" height="14" rx="4" />
        <rect x="34" y="16" width="14" height="14" rx="4" />
        <rect x="16" y="34" width="14" height="14" rx="4" />
      </g>
      <rect x="34" y="34" width="14" height="14" rx="4" fill="#fff" />
    </svg>
  );
}
