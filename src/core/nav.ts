import {
  BarChart3,
  BedDouble,
  CalendarCheck,
  Contact,
  GraduationCap,
  HeartHandshake,
  Inbox,
  LayoutDashboard,
  ListChecks,
  ListTodo,
  Megaphone,
  Palette,
  Receipt,
  ScrollText,
  Settings,
  Sparkles,
  Users,
  Workflow,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ModuleId } from '@/types';

export interface NavItem {
  module: ModuleId;
  label: string;
  path: string;
  icon: LucideIcon;
  /** 该模块在第几部分完成（用于骨架页提示） */
  part: number;
  desc: string;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'work',
    label: '工作台',
    items: [
      {
        module: 'dashboard',
        label: '工作台',
        path: '/dashboard',
        icon: LayoutDashboard,
        part: 1,
        desc: '今日概览、待我处理、班级时间线',
      },
      {
        module: 'todos',
        label: '待办清单',
        path: '/todos',
        icon: ListTodo,
        part: 2,
        desc: '月历选日、提醒时刻、共享给其他班委',
      },
    ],
  },
  {
    id: 'class',
    label: '班级',
    items: [
      {
        module: 'students',
        label: '班级名册',
        path: '/students',
        icon: Users,
        part: 2,
        desc: '导入名册、多视图浏览、按岗位分组',
      },
      {
        module: 'profiles',
        label: '同学档案',
        path: '/profiles',
        icon: Contact,
        part: 2,
        desc: '按岗位分字段编辑：学情、情绪、公益、文体…',
      },
    ],
  },
  {
    id: 'affair',
    label: '事务',
    items: [
      {
        module: 'announcements',
        label: '通知公告',
        path: '/announcements',
        icon: Megaphone,
        part: 3,
        desc: '仅班长 / 团支书可发布，其余只读',
      },
      {
        module: 'tasks',
        label: '任务中心',
        path: '/tasks',
        icon: ListChecks,
        part: 3,
        desc: '指派、截止提醒、验收与催办',
      },
      {
        module: 'workflow',
        label: '串联工作流',
        path: '/workflow',
        icon: Workflow,
        part: 3,
        desc: '班长搭建 · 团支书提交需班长审核',
      },
    ],
  },
  {
    id: 'data',
    label: '数据',
    items: [
      {
        module: 'rollcall',
        label: '点名',
        path: '/rollcall',
        icon: CalendarCheck,
        part: 3,
        desc: '6 种点名模式、置灰标记、导出名单',
      },
      {
        module: 'grades',
        label: '成绩中心',
        path: '/grades',
        icon: GraduationCap,
        part: 4,
        desc: '成绩导入、分布分析、AI 诊断',
      },
      {
        module: 'care',
        label: '成长与关怀',
        path: '/care',
        icon: HeartHandshake,
        part: 4,
        desc: '心理 / 公益可编辑；班长、团支书只读',
      },
      {
        module: 'dorm',
        label: '宿舍与卫生',
        path: '/dorm',
        icon: BedDouble,
        part: 4,
        desc: '生活委员上传 Excel 登记表与公示文档',
      },
      {
        module: 'insights',
        label: '数据看板',
        path: '/insights',
        icon: BarChart3,
        part: 4,
        desc: '点名出勤、任务完成、评价响应、卫生达标',
      },
    ],
  },
  {
    id: 'talk',
    label: '沟通',
    items: [
      {
        module: 'tickets',
        label: '匿名评价',
        path: '/tickets',
        icon: Inbox,
        part: 4,
        desc: '全员可提交；仅班长处理与回复',
      },
    ],
  },
  {
    id: 'money',
    label: '财务',
    items: [
      {
        module: 'ledger',
        label: '班费与物资',
        path: '/ledger',
        icon: Receipt,
        part: 4,
        desc: '生活委员记账；其余岗位只读',
      },
    ],
  },
  {
    id: 'system',
    label: '设置',
    items: [
      {
        module: 'settings',
        label: '岗位与权限',
        path: '/settings',
        icon: Settings,
        part: 1,
        desc: '岗位开关、口令绑定、班级信息、权限移交',
      },
      {
        module: 'theme',
        label: '主题',
        path: '/theme',
        icon: Palette,
        part: 5,
        desc: '11 套配色、日夜模式、自定义背景与模糊',
      },
      {
        module: 'ai',
        label: 'AI 助手',
        path: '/ai',
        icon: Sparkles,
        part: 5,
        desc: '模型设置与按模块生成，密钥只存本机',
      },
      {
        module: 'audit',
        label: '审计日志',
        path: '/audit',
        icon: ScrollText,
        part: 1,
        desc: '仅班长可见；关键操作与权限变更留痕',
      },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export const NAV_BY_PATH: Record<string, NavItem> = ALL_NAV_ITEMS.reduce(
  (acc, item) => {
    acc[item.path] = item;
    return acc;
  },
  {} as Record<string, NavItem>,
);
