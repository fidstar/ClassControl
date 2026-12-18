/** 19 个内置岗位 + 普通同学 */
export type RoleId =
  | 'monitor'
  | 'secretary'
  | 'academic'
  | 'psych'
  | 'welfare'
  | 'life'
  | 'artsport'
  | 'sports'
  | 'publicity'
  | 'organize'
  | 'girls'
  | 'dormhead'
  | 'career'
  | 'rights'
  | 'discipline'
  | 'labor'
  | 'safety'
  | 'network'
  | 'practice'
  | 'member';

/** 模块标识（= 权限矩阵的行） */
export type ModuleId =
  | 'dashboard'
  | 'todos'
  | 'students'
  | 'profiles'
  | 'rollcall'
  | 'announcements'
  | 'tasks'
  | 'workflow'
  | 'grades'
  | 'care'
  | 'tickets'
  | 'ledger'
  | 'dorm'
  | 'insights'
  | 'settings'
  | 'audit';

/**
 * 模块权限
 * full   全权：增删改 + 导出
 * manage 管理：可增改，不可删除/导出
 * read   只读全部
 * scope  受限范围（本寝室 / 本人 / 指派给我）
 * edit   仅可编辑指定字段
 * none   无权限
 */
export type Permission = 'full' | 'manage' | 'read' | 'scope' | 'edit' | 'none';

export type Action = 'view' | 'create' | 'update' | 'delete' | 'approve' | 'export' | 'configure';

export type DataScope = 'class' | 'dorm' | 'self' | 'assigned' | 'granted';

export interface RoleDef {
  id: RoleId;
  name: string;
  short: string;
  desc: string;
  group: 'core' | 'optional';
  defaultEnabled: boolean;
  modules: ModuleId[];
}

export interface Student {
  id: string;
  name: string;
  gender: 'male' | 'female';
  studentNo: string;
  roles: RoleId[];
  dorm: string;
  phone: string;
  hometown: string;
  tags: string[];
  honors: string[];
}

export interface ClassSettings {
  className: string;
  term: string;
  enabledRoles: RoleId[];
  dormHeadScope: boolean;
}

export interface HandoverPreview {
  roleId: RoleId;
  taskCount: number;
  approvalCount: number;
  moduleIds: ModuleId[];
  memberCount: number;
}

export interface AuditLog {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  scope: string;
  result: 'ok' | 'fail';
}

export interface ApiEnvelope<T> {
  code: number;
  message: string;
  data: T;
  traceId: string;
}

export type ApiErrorCode =
  | 0
  | 40001
  | 40101
  | 40301
  | 40302
  | 40303
  | 40401
  | 40901
  | 42901
  | 50001;

export interface OverviewStats {
  pending: number;
  overdue: number;
  totalTodos: number;
  attendanceRate: number;
  taskDoneRate: number;
  ticketResponseHours: number;
  studentCount: number;
}

/** 班级信息（班长可自定义） */
export interface ClassInfo {
  className: string;
  term: string;
  slogan: string;
  masterName: string;
  note: string;
}

/** 岗位绑定口令：前 5 位班级前缀 + 后 5 位岗位码 */
export interface RoleCode {
  prefix: string;
  roleCodes: Partial<Record<RoleId, string>>;
  updatedAt: string;
  boundRole: RoleId | null;
}

/** 待办清单条目 */
export interface Todo {
  id: string;
  title: string;
  note?: string;
  date: string;
  remindAt?: string;
  ownerName: string;
  /** 归属岗位：催办/升级等系统待办用它定位，避免依赖姓名 */
  ownerRole?: RoleId;
  /** 关联任务 id：系统生成的催办/升级待办用它去重 */
  taskId?: string;
  /** 待办来源，区分人工创建与系统派生 */
  kind?: 'manual' | 'remind' | 'escalate';
  sharedWith: RoleId[];
  done: boolean;
}
