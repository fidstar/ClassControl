import type { AiModuleKey } from '@/store/aiStore';

/**
 * 演示站点的 AI 样例输出：结构与真实模型约定一致，
 * 这样「写入待办 / 派发任务 / 存为草稿 / 生成流程」的处理链路可以完整演示。
 */
export function demoAiReply(module: AiModuleKey): string {
  switch (module) {
    case 'todos':
      return `\`\`\`json
[
  {"title":"提醒未交评奖材料的同学","note":"按名单逐个私聊，今晚 20:00 前收齐","date":"${today(1)}"},
  {"title":"整理团日活动签到表","note":"按寝室顺序排列，便于现场核对","date":"${today(2)}"},
  {"title":"跟进 A-104 寝室卫生整改","note":"周日前拍照反馈，生活委员复查","date":"${today(3)}"},
  {"title":"发布期末复习资料共享表","note":"学委汇总各科重点，附在公告里","date":"${today(4)}"}
]
\`\`\`\``;
    case 'tasks':
      return `\`\`\`json
[
  {"title":"汇总评奖申请材料","description":"核对申请表、成绩单与获奖证明，形成评议清单","dueAt":"${today(2)}","priority":"high"},
  {"title":"制作团日活动签到表","description":"按寝室分组打印，活动当天带到现场","dueAt":"${today(3)}","priority":"medium"},
  {"title":"更新班级宣传稿","description":"整理活动照片，写一篇 400 字通讯稿","dueAt":"${today(5)}","priority":"low"}
]
\`\`\`
催办重点：评奖材料节点已逾期 1 天，建议班长今天先与学委确认剩余名单。`;
    case 'announcements':
      return `\`\`\`json
{"title":"关于期末复习资料共享与答疑安排的通知","content":"各位同学：\\n\\n为方便复习，学委将汇总各科重点资料，统一放在班级共享表中。\\n\\n安排如下：\\n1. 本周内各科资料上传完成\\n2. 下周三 19:00 在 A-101 组织集中答疑\\n3. 有疑问可提前在学习群接龙\\n\\n请按时参加，互相转告。","scope":"class","needReceipt":true}
\`\`\``;
    case 'workflow':
      return `\`\`\`json
[
  {"title":"发布期末复习安排","ownerRole":"secretary","dueAt":"${today(2)}"},
  {"title":"汇总各科复习资料","ownerRole":"academic","dueAt":"${today(4)}"},
  {"title":"组织集中答疑","ownerRole":"academic","dueAt":"${today(6)}"},
  {"title":"收集复习反馈并归档","ownerRole":"monitor","dueAt":"${today(8)}"}
]
\`\`\`
调整理由：期末复习涉及通知、资料、答疑三段，按学委主导、班长收口更高效。`;
    case 'rollcall':
      return `本次点名有 2 人未到，均为早读时段。建议先确认是否请假，再在班级群发布提醒，语气以提醒为主，避免点名批评。

提醒文案：
「今天早读有 2 位同学未到，如有请假请私聊班委补录。天气转凉，大家注意作息，明天早读见。」`;
    case 'grades':
      return `班级整体：五科均分 78.6，其中数学、物理低于班级平均线，是主要失分点。
建议：一是本周安排一次数学专题串讲；二是把物理重点题型做成共享文档；三是给排名后 25% 的同学安排一对一帮扶，但只在班委内部使用名单，不公开排名。`;
    case 'dorm':
      return `本周 6 间寝室均分 88.6，较上周上升 2.1 分，整体向好。
A-104 连续两周低于达标线，建议：一是生活委员本周内现场复查一次；二是请寝室长列出整改清单；三是整改结果拍照留档，下周公示时同步说明。`;
    case 'tickets':
      return `共 3 条匿名评价，集中反映「通知时效」与「材料截止时间不一致」两类问题。
回复草稿一：关于通知时效，我们已调整为重要事项提前 24 小时发布并置顶，感谢提醒。
回复草稿二：评奖材料截止时间将统一为同一时点，并在公告中明确到小时，避免寝室之间不一致。`;
    case 'care':
      return `当前关怀覆盖 3 人，主要集中在学业压力与临时困难两类。
建议本周：一是心理委员对期中压力较大的同学做一次日常交流，不下结论；二是公益委员跟进临时补助的到账情况；三是记录时只写观察与跟进动作，避免评价性描述。`;
    default:
      return `本月班级整体平稳：出勤率 95.7%，任务完成率 62%，卫生均分 88.6。
建议把评奖材料收集列为本周第一优先，其次是团日活动的物料与签到准备。`;
  }
}

/**
 * 常驻对话框的演示计划：按关键词给出不同的动作组合，
 * 结构必须与真实模型约定的 JSON 一致，这样演示站的写入链路才是真操作。
 */
export function demoCommandPlan(text: string): string {
  if (/公告|通知|告知|提醒一下/.test(text)) {
    return JSON.stringify({
      reply: '已根据你的要求起草一条公告，确认后可直接发布。',
      actions: [
        {
          type: 'announcement',
          title: '关于本周班级事务安排的通知',
          content:
            '各位同学：\n\n本周班级事务安排如下：\n1. 评奖材料请于周三 20:00 前交给学委\n2. 周四下午团日活动，班委 14:00 到场布置\n3. 卫生检查改为周五早读后，请提前整理\n\n请相互转告，有疑问在班级群提出。',
          scope: 'class',
          needReceipt: true,
        },
      ],
    });
  }
  if (/流程|节点|串联|审批/.test(text)) {
    return JSON.stringify({
      reply: '已按三段式搭好流程：通知、执行、归档。',
      actions: [
        {
          type: 'workflow',
          items: [
            { title: '发布活动通知', ownerRole: 'secretary', dueAt: today(1) },
            { title: '准备物料与签到表', ownerRole: 'artsport', dueAt: today(2) },
            { title: '现场组织与拍照', ownerRole: 'publicity', dueAt: today(3) },
            { title: '汇总反馈并归档', ownerRole: 'monitor', dueAt: today(5) },
          ],
        },
      ],
    });
  }
  if (/任务|指派|派给|跟进/.test(text)) {
    return JSON.stringify({
      reply: '已派发 3 条任务，负责人与验收人可在任务中心调整。',
      actions: [
        {
          type: 'tasks',
          items: [
            {
              title: '汇总评奖申请材料',
              description: '核对申请表、成绩单与获奖证明，形成评议清单',
              dueAt: today(2),
              priority: 'high',
            },
            {
              title: '整理团日活动照片',
              description: '挑选 10 张现场照片，配 200 字说明',
              dueAt: today(3),
              priority: 'medium',
            },
            {
              title: '更新班级值日表',
              description: '按寝室轮换，贴在班级公告栏',
              dueAt: today(4),
              priority: 'low',
            },
          ],
        },
      ],
    });
  }
  return JSON.stringify({
    reply: '已把这周的班级事务拆成 4 条待办。',
    actions: [
      {
        type: 'todos',
        items: [
          { title: '提醒未交评奖材料的同学', note: '按名单逐个私聊，晚上 20:00 前收齐', date: today(1) },
          { title: '整理团日活动签到表', note: '按寝室顺序排列，便于现场核对', date: today(2) },
          { title: '跟进 A-104 寝室卫生整改', note: '周日前拍照反馈，生活委员复查', date: today(3) },
          { title: '发布期末复习资料共享表', note: '学委汇总各科重点，附在公告里', date: today(4) },
        ],
      },
    ],
  });
}

function today(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
