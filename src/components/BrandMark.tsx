import { useId } from 'react';

/**
 * 品牌标识（自绘 SVG）：青瓷渐变底 + 三节点串联路径，
 * 呼应「按岗位串联班级事务」的产品定位。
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
      <rect x="1.2" y="1.2" width="61.6" height="61.6" rx="14.8" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.6" />
      <path
        d="M18 45c8 0 7-13 14-13s7-11 14-11"
        fill="none"
        stroke="rgba(255,255,255,0.92)"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <circle cx="18" cy="45" r="4.4" fill="#fff" />
      <circle cx="32" cy="32" r="4.4" fill="#fff" />
      <circle cx="46" cy="21" r="7" fill="rgba(255,255,255,0.24)" />
      <circle cx="46" cy="21" r="4.4" fill="#fff" />
    </svg>
  );
}
