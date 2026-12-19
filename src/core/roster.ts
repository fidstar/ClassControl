import { useDataStore } from '@/store/dataStore';
import type { RoleId, Student } from '@/types';

/**
 * 身份 ↔ 名册的映射。
 *
 * 演示模式没有登录态，用「当前岗位」反查名册里担任该职务的同学；
 * 名册被导入覆盖后，这里会自动跟着变化，避免出现种子数据里的化名。
 */
function roster(): Student[] {
  return useDataStore.getState().students;
}

/** 当前岗位对应的同学姓名（用于问候语、发起人、待办归属） */
export function rosterName(roleId: RoleId): string {
  const students = roster();
  if (roleId === 'member') {
    const plain = students.find((student) => student.roles.length === 0);
    const fallback = plain ?? students[students.length - 1];
    return fallback?.name ?? '同学';
  }
  return students.find((student) => student.roles.includes(roleId))?.name ?? '演示账号';
}

/** 当前岗位对应的同学 id（用于回执已读、个人成绩） */
export function rosterStudentId(roleId: RoleId): string {
  const students = roster();
  if (roleId === 'member') {
    const plain = students.find((student) => student.roles.length === 0);
    return (plain ?? students[students.length - 1])?.id ?? '';
  }
  return students.find((student) => student.roles.includes(roleId))?.id ?? '';
}
