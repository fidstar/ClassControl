import { describe, expect, it } from 'vitest';
import { daysUntil, isOverdue, moveNode, todayIso, WORKFLOW_STATUS_LABEL } from '@/pages/workflow/meta';

function offsetDate(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

describe('工作流节点日期', () => {
  it('今天算未逾期，昨天算逾期', () => {
    expect(isOverdue(todayIso(), 'doing')).toBe(false);
    expect(isOverdue(offsetDate(-1), 'doing')).toBe(true);
  });

  it('已完成节点不提示逾期', () => {
    expect(isOverdue(offsetDate(-3), 'done')).toBe(false);
  });

  it('没有截止日期时不判定', () => {
    expect(isOverdue(undefined, 'pending')).toBe(false);
    expect(daysUntil(undefined)).toBeNull();
  });

  it('剩余天数按自然日计算', () => {
    expect(daysUntil(offsetDate(3))).toBe(3);
    expect(daysUntil(offsetDate(-2))).toBe(-2);
  });

  it('状态文案覆盖四种状态', () => {
    expect(Object.keys(WORKFLOW_STATUS_LABEL)).toHaveLength(4);
  });
});

describe('节点排序', () => {
  const list = ['a', 'b', 'c', 'd'];

  it('向后拖动插入到目标位置', () => {
    expect(moveNode(list, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
  });

  it('向前拖动插入到目标位置', () => {
    expect(moveNode(list, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('越界与原地不动时返回原数组', () => {
    expect(moveNode(list, 1, 1)).toBe(list);
    expect(moveNode(list, -1, 2)).toBe(list);
    expect(moveNode(list, 0, 9)).toBe(list);
  });

  it('不修改传入数组', () => {
    const source = ['a', 'b', 'c'];
    moveNode(source, 0, 2);
    expect(source).toEqual(['a', 'b', 'c']);
  });
});
