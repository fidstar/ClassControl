import type { ModuleId, RoleDef, RoleId } from '@/types';

/**
 * 19 个内置岗位。默认开关依据名册「职务」列：
 * 名册中实际存在的 11 个岗位默认开启，其余默认关闭。
 * v1.2：取消「活动与报名」，考勤收敛为「点名」，新增「待办清单」。
 */
export const ROLES: RoleDef[] = [
  {
    id: 'monitor',
    name: '班长',
    short: '班长',
    desc: '全局设置、岗位与口令、工作流审核、匿名评价处理',
    group: 'core',
    defaultEnabled: true,
    modules: ['settings', 'audit', 'tickets', 'workflow'],
  },
  {
    id: 'secretary',
    name: '团支书',
    short: '团支书',
    desc: '公告发布、团日活动、工作流搭建（需班长审核）',
    group: 'core',
    defaultEnabled: true,
    modules: ['announcements', 'workflow'],
  },
  {
    id: 'academic',
    name: '学习委员',
    short: '学委',
    desc: '成绩中心、学情分析档案字段',
    group: 'core',
    defaultEnabled: true,
    modules: ['grades', 'profiles'],
  },
  {
    id: 'psych',
    name: '心理委员',
    short: '心理',
    desc: '成长与关怀档案、个人情绪画像',
    group: 'core',
    defaultEnabled: true,
    modules: ['care', 'profiles'],
  },
  {
    id: 'welfare',
    name: '公益委员',
    short: '公益',
    desc: '关怀档案、公益参与记录',
    group: 'core',
    defaultEnabled: true,
    modules: ['care', 'profiles'],
  },
  {
    id: 'life',
    name: '生活委员',
    short: '生活',
    desc: '班费与物资、宿舍与卫生、点名',
    group: 'core',
    defaultEnabled: true,
    modules: ['ledger', 'dorm', 'rollcall', 'profiles'],
  },
  {
    id: 'artsport',
    name: '文体委员',
    short: '文体',
    desc: '文体特长档案字段、活动记录',
    group: 'core',
    defaultEnabled: true,
    modules: ['profiles'],
  },
  {
    id: 'sports',
    name: '体育委员',
    short: '体育',
    desc: '体测组织、体育表现档案字段',
    group: 'optional',
    defaultEnabled: false,
    modules: ['profiles'],
  },
  {
    id: 'publicity',
    name: '宣传委员',
    short: '宣传',
    desc: '公告阅览、宣传素材档案字段',
    group: 'core',
    defaultEnabled: true,
    modules: ['profiles'],
  },
  {
    id: 'organize',
    name: '组织委员',
    short: '组织',
    desc: '工作流执行、组织经历档案字段',
    group: 'core',
    defaultEnabled: true,
    modules: ['workflow', 'profiles'],
  },
  {
    id: 'girls',
    name: '女生委员',
    short: '女生',
    desc: '女生关怀字段（受限）、宿舍只读',
    group: 'core',
    defaultEnabled: true,
    modules: ['care', 'dorm'],
  },
  {
    id: 'dormhead',
    name: '寝室长',
    short: '寝室长',
    desc: '本寝室点名、卫生自评、寝室备注',
    group: 'core',
    defaultEnabled: true,
    modules: ['rollcall', 'dorm'],
  },
  {
    id: 'career',
    name: '就业委员',
    short: '就业',
    desc: '就业信息、简历互助',
    group: 'optional',
    defaultEnabled: false,
    modules: [],
  },
  {
    id: 'rights',
    name: '权益委员',
    short: '权益',
    desc: '权益提案、后勤反馈',
    group: 'optional',
    defaultEnabled: false,
    modules: [],
  },
  {
    id: 'discipline',
    name: '纪检委员',
    short: '纪检',
    desc: '课堂纪律、晚自习点名',
    group: 'optional',
    defaultEnabled: false,
    modules: ['rollcall'],
  },
  {
    id: 'labor',
    name: '劳动委员',
    short: '劳动',
    desc: '值日排班、劳动教育',
    group: 'optional',
    defaultEnabled: false,
    modules: ['dorm'],
  },
  {
    id: 'safety',
    name: '安全委员',
    short: '安全',
    desc: '安全排查、应急联系人',
    group: 'optional',
    defaultEnabled: false,
    modules: [],
  },
  {
    id: 'network',
    name: '网络委员',
    short: '网络',
    desc: '班级新媒体、素材归档',
    group: 'optional',
    defaultEnabled: false,
    modules: [],
  },
  {
    id: 'practice',
    name: '实践委员',
    short: '实践',
    desc: '社会实践、志愿时长',
    group: 'optional',
    defaultEnabled: false,
    modules: [],
  },
];

export const ALL_ROLE_IDS: RoleId[] = ROLES.map((r) => r.id);

export const DEFAULT_ENABLED_ROLES: RoleId[] = ROLES.filter((r) => r.defaultEnabled).map((r) => r.id);

export const ROLE_MAP: Record<RoleId, RoleDef> = ROLES.reduce(
  (acc, role) => {
    acc[role.id] = role;
    return acc;
  },
  {} as Record<RoleId, RoleDef>,
);

export const MEMBER_ROLE: RoleDef = {
  id: 'member',
  name: '普通同学',
  short: '同学',
  desc: '查看通知、被点名、提交匿名评价',
  group: 'core',
  defaultEnabled: true,
  modules: [],
};

export function roleName(roleId: RoleId): string {
  if (roleId === 'member') return MEMBER_ROLE.name;
  return ROLE_MAP[roleId]?.name ?? roleId;
}

/** 岗位关闭后，权限移交班长 */
export const HANDOVER_TARGET: RoleId = 'monitor';

/** 专属模块（关闭岗位时用于提示） */
export function exclusiveModules(roleId: RoleId): ModuleId[] {
  return ROLE_MAP[roleId]?.modules ?? [];
}
