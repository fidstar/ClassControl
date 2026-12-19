/** 服务端共享类型：不依赖前端别名，便于 Vercel Edge Function 直接打包 */

export interface GiteeConfig {
  owner: string;
  repo: string;
  branch: string;
  /** 数据文件路径，默认 classcontrol/data.json */
  path: string;
  /** Gitee 私人令牌，只保存在服务端 */
  token: string;
}

export interface ClassRecord {
  id: string;
  name: string;
  term: string;
  /** 5 位班级前缀 */
  prefix: string;
  /** 岗位 → 5 位口令 */
  roleCodes: Record<string, string>;
  enabledRoles: string[];
  storage: GiteeConfig | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface SessionPayload {
  classId: string;
  roleId: string;
  exp: number;
  /** 签发时该岗位口令的指纹：口令被重置后旧会话自然失效 */
  sig?: string;
}

export interface Registry {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  del: (key: string) => Promise<void>;
}

export const CLASS_KEY = (id: string) => `cc:class:${id}`;
export const PREFIX_KEY = (prefix: string) => `cc:prefix:${prefix}`;
