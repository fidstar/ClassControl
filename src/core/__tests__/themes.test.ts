import { describe, expect, it } from 'vitest';
import { cssVariables, DEFAULT_THEME_ID, THEME_SPECS, themeSpecById, tokensFor } from '@/core/themes';

describe('主题预设', () => {
  it('默认主题是青瓷', () => {
    expect(DEFAULT_THEME_ID).toBe('celadon');
    expect(themeSpecById(DEFAULT_THEME_ID).label).toBe('青瓷');
  });

  it('11 套配色齐全且 id 唯一', () => {
    expect(THEME_SPECS).toHaveLength(11);
    expect(new Set(THEME_SPECS.map((spec) => spec.id)).size).toBe(11);
  });

  it('日间与夜间派生不同的背景与强调色', () => {
    const spec = themeSpecById(DEFAULT_THEME_ID);
    const light = tokensFor(spec, 'light');
    const dark = tokensFor(spec, 'dark');
    expect(light.bg).not.toBe(dark.bg);
    expect(light.accent).not.toBe(dark.accent);
  });

  it('token 能映射成 CSS 变量', () => {
    const vars = cssVariables(tokensFor(themeSpecById(DEFAULT_THEME_ID), 'light'));
    expect(vars['--accent']).toMatch(/^#/);
    expect(Object.keys(vars)).toContain('--surface');
  });

  it('未知主题回退到第一套', () => {
    expect(themeSpecById('not-exist').id).toBe(THEME_SPECS[0].id);
  });
});
