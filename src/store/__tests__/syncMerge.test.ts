import { describe, expect, it } from 'vitest';
import { changedPaths, mergeSnapshot, SYNC_PATHS } from '@/store/syncMerge';

interface DemoSnapshot {
  data: { todos: { id: string }[]; students: { id: string }[] };
  tasks: { id: string }[];
  announcements: { id: string }[];
}

const base: DemoSnapshot = {
  data: { todos: [{ id: 't-old' }], students: [{ id: 's1' }] },
  tasks: [{ id: 'task-1' }],
  announcements: [],
};

describe('changedPaths', () => {
  it('只上报本次变化的模块', () => {
    const next: DemoSnapshot = { ...base, announcements: [{ id: 'a1' }] };
    expect(changedPaths(base, next)).toEqual(['announcements']);
  });

  it('首次推送时上报全部模块', () => {
    expect(changedPaths(null, base)).toEqual([...SYNC_PATHS]);
  });

  it('内容一致时返回空数组', () => {
    expect(changedPaths(base, JSON.parse(JSON.stringify(base)) as DemoSnapshot)).toEqual([]);
  });
});

describe('mergeSnapshot', () => {
  it('只覆盖自己改过的模块，保留对方的其他模块', () => {
    const remote: DemoSnapshot = {
      data: { todos: [{ id: 'remote' }], students: [{ id: 's1' }] },
      tasks: [{ id: 'task-1' }],
      announcements: [],
    };
    const incoming: DemoSnapshot = {
      data: { todos: [{ id: 'local' }], students: [{ id: 's1' }] },
      tasks: [],
      announcements: [],
    };

    const merged = mergeSnapshot(remote, incoming, ['data.todos']) as DemoSnapshot;
    expect(merged.data.todos).toEqual([{ id: 'local' }]);
    expect(merged.data.students).toEqual([{ id: 's1' }]);
    expect(merged.tasks).toEqual([{ id: 'task-1' }]);
  });

  it('云端为空时直接采用本地快照', () => {
    expect(mergeSnapshot(null, base, ['tasks'])).toBe(base);
  });

  it('忽略不在白名单中的路径', () => {
    const remote: DemoSnapshot = { ...base, tasks: [{ id: 'remote-task' }] };
    const merged = mergeSnapshot(remote, { ...base, tasks: [] }, ['tasks', '__proto__']) as DemoSnapshot;
    expect(merged.tasks).toEqual([]);
  });
});
