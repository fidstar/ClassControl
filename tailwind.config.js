/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        surface2: 'var(--surface-2)',
        ink: 'var(--text)',
        muted: 'var(--muted)',
        faint: 'var(--faint)',
        line: 'var(--line)',
        lineStrong: 'var(--line-strong)',
        accent: 'var(--accent)',
        accentSoft: 'var(--accent-soft)',
        glass: 'var(--glass)',
        ok: 'var(--ok)',
        warn: 'var(--warn)',
        danger: 'var(--danger)',
      },
      borderRadius: {
        card: '26px',
        panel: '16px',
        field: '12px',
        pill: '980px',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },
      fontFamily: {
        sans: [
          'SF Pro Display',
          'SF Pro Text',
          '-apple-system',
          'BlinkMacSystemFont',
          'PingFang SC',
          'Microsoft YaHei',
          'sans-serif',
        ],
        mono: ['SF Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        large: ['34px', { lineHeight: '1.15', letterSpacing: '-0.028em', fontWeight: '600' }],
        title1: ['28px', { lineHeight: '1.2', letterSpacing: '-0.024em', fontWeight: '600' }],
        title2: ['22px', { lineHeight: '1.25', letterSpacing: '-0.02em', fontWeight: '600' }],
        headline: ['17px', { lineHeight: '1.4', letterSpacing: '-0.01em', fontWeight: '600' }],
        body: ['17px', { lineHeight: '1.5', letterSpacing: '-0.01em' }],
        callout: ['16px', { lineHeight: '1.5' }],
        subhead: ['15px', { lineHeight: '1.5' }],
        footnote: ['13px', { lineHeight: '1.45' }],
        caption: ['12px', { lineHeight: '1.4' }],
        tiny: ['11px', { lineHeight: '1.4' }],
      },
      transitionTimingFunction: {
        apple: 'cubic-bezier(.22, 1, .36, 1)',
      },
      maxWidth: {
        canvas: '1180px',
      },
    },
  },
  plugins: [],
};
