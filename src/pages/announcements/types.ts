import type { RoleId } from '@/types';

/**
 * 通知公告 · 本地数据契约（Cloverine-Hou 自有）
 *
 * 注意：按协作流程，共享类型最终应收敛到 src/types/index.ts，
 * 数据层应收敛到 src/store/dataStore.ts。这里先在页面自有作用域内闭环，
 * 待负责人在 Issue 中合并后再迁移引用（仅改 import，不动业务逻辑）。
 */

export type AnnouncementScope = 'class' | 'dorm' | 'role' | 'person';

export interface AnnouncementAttachment {
  id: string;
  name: string;
}

export interface Announcement {
  id: string;
  title: string;
  /** 正文，保留换行，展示时按段落渲染 */
  content: string;
  authorRole: RoleId;
  authorName: string;
  /** 可见范围 */
  scope: AnnouncementScope;
  /** 范围目标：寝室号 / 岗位 id / 学生 id；全班时为空串 */
  scopeTarget: string;
  pinned: boolean;
  needReceipt: boolean;
  attachments: AnnouncementAttachment[];
  /** ISO 时间；晚于当前时间视为「定时发布」 */
  publishAt: string;
  createdAt: string;
  updatedAt: string;
  /** 已读回执：已读学生 id 列表 */
  readBy: string[];
}

export interface AnnouncementTemplate {
  id: string;
  name: string;
  title: string;
  content: string;
}

export const SCOPE_OPTIONS: { value: AnnouncementScope; label: string }[] = [
  { value: 'class', label: '全班' },
  { value: 'dorm', label: '寝室' },
  { value: 'role', label: '岗位' },
  { value: 'person', label: '个人' },
];

export const SCOPE_LABEL: Record<AnnouncementScope, string> = {
  class: '全班',
  dorm: '寝室',
  role: '岗位',
  person: '个人',
};

/** PRD 5.4 规定的 7 个内置模板 */
export const ANNOUNCEMENT_TEMPLATES: AnnouncementTemplate[] = [
  {
    id: 'meeting',
    name: '会议通知',
    title: '关于召开 XX 会议的通知',
    content:
      '各位同学：\n\n兹定于 X 月 X 日（周 X）XX:XX 在 XX 召开 XX 会议，请准时参加。\n\n议题：\n1. \n2. \n\n请提前 5 分钟到场，带好相关材料。',
  },
  {
    id: 'collect',
    name: '材料收集',
    title: '关于收集 XX 材料的通知',
    content:
      '各位同学：\n\n请于 X 月 X 日（周 X）XX:XX 前提交以下材料：\n\n1. \n2. \n\n提交方式：\n- 纸质：交至 XX\n- 电子：发送至 XX，命名格式「学号-姓名-材料名」\n\n逾期未交者请单独联系。',
  },
  {
    id: 'holiday',
    name: '假期安全',
    title: 'XX 假期安全提醒',
    content:
      '各位同学：\n\nXX 假期将至，请注意以下事项：\n\n1. 离校前关闭水电、锁好门窗\n2. 注意交通与人身财产安全\n3. 按时返校，特殊情况及时报备\n4. 假期保持通讯畅通\n\n祝大家假期愉快、平安顺利。',
  },
  {
    id: 'award',
    name: '评奖公示',
    title: '关于 XX 评定结果的公示',
    content:
      '各位同学：\n\n经个人申请、班委评议与资格审核，现将 XX 评定结果公示如下：\n\n（名单）\n\n公示期为 X 月 X 日至 X 月 X 日。如有异议，请在公示期内以书面形式向班长反映，反映情况须实事求是。\n\n公示无异议后按规定上报。',
  },
  {
    id: 'league',
    name: '团日学习',
    title: '关于开展 XX 主题团日活动的通知',
    content:
      '各位团员：\n\n为深入学习 XX，团支部决定开展 XX 主题团日活动。\n\n时间：X 月 X 日（周 X）XX:XX\n地点：XX\n参加人员：全体团员\n\n请准时参加，带好学习笔记本。活动后提交学习心得一份。',
  },
  {
    id: 'exam',
    name: '考试安排',
    title: '关于 XX 考试安排的通知',
    content:
      '各位同学：\n\n现将 XX 考试安排通知如下：\n\n- 时间：X 月 X 日（周 X）XX:XX\n- 地点：XX\n- 科目：XX\n\n请携带学生证、身份证提前 15 分钟入场，遵守考场纪律。诚信应考，预祝大家取得好成绩。',
  },
  {
    id: 'ledger',
    name: '班费公示',
    title: 'XX 月班费收支公示',
    content:
      '各位同学：\n\n现将 XX 月班费收支情况公示如下：\n\n收入：\n- \n\n支出：\n- \n\n本期结余：XX 元\n\n如有疑问，请于 X 月 X 日前向生活委员核实。公示无异议后归档。',
  },
];
