import type { RoleId } from '@/types';

export interface PresetNode {
  title: string;
  ownerRole: RoleId;
}

export interface WorkflowPreset {
  id: string;
  name: string;
  desc: string;
  nodes: PresetNode[];
}

/** 预设工作流：创建时可直接套用节点与负责岗位，之后仍可自由调整 */
export const WORKFLOW_PRESETS: WorkflowPreset[] = [
  {
    id: 'award',
    name: '评奖助学金',
    desc: '通知 → 收材料 → 核成绩 → 评议 → 公示',
    nodes: [
      { title: '发布评定通知', ownerRole: 'secretary' },
      { title: '收集申请材料', ownerRole: 'organize' },
      { title: '核算学业成绩', ownerRole: 'academic' },
      { title: '班委评议与汇总', ownerRole: 'monitor' },
      { title: '公示与归档', ownerRole: 'monitor' },
    ],
  },
  {
    id: 'league',
    name: '团日活动',
    desc: '定主题 → 备物料 → 开展 → 宣传归档',
    nodes: [
      { title: '确定主题与分工', ownerRole: 'secretary' },
      { title: '物料准备', ownerRole: 'organize' },
      { title: '活动开展', ownerRole: 'artsport' },
      { title: '宣传稿与材料提交', ownerRole: 'publicity' },
    ],
  },
  {
    id: 'psych',
    name: '心理普查',
    desc: '通知 → 组织填写 → 核对 → 关怀跟进',
    nodes: [
      { title: '发布普查通知', ownerRole: 'secretary' },
      { title: '组织填写', ownerRole: 'psych' },
      { title: '数据核对', ownerRole: 'psych' },
      { title: '关怀跟进', ownerRole: 'welfare' },
    ],
  },
  {
    id: 'dorm',
    name: '宿舍卫生检查',
    desc: '排班 → 现场评分 → 录入 → 整改复查',
    nodes: [
      { title: '排班与通知', ownerRole: 'life' },
      { title: '现场检查评分', ownerRole: 'dormhead' },
      { title: '成绩录入', ownerRole: 'life' },
      { title: '不合格寝室整改', ownerRole: 'life' },
    ],
  },
  {
    id: 'exam',
    name: '期末成绩分析',
    desc: '收成绩 → 导入分析 → 沟通关注名单',
    nodes: [
      { title: '收集成绩', ownerRole: 'academic' },
      { title: '导入与分析', ownerRole: 'academic' },
      { title: '需关注名单沟通', ownerRole: 'monitor' },
    ],
  },
];

/** 从今天起按 3 天间隔生成节点截止日期 */
export function defaultDueDates(count: number, step = 3): string[] {
  const today = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + step * (index + 1));
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
}
