import { Construction, Lock } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Card, Chip, PageHeader, Skeleton } from '@/components/ui/primitives';
import { NAV_BY_PATH } from '@/core/nav';
import { PERMISSION_LABEL, PERMISSION_TONE, permissionOf } from '@/core/permissions';
import { useAppStore } from '@/store/appStore';
import { roleName } from '@/core/roles';
import type { ModuleId } from '@/types';

const MODULE_PLAN: Partial<Record<ModuleId, string[]>> = {
  todos: ['月历选日：有事项的日期显示数量圆点', '新建待办可设提醒时刻（时:分）', '共享给其他班委，条目显示「共享」标签'],
  students: ['4 步导入向导：上传 → 字段映射 → 校验预览 → 结果报告', '表格 / 卡片 / 分组 / 岗位 四种视图', '毕业/转出与重复学号的处理规则'],
  profiles: ['按岗位分字段编辑：学情、情绪、公益、生活、文体、体育…', '班长、团支书可看全部字段但只读', 'L4 字段需二次确认并留痕'],
  dorm: ['生活委员上传上周 Excel 登记表 + Word 公示文档', '系统匹配本班寝室并生成学期卫生折线图', '寝室长仅可提交本寝室自评'],
  announcements: ['仅班长、团支书可新建与发布', '已读 / 未读回执与一键催读', '其余岗位只读，编辑 URL 直接 403'],
  tasks: ['列表与看板双视图、多人负责', '今日 / 逾期 / 待验收过滤', '逾期 2 天自动升级给班长'],
  workflow: ['班长搭建流程；团支书提交后进入「待班长审核」', '班长可给团支书开免审核开关', '卡点看板显示谁停在第几天'],
  rollcall: ['6 种点名模式：学生 / 寝室长 / 寝室 / 班委 / 男生 / 女生', '置灰标记未到、按首字母分组、全选', '导出应到/实到与未点名单，一键复制'],
  grades: ['xlsx 导入、学号匹配名册校验', '班级分布、薄弱科目、及格率', '仅学委可触发 AI 诊断，不公开排名'],
  care: ['心理、公益委员可编辑；班长、团支书只读全部', '关注状态只有枚举，没有分数', '访问留痕与转介通道'],
  insights: ['点名出勤、任务完成、评价响应、卫生达标四指标', '趋势与分布图表', 'AI 洞察生成三条自然语言结论'],
  tickets: ['全员可提交，数据结构不含提交人', '仅班长可回复与关闭', '涉及班长本人的评价走升级通道'],
  ledger: ['生活委员记账与导出公示', '班长、团支书、组织委员只读', '余额与月度趋势'],
  audit: ['岗位开关、口令重置、权限变更留痕', '敏感数据查看记录', '正式版将移除该模块，改为后台留存'],
};

export function ModulePlaceholder() {
  const location = useLocation();
  const currentRole = useAppStore((s) => s.currentRole);
  const item = NAV_BY_PATH[location.pathname];
  if (!item) return null;

  const permission = permissionOf(item.module, currentRole);
  const plan = MODULE_PLAN[item.module] ?? ['该模块将在后续部分实现'];

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={`第 ${item.part} 部分实现`}
        title={item.label}
        desc={item.desc}
        actions={
          <Chip tone={permission === 'none' ? 'muted' : 'accent'}>
            <Lock size={11} /> {roleName(currentRole)}：{PERMISSION_LABEL[permission]}
          </Chip>
        }
      />

      {permission === 'scope' && (
        <div className="mb-4 flex items-start gap-2.5 rounded-panel border border-line bg-surface px-4 py-3">
          <Lock size={15} className="mt-0.5 shrink-0 text-warn" />
          <p className="text-footnote leading-relaxed text-muted">
            你当前的数据范围是<strong className="text-ink">「本人相关」</strong>：进入真实模块后只会看到与自己相关的记录，
            看不到全班明细与他人数据。这是权限矩阵的第三层——数据范围。
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-[rgba(255,149,0,0.14)] text-warn">
              <Construction size={17} />
            </span>
            <div>
              <h2 className="text-headline text-ink">模块骨架已就位</h2>
              <p className="text-footnote text-muted">
                路由、权限守卫、空状态与骨架屏已接通，等待第 {item.part} 部分填充业务逻辑。
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3">
            {plan.map((line) => (
              <div key={line} className="flex items-start gap-2.5 rounded-panel bg-surface2 px-3.5 py-3">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                <p className="text-subhead leading-relaxed text-ink">{line}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-2.5">
            <Skeleton className="h-[52px]" />
            <Skeleton className="h-[52px]" />
            <Skeleton className="h-[52px] w-2/3" />
          </div>
        </Card>

        <Card>
          <h2 className="text-headline text-ink">当前身份的权限</h2>
          <p className="mt-0.5 text-footnote text-muted">权限矩阵第 3.5 节的运行时结果</p>
          <div className="mt-4 grid gap-2.5">
            {(
              [
                ['查看', permission !== 'none'],
                ['新建 / 修改', ['full', 'manage', 'edit'].includes(permission)],
                ['删除 / 导出', permission === 'full'],
                ['审批', ['full', 'manage'].includes(permission)],
              ] as const
            ).map(([label, allowed]) => (
              <div key={label} className="flex items-center justify-between rounded-[10px] bg-surface2 px-3 py-2">
                <span className="text-footnote text-ink">{label}</span>
                <Chip tone={allowed ? 'ok' : 'muted'}>{allowed ? '允许' : '禁止'}</Chip>
              </div>
            ))}
          </div>
          <p className="mt-4 text-tiny leading-relaxed text-faint">
            切换到其他身份后，菜单、路由与这里的结果会同步变化；岗位被关闭时，该列权限整体移交给班长。
          </p>
        </Card>
      </div>
    </div>
  );
}
