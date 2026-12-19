import { describe, expect, it } from 'vitest';
import { initialOf } from '@/core/roster';

describe('initialOf 首字母', () => {
  it('中文姓氏按拼音归到对应字母', () => {
    expect(initialOf('张三')).toBe('Z');
    expect(initialOf('李四')).toBe('L');
    expect(initialOf('王五')).toBe('W');
    expect(initialOf('安然')).toBe('A');
    expect(initialOf('欧阳锋')).toBe('O');
  });

  it('英文名统一转大写', () => {
    expect(initialOf('alice')).toBe('A');
  });

  it('空名与符号归入 #', () => {
    expect(initialOf('')).toBe('#');
    expect(initialOf('123')).toBe('#');
  });
});
