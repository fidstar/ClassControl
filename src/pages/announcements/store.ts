import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Announcement } from './types';

/**
 * 通知公告 · 自有本地 store（持久化到 localStorage）。
 *
 * 不修改 src/store/dataStore.ts（负责人管辖）。后续负责人合并 Issue 后，
 * 可将本 store 的状态与动作上移至 dataStore，页面侧仅替换 import。
 */

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const now = () => new Date().toISOString();
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
const inDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString();

/** 种子公告：全部使用化名与虚构内容，演示用，不含真实信息 */
const SEED_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-seed-1',
    title: '关于召开 2026 秋季学期第二次班会的通知',
    content:
      '各位同学：\n\n兹定于本周四（12 月 18 日）19:00 在教学楼 A-301 召开本学期第二次班会，请全体同学准时参加。\n\n议题：\n1. 期末复习动员与时间安排\n2. 寒假离校安全事项\n3. 班级年终总结与评优说明\n\n请提前 5 分钟到场，带好笔记本。',
    authorRole: 'monitor',
    authorName: '同学01',
    scope: 'class',
    scopeTarget: '',
    pinned: true,
    needReceipt: true,
    attachments: [{ id: 'att-1', name: '班会议程.pdf' }],
    publishAt: daysAgo(1),
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
    readBy: ['stu-01', 'stu-02', 'stu-03', 'stu-04', 'stu-05', 'stu-07', 'stu-08', 'stu-09', 'stu-10', 'stu-11', 'stu-12'],
  },
  {
    id: 'ann-seed-2',
    title: '关于收集 2026 秋季评奖助学金材料的通知',
    content:
      '各位申请评奖助学金的同学：\n\n请于 12 月 20 日（周六）18:00 前提交以下材料：\n\n1. 申请表（纸质，签字）\n2. 成绩单复印件\n3. 相关证明材料\n\n提交方式：纸质交至班长同学01，电子扫描件发送至班级公共邮箱，命名格式「学号-姓名-评奖材料」。\n\n逾期未交视为自动放弃。',
    authorRole: 'secretary',
    authorName: '同学02',
    scope: 'class',
    scopeTarget: '',
    pinned: false,
    needReceipt: true,
    attachments: [{ id: 'att-2', name: '评奖助学金申请表.docx' }],
    publishAt: daysAgo(2),
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
    readBy: ['stu-02', 'stu-03', 'stu-06', 'stu-08', 'stu-10', 'stu-14'],
  },
  {
    id: 'ann-seed-3',
    title: 'A-102 寝室：周五卫生检查安排',
    content:
      'A-102 的同学们：\n\n本周五（12 月 19 日）下午 14:00 进行宿舍卫生检查，请提前打扫，整理内务。检查结果计入学期卫生评分。\n\n重点：地面、桌面、阳台、卫生间整洁，物品摆放有序。',
    authorRole: 'secretary',
    authorName: '同学02',
    scope: 'dorm',
    scopeTarget: 'A-102',
    pinned: false,
    needReceipt: false,
    attachments: [],
    publishAt: daysAgo(3),
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
    readBy: ['stu-04', 'stu-05', 'stu-06'],
  },
  {
    id: 'ann-seed-4',
    title: '寒假离校安全提醒（定时发布）',
    content:
      '各位同学：\n\n寒假临近，请注意：\n\n1. 离校前关闭水电、锁好门窗\n2. 贵重物品随身带走\n3. 旅途中注意人身财产安全\n4. 保持通讯畅通，按时返校\n\n祝大家假期平安、愉快。',
    authorRole: 'monitor',
    authorName: '同学01',
    scope: 'class',
    scopeTarget: '',
    pinned: false,
    needReceipt: true,
    attachments: [],
    publishAt: inDays(2),
    createdAt: now(),
    updatedAt: now(),
    readBy: [],
  },
];

interface AnnouncementState {
  items: Announcement[];
  addAnnouncement: (data: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt' | 'readBy'>) => Announcement;
  updateAnnouncement: (id: string, patch: Partial<Omit<Announcement, 'id' | 'createdAt'>>) => void;
  removeAnnouncement: (id: string) => void;
  markRead: (id: string, studentId: string) => void;
}

export const useAnnouncementStore = create<AnnouncementState>()(
  persist(
    (set) => ({
      items: SEED_ANNOUNCEMENTS,
      addAnnouncement: (data) => {
        const item: Announcement = {
          ...data,
          id: uid('ann'),
          createdAt: now(),
          updatedAt: now(),
          readBy: [],
        };
        set((state) => ({ items: [item, ...state.items] }));
        return item;
      },
      updateAnnouncement: (id, patch) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, ...patch, updatedAt: now() } : item,
          ),
        })),
      removeAnnouncement: (id) =>
        set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
      markRead: (id, studentId) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id && !item.readBy.includes(studentId)
              ? { ...item, readBy: [...item.readBy, studentId] }
              : item,
          ),
        })),
    }),
    {
      name: 'classcontrol.announcements.v1',
      version: 1,
      // 结构未变：直通迁移，避免 zustand 因缺少 migrate 丢弃旧数据
      migrate: (state) => state as never,
    },
  ),
);
