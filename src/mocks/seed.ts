import type { RoleId, Student } from '@/types';
/**
 * 种子数据：全部为化名与虚构信息，用于演示，不含任何真实个人信息。
 * 姓名 同学01~同学30，学号 2026000001 起顺延，寝室 A-101~A-109 + 校外住宿。
 */

const DORM_UNITS = ['A-101', 'A-102', 'A-103', 'A-104', 'A-105', 'A-106', 'A-107', 'A-108', 'A-109', '校外住宿'];

const HOMETOWNS = ['示例省甲市', '示例省乙市', '示例省丙市', '示例省丁市', '示例省戊市'];

/** 真实岗位分布复刻：11 个在岗岗位 + 6 名寝室长（含 3 人兼任） */
const ROLE_MAP_BY_INDEX: Record<number, RoleId[]> = {
  1: ['monitor'],
  2: ['secretary'],
  3: ['academic'],
  4: ['academic'],
  5: ['psych'],
  6: ['welfare'],
  7: ['life'],
  8: ['artsport', 'dormhead'],
  9: ['publicity', 'dormhead'],
  10: ['organize'],
  11: ['girls', 'dormhead'],
  12: ['dormhead'],
  13: ['dormhead'],
  14: ['dormhead'],
};

const TAG_POOL = [['摄影'], ['篮球', '跑步'], ['剪视频'], ['唱歌'], ['志愿服务'], ['羽毛球'], ['书法'], []];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export const SEED_STUDENTS: Student[] = Array.from({ length: 30 }, (_, idx) => {
  const i = idx + 1;
  const gender = i <= 14 ? 'male' : 'female';
  const dormIndex = Math.floor(idx / 3);
  return {
    id: `stu-${pad(i)}`,
    name: `同学${pad(i)}`,
    gender,
    studentNo: `2026${String(i).padStart(6, '0')}`,
    roles: ROLE_MAP_BY_INDEX[i] ?? [],
    dorm: DORM_UNITS[dormIndex] ?? '校外住宿',
    phone: `138****${String(i).padStart(4, '0')}`,
    hometown: HOMETOWNS[idx % HOMETOWNS.length],
    tags: TAG_POOL[idx % TAG_POOL.length],
    honors: i % 7 === 0 ? ['校级优秀学生干部'] : [],
  };
});

/** 岗位关闭时移交事项的模拟数量（真实系统由任务/审批接口返回） */
export const HANDOVER_MOCK: Record<string, { taskCount: number; approvalCount: number }> = {
  academic: { taskCount: 4, approvalCount: 0 },
  psych: { taskCount: 1, approvalCount: 2 },
  welfare: { taskCount: 2, approvalCount: 0 },
  life: { taskCount: 3, approvalCount: 1 },
  artsport: { taskCount: 2, approvalCount: 0 },
  sports: { taskCount: 1, approvalCount: 0 },
  publicity: { taskCount: 2, approvalCount: 3 },
  organize: { taskCount: 3, approvalCount: 0 },
  girls: { taskCount: 1, approvalCount: 0 },
  dormhead: { taskCount: 5, approvalCount: 4 },
  secretary: { taskCount: 2, approvalCount: 2 },
  career: { taskCount: 0, approvalCount: 0 },
  rights: { taskCount: 0, approvalCount: 0 },
  discipline: { taskCount: 1, approvalCount: 0 },
  labor: { taskCount: 1, approvalCount: 0 },
  safety: { taskCount: 0, approvalCount: 0 },
  network: { taskCount: 0, approvalCount: 0 },
  practice: { taskCount: 1, approvalCount: 0 },
};

/** 取某个岗位对应的成员姓名（用于工作台问候语「职务 + 姓名」） */
export function nameOfRole(roleId: RoleId): string {
  if (roleId === 'member') return '同学30';
  const holder = SEED_STUDENTS.find((student) => student.roles.includes(roleId));
  return holder?.name ?? '演示账号';
}
