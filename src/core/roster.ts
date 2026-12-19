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

/* ---------------- 首字母分组（姓名 / 点名共用） ---------------- */

/** 按拼音排序时每个字母的起始汉字：用于给中文姓氏定位首字母 */
const PINYIN_BOUNDARIES: [string, string][] = [
  ['A', '阿'],
  ['B', '八'],
  ['C', '擦'],
  ['D', '搭'],
  ['E', '蛾'],
  ['F', '发'],
  ['G', '噶'],
  ['H', '哈'],
  ['J', '击'],
  ['K', '喀'],
  ['L', '拉'],
  ['M', '妈'],
  ['N', '拿'],
  ['O', '哦'],
  ['P', '趴'],
  ['Q', '七'],
  ['R', '然'],
  ['S', '撒'],
  ['T', '他'],
  ['W', '挖'],
  ['X', '西'],
  ['Y', '压'],
  ['Z', '匝'],
];

const pinyinCollator = (() => {
  try {
    return new Intl.Collator('zh-Hans-CN-u-co-pinyin', { sensitivity: 'base' });
  } catch {
    return null;
  }
})();

const initialCache = new Map<string, string>();

/** 取姓氏拼音首字母；无法识别时归入 # */
export function initialOf(name: string): string {
  const first = name.trim().charAt(0);
  if (!first) return '#';
  const cached = initialCache.get(first);
  if (cached) return cached;

  let letter = '#';
  if (/^[A-Za-z]$/.test(first)) {
    letter = first.toUpperCase();
  } else if (pinyinCollator) {
    for (const [code, anchor] of PINYIN_BOUNDARIES) {
      if (pinyinCollator.compare(anchor, first) <= 0) letter = code;
      else break;
    }
  } else if (/[\u4e00-\u9fff]/.test(first)) {
    letter = '#';
  } else {
    letter = first.toUpperCase();
  }

  initialCache.set(first, letter);
  return letter;
}
