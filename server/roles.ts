/** 服务端使用的岗位清单（与前端 core/roles.ts 保持一致） */
export const ROLE_IDS = [
  'monitor',
  'secretary',
  'academic',
  'psych',
  'welfare',
  'life',
  'artsport',
  'sports',
  'publicity',
  'organize',
  'girls',
  'dormhead',
  'career',
  'rights',
  'discipline',
  'labor',
  'safety',
  'network',
  'practice',
] as const;

/** 名册里实际存在的 11 个岗位默认启用 */
export const DEFAULT_ENABLED_ROLES: string[] = [
  'monitor',
  'secretary',
  'academic',
  'psych',
  'welfare',
  'life',
  'artsport',
  'publicity',
  'organize',
  'girls',
  'dormhead',
];
