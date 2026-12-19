/**
 * 班级快照的合并工具（纯函数，便于单测）。
 *
 * 快照按「模块路径」拆分：客户端回写时只上报本次改动过的模块，
 * 服务端把这些模块贴到云端快照上，未改动的模块保留其他人的版本。
 */

/** 可独立合并的模块路径（与服务端 SYNC_PATHS 保持一致） */
export const SYNC_PATHS = [
  'classInfo',
  'workflowAutoApprove',
  'auditLogs',
  'data.students',
  'data.todos',
  'data.workflows',
  'data.inspections',
  'data.inspectionDocs',
  'data.profileEntries',
  'data.tickets',
  'data.ledger',
  'data.rollcalls',
  'announcements',
  'tasks',
  'grades',
  'aiPrompts',
] as const;

export function pickPath(root: unknown, path: string): unknown {
  let node: unknown = root;
  for (const segment of path.split('.')) {
    if (!node || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[segment];
  }
  return node;
}

/** 对比上一份快照，找出本次真正变化的模块 */
export function changedPaths(previous: unknown, next: unknown): string[] {
  if (!previous) return [...SYNC_PATHS];
  return SYNC_PATHS.filter(
    (path) => JSON.stringify(pickPath(previous, path)) !== JSON.stringify(pickPath(next, path)),
  );
}

/** 冲突时把本地改动贴到云端快照上（未改动模块保留对方的版本） */
export function mergeSnapshot(remote: unknown, incoming: unknown, changed: string[]): unknown {
  if (!remote || typeof remote !== 'object') return incoming;
  const paths = changed.filter((path) => (SYNC_PATHS as readonly string[]).includes(path));
  if (!paths.length) return incoming;

  const merged = JSON.parse(JSON.stringify(remote)) as Record<string, unknown>;
  paths.forEach((path) => {
    const segments = path.split('.');
    let source: unknown = incoming;
    let target: Record<string, unknown> = merged;
    for (let index = 0; index < segments.length - 1; index += 1) {
      const segment = segments[index];
      if (!source || typeof source !== 'object') return;
      source = (source as Record<string, unknown>)[segment];
      if (!target[segment] || typeof target[segment] !== 'object') target[segment] = {};
      target = target[segment] as Record<string, unknown>;
    }
    const leaf = segments[segments.length - 1];
    if (source && typeof source === 'object' && Object.prototype.hasOwnProperty.call(source, leaf)) {
      target[leaf] = (source as Record<string, unknown>)[leaf];
    }
  });
  return merged;
}
