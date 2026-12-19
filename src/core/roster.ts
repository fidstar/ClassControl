import { useDataStore } from '@/store/dataStore';
import { roleName } from '@/core/roles';
import type { RoleId, Student } from '@/types';

/**
 * 身份 ↔ 名册的映射。
 *
 * 登录后由「当前岗位」反查名册里担任该职务的同学；
 * 名册导入或更新后，这里会自动跟着变化。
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
  return students.find((student) => student.roles.includes(roleId))?.name ?? roleName(roleId);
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
