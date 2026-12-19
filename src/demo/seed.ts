import { useAiStore } from '@/store/aiStore';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useAnnouncementStore } from '@/pages/announcements/store';
import { useGradesStore } from '@/pages/grades/store';
import type { GradeExam } from '@/pages/grades/store';
import { useTaskStore } from '@/pages/tasks/store';
import { useSessionStore } from '@/store/sessionStore';
import { DEMO_CLASS, DEMO_ROLES, demoStudents } from './people';

/**
 * 演示数据：首次打开（或重置后）写入本机 zustand，
 * 之后所有交互都走正常页面逻辑并持久化到 localStorage。
 */

const SEED_KEY = 'classcontrol.demo.seed';
const SEED_VERSION = '1';

function ymd(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function iso(offsetDays = 0, hour = 9): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

function seed(): void {
  const students = demoStudents();
  const byRole = (role: string) => students.find((student) => student.roles.includes(role as never))?.name ?? '班委';
  const monitor = byRole('monitor');

  useAppStore.setState({
    className: DEMO_CLASS.className,
    term: DEMO_CLASS.term,
    classInfo: DEMO_CLASS,
    enabledRoles: [...DEMO_ROLES],
    currentRole: 'monitor',
    sidebarCollapsed: false,
    mobileNavOpen: false,
    workflowAutoApprove: false,
    auditLogs: [
      {
        id: 'log-demo-1',
        at: iso(-2, 10),
        actor: monitor,
        action: '导入班级名册',
        target: '动科2602总花名册.xlsx',
        scope: `${students.length} 人`,
        result: 'ok',
      },
      {
        id: 'log-demo-2',
        at: iso(-2, 10),
        actor: monitor,
        action: '按名册启用岗位',
        target: '12 个岗位',
        scope: '全班',
        result: 'ok',
      },
      {
        id: 'log-demo-3',
        at: iso(-1, 20),
        actor: byRole('secretary'),
        action: '发布公告',
        target: '关于开展 12 月主题团日活动的通知',
        scope: '全班',
        result: 'ok',
      },
      {
        id: 'log-demo-4',
        at: iso(0, 8),
        actor: byRole('life'),
        action: '上传宿舍卫生检查结果',
        target: '第 15 周',
        scope: '6 间寝室',
        result: 'ok',
      },
    ],
  });

  useDataStore.setState({
    students,
    todos: [
      {
        id: 'todo-demo-1',
        title: '收齐评奖助学金申请材料',
        note: '纸质材料交至 A-101，电子版按「学号-姓名」命名',
        date: ymd(0),
        remindAt: '18:00',
        ownerName: byRole('organize'),
        ownerRole: 'organize',
        sharedWith: ['monitor'],
        done: false,
        kind: 'manual',
      },
      {
        id: 'todo-demo-2',
        title: '核对心理普查名单',
        date: ymd(1),
        ownerName: byRole('psych'),
        ownerRole: 'psych',
        sharedWith: [],
        done: false,
        kind: 'manual',
      },
      {
        id: 'todo-demo-3',
        title: '把本周卫生均分发到班级群',
        date: ymd(0),
        ownerName: byRole('life'),
        ownerRole: 'life',
        sharedWith: ['monitor', 'secretary'],
        done: true,
        kind: 'manual',
      },
      {
        id: 'todo-demo-4',
        title: '整理团日活动照片与通讯稿',
        date: ymd(2),
        ownerName: byRole('publicity'),
        ownerRole: 'publicity',
        sharedWith: [],
        done: false,
        kind: 'manual',
      },
    ],
    workflows: [
      {
        id: 'wf-demo-award',
        title: '评奖助学金 · 2026 秋季',
        template: '评奖助学金',
        createdBy: 'monitor',
        createdByName: monitor,
        status: 'running',
        createdAt: iso(-4, 9),
        nodes: [
          { id: 'n1', title: '发布评定通知', ownerRole: 'secretary', status: 'done', days: 0, dueAt: ymd(-3) },
          { id: 'n2', title: '收集申请材料', ownerRole: 'organize', status: 'done', days: 0, dueAt: ymd(-1) },
          { id: 'n3', title: '核算学业成绩', ownerRole: 'academic', status: 'doing', days: 0, dueAt: ymd(1) },
          { id: 'n4', title: '班委评议与汇总', ownerRole: 'monitor', status: 'pending', days: 0, dueAt: ymd(3) },
          { id: 'n5', title: '公示与归档', ownerRole: 'monitor', status: 'pending', days: 0, dueAt: ymd(5) },
        ],
      },
      {
        id: 'wf-demo-league',
        title: '12 月主题团日活动',
        template: '团日活动',
        createdBy: 'secretary',
        createdByName: byRole('secretary'),
        status: 'running',
        createdAt: iso(-2, 14),
        nodes: [
          { id: 'n1', title: '确定主题与分工', ownerRole: 'secretary', status: 'done', days: 0, dueAt: ymd(-1) },
          { id: 'n2', title: '物料准备', ownerRole: 'organize', status: 'doing', days: 0, dueAt: ymd(2) },
          { id: 'n3', title: '活动开展', ownerRole: 'artsport', status: 'pending', days: 0, dueAt: ymd(4) },
          { id: 'n4', title: '宣传稿与材料提交', ownerRole: 'publicity', status: 'pending', days: 0, dueAt: ymd(6) },
        ],
      },
      {
        id: 'wf-demo-exam',
        title: '期末成绩分析',
        template: '期末成绩分析',
        createdBy: 'secretary',
        createdByName: byRole('secretary'),
        status: 'pending_review',
        createdAt: iso(0, 8),
        nodes: [
          { id: 'n1', title: '收集成绩', ownerRole: 'academic', status: 'doing', days: 0, dueAt: ymd(3) },
          { id: 'n2', title: '导入与分析', ownerRole: 'academic', status: 'pending', days: 0, dueAt: ymd(5) },
          { id: 'n3', title: '需关注名单沟通', ownerRole: 'monitor', status: 'pending', days: 0, dueAt: ymd(7) },
        ],
      },
    ],
    inspections: ['A-101', 'A-102', 'A-103', 'A-104', 'B-201', 'B-202'].flatMap((dorm, dormIndex) =>
      [13, 14, 15].map((week, weekIndex) => ({
        id: `insp-${dorm}-${week}`,
        week: `第 ${week} 周`,
        dorm,
        score: 82 + ((dormIndex * 5 + weekIndex * 4) % 16),
        fileName: 'excel',
        uploadedAt: iso(-7 + weekIndex * 7, 19),
      })),
    ),
    inspectionDocs: [
      { id: 'doc-1', name: '第 14 周卫生检查公示.docx', week: '第 14 周', at: iso(-7, 19) },
      { id: 'doc-2', name: '第 15 周卫生检查公示.docx', week: '第 15 周', at: iso(0, 19) },
    ],
    profileEntries: [
      {
        studentId: students[2].id,
        group: 'academic',
        text: '高数期中 92 分，线性代数偏弱，已约周三晚自习一起梳理题型。',
        updatedBy: 'academic',
        updatedAt: iso(-1, 21),
      },
      {
        studentId: students[15].id,
        group: 'academic',
        text: '最近两次作业未按时提交，建议跟进作息与课程理解情况。',
        updatedBy: 'academic',
        updatedAt: iso(-1, 21),
      },
      {
        studentId: students[3].id,
        group: 'emotion',
        text: '近期因竞赛压力情绪波动，已沟通，愿意参加班级羽毛球活动放松。',
        updatedBy: 'psych',
        updatedAt: iso(-2, 16),
      },
      {
        studentId: students[16].id,
        group: 'welfare',
        text: '家庭临时困难，已协助申请临时补助，后续每月跟进一次。',
        updatedBy: 'welfare',
        updatedAt: iso(-3, 11),
      },
      {
        studentId: students[10].id,
        group: 'girls',
        text: '女生宿舍晚归情况已提醒，本周作息正常。',
        updatedBy: 'girls',
        updatedAt: iso(-1, 22),
      },
    ],
    tickets: [
      {
        id: 'tk-1',
        target: '整体',
        category: '沟通时效',
        content: '班委通知有时比较晚，希望重要事项能提前一天发到群里。',
        createdAt: iso(-3, 21),
        status: 'replied',
        reply: '已调整：重要事项统一提前 24 小时发布，并在公告页置顶。',
        repliedAt: iso(-2, 9),
        escalated: false,
      },
      {
        id: 'tk-2',
        target: '生活委员',
        category: '工作方式',
        content: '班费收支希望每月公示一次明细，方便大家核对。',
        createdAt: iso(-1, 20),
        status: 'open',
        escalated: false,
      },
      {
        id: 'tk-3',
        target: '班长',
        category: '公平性',
        content: '评奖材料提交时间能否统一，担心不同寝室截止时间不一致。',
        createdAt: iso(0, 8),
        status: 'doing',
        escalated: true,
      },
    ],
    ledger: [
      { id: 'lg-1', date: ymd(-40), type: 'in', amount: 2400, reason: '班费收取（24 人 × 100 元）', by: '生活委员' },
      { id: 'lg-2', date: ymd(-32), type: 'out', amount: 168, reason: '团日活动物料', by: '生活委员' },
      { id: 'lg-3', date: ymd(-20), type: 'out', amount: 320, reason: '班级团建场地', by: '生活委员' },
      { id: 'lg-4', date: ymd(-12), type: 'in', amount: 200, reason: '学院活动奖励', by: '生活委员' },
      { id: 'lg-5', date: ymd(-3), type: 'out', amount: 96, reason: '打印评奖材料', by: '生活委员' },
    ],
    rollcalls: [
      { id: 'rc-1', name: '早读', dimmed: [students[16].id, students[20].id], at: iso(0, 7) },
      { id: 'rc-2', name: '晚自习', dimmed: [students[19].id], at: iso(-1, 19) },
    ],
  });

  useAnnouncementStore.setState({
    items: [
      {
        id: 'ann-1',
        title: '关于开展 12 月主题团日活动的通知',
        content:
          '各位团员：\n\n定于本周五 15:00 在学院楼 302 开展「专业认知与生涯规划」主题团日活动。\n\n流程：\n1. 观看专业前沿短片\n2. 学长经验分享\n3. 分组讨论与展示\n\n请提前 5 分钟到场，带好笔记本，活动后提交 200 字心得。',
        authorRole: 'secretary',
        authorName: byRole('secretary'),
        scope: 'class',
        scopeTarget: '',
        pinned: true,
        needReceipt: true,
        attachments: [],
        publishAt: iso(-1, 10),
        createdAt: iso(-1, 10),
        updatedAt: iso(-1, 10),
        readBy: students.slice(0, 14).map((student) => student.id),
      },
      {
        id: 'ann-2',
        title: '关于收集评奖助学金申请材料的通知',
        content:
          '各位同学：\n\n请于本周三 18:00 前提交以下材料：\n\n1. 申请表（电子版）\n2. 成绩单截图\n3. 获奖证明扫描件\n\n提交方式：发送至学委邮箱，命名格式「学号-姓名-评奖材料」。\n\n逾期未交请单独联系班委。',
        authorRole: 'monitor',
        authorName: monitor,
        scope: 'class',
        scopeTarget: '',
        pinned: false,
        needReceipt: true,
        attachments: [],
        publishAt: iso(-2, 9),
        createdAt: iso(-2, 9),
        updatedAt: iso(-2, 9),
        readBy: students.slice(0, 21).map((student) => student.id),
      },
      {
        id: 'ann-3',
        title: '第 15 周宿舍卫生检查结果公示',
        content:
          '本周卫生检查已完成，整体均分 88.6，其中 A-101、B-202 表现突出。\n\n不达标寝室请于周日前完成整改并拍照反馈，生活委员将组织复查。',
        authorRole: 'life',
        authorName: byRole('life'),
        scope: 'dorm',
        scopeTarget: 'A-104',
        pinned: false,
        needReceipt: false,
        attachments: [],
        publishAt: iso(0, 19),
        createdAt: iso(0, 19),
        updatedAt: iso(0, 19),
        readBy: [],
      },
    ],
  });

  useTaskStore.setState({
    items: [
      {
        id: 'task-1',
        title: '统计评奖助学金申请名单',
        description: '按班级汇总申请人、绩点与获奖情况，输出 Excel 供班委评议。',
        owners: [byRole('academic')],
        collaborators: [byRole('organize')],
        acceptor: monitor,
        dueAt: ymd(2),
        priority: 'high',
        attachments: [],
        status: 'doing',
        createdBy: 'monitor',
        createdByName: monitor,
        createdAt: iso(-2, 9),
        updatedAt: iso(0, 9),
      },
      {
        id: 'task-2',
        title: '准备团日活动物料',
        description: '横幅、签到表、打印资料各一份，活动前一天确认到位。',
        owners: [byRole('organize')],
        collaborators: [],
        acceptor: byRole('secretary'),
        dueAt: ymd(3),
        priority: 'medium',
        attachments: [],
        status: 'todo',
        createdBy: 'secretary',
        createdByName: byRole('secretary'),
        createdAt: iso(-1, 15),
        updatedAt: iso(-1, 15),
      },
      {
        id: 'task-3',
        title: '整理运动会报名表',
        description: '收集各项目报名情况，缺项项目要及时动员。',
        owners: [byRole('sports')],
        collaborators: [byRole('artsport')],
        acceptor: monitor,
        dueAt: ymd(-3),
        priority: 'high',
        attachments: [],
        status: 'review',
        createdBy: 'monitor',
        createdByName: monitor,
        createdAt: iso(-8, 10),
        updatedAt: iso(-1, 20),
      },
      {
        id: 'task-4',
        title: '更新班级相册与宣传稿',
        description: '把团日活动照片整理成一篇通讯稿，用于学院公众号投稿。',
        owners: [byRole('publicity')],
        collaborators: [],
        acceptor: byRole('secretary'),
        dueAt: ymd(5),
        priority: 'low',
        attachments: [],
        status: 'todo',
        createdBy: 'secretary',
        createdByName: byRole('secretary'),
        createdAt: iso(0, 8),
        updatedAt: iso(0, 8),
      },
      {
        id: 'task-5',
        title: '完成第 15 周卫生检查',
        description: '按寝室打分并上传公示文档。',
        owners: [byRole('life')],
        collaborators: [],
        acceptor: monitor,
        dueAt: ymd(-1),
        priority: 'medium',
        attachments: [],
        status: 'done',
        createdBy: 'monitor',
        createdByName: monitor,
        createdAt: iso(-6, 9),
        updatedAt: iso(0, 19),
        acceptedAt: iso(0, 19),
      },
    ],
  });

  const subjects = ['语文', '数学', '英语', '物理', '化学'];
  const exam: GradeExam = {
    id: 'exam-demo-1',
    term: DEMO_CLASS.term,
    exam: '期中考试',
    subjects,
    source: '本地示例数据',
    importedAt: iso(-9, 10),
    rows: students.map((student, index) => ({
      studentId: student.id,
      studentNo: student.studentNo,
      name: student.name,
      scores: Object.fromEntries(
        subjects.map((subject, subjectIndex) => [subject, 66 + ((index * 7 + subjectIndex * 11) % 31)]),
      ),
    })),
  };
  useGradesStore.setState({ exams: [exam] });

  useAiStore.setState({ enabled: true, rolePrompts: {} });
  // 演示环境同样从「绑定班级」开始：清掉身份，由演示口令决定进入哪个岗位
  useSessionStore.setState({ roleId: null });
}

/** 首次打开演示站点时写入示例数据；已操作过则保留用户改动 */
export function ensureDemoSeed(): void {
  try {
    if (localStorage.getItem(SEED_KEY) === SEED_VERSION) return;
  } catch {
    // localStorage 不可用时照常播种，页面仍可交互（只是刷新后重置）
  }
  seed();
  try {
    localStorage.setItem(SEED_KEY, SEED_VERSION);
  } catch {
    // 忽略：隐私模式下写入失败不影响本次会话
  }
}

/** 重置演示数据：只清业务与身份相关键，保留主题偏好 */
export function resetDemoData(): void {
  const keep = new Set(['classcontrol.theme.v1']);
  Object.keys(localStorage)
    .filter((key) => key.startsWith('classcontrol.') && !keep.has(key))
    .forEach((key) => localStorage.removeItem(key));
  window.location.reload();
}
