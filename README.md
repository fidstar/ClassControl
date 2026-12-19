# ClassControl 班宝

面向大学班委的班级工作台：**按岗位自动装配权限、菜单与看板**。

班长创建班级并配置 Gitee 存储，导入名册后系统按职务生成岗位口令；班委凭口令登录，
数据统一存放在班长自己的 Gitee 仓库，不经过第三方业务服务器。

## 快速开始

```bash
npm install
npm run dev        # http://127.0.0.1:5180（含本地 /api）
npm run typecheck  # 类型检查（含 server、api 与 Node 入口）
npm run lint       # ESLint（含 react-hooks 规则）
npm test           # Vitest 单元测试
npm run check:nav  # 导航 ↔ 路由一致性
npm run build      # 生产构建，产物在 dist/（含 Node 入口 dist/server.mjs）
npm run build:demo # 免登录演示版构建（示例数据，纯静态）
npm start          # 以 Node 20 单进程托管 dist 与 /api（需要环境变量）
```

部署到 Trae 托管站点 / Vercel 的完整步骤见 [docs/部署.md](docs/部署.md)。

## 功能

| 模块 | 能力 |
|---|---|
| 班级与身份 | 创建班级、10 位口令登录、岗位即时失效、班长口令重置 / 解绑 |
| 岗位与权限 | 19 个岗位开关、三层权限（模块 × 操作 × 数据范围）、停用后移交班长 |
| 班级名册 | A–G 七列导入、模板预览与下载、首字母分组卡片、寝室 / 班委 / 男女视图、点选与复制名单 |
| 通知公告 | 可见范围过滤、回执统计、未读名单仅管理者可见、一键催读 |
| 任务中心 | 指派 / 协作 / 验收、列表与看板、逾期 2 天自动升级班长 |
| 待办清单 | 月历选日、提醒时刻、共享给其他班委、系统催办 / 升级待办 |
| 串联工作流 | 预设或自定义节点、节点负责班委与截止时间、设置页拖拽排序、到期自动生成催办待办 |
| 点名 | 6 种模式、置灰标记、全选、应到 / 实到导出 |
| 成绩中心 | xlsx / csv 导入、学号校验、分布、科目均分、学期趋势、本地规则诊断 |
| 成长与关怀 | 心理 / 公益 / 女生委员分字段编辑，班长与团支书只读，写入审计 |
| 宿舍与卫生 | Excel 解析匹配寝室、Word 公示归档、学期折线图 |
| 班费与物资 | 生活委员记账，其余只读，收支汇总 |
| 匿名评价 | 全员提交、仅班长处理、24 小时 5 条本机限流 |
| 数据看板 | 出勤、任务、回执、卫生、成绩、评价聚合，三条本地规则洞察 |
| AI 助手 | 11 家厂商、思考强度、按模块生成、可写回待办 / 任务 / 公告草稿 / 流程节点、按岗位自定义风格并随班级共享 |
| 主题 | 11 套配色、日 / 夜切换、自定义背景与模糊程度 |
| Gitee 存储 | 手把手配置、连接测试、未配置禁用其他功能、班委自动共用 |

## 技术栈

React 18 · TypeScript · Vite 5 · Tailwind 3 · zustand · lucide-react
服务端：Vercel Edge Function + Upstash Redis（仅班级注册表）+ Gitee OpenAPI
设计规范对齐 Apple HIG（Liquid Glass 功能层、SF 文字层级、44pt 触控目标）。

## 目录结构

```
api/              Vercel Edge Function 入口（/api/*）
server/           路由、会话签名、Gitee 客户端、注册表适配、AI 代理
src/
├─ api/           前端接口封装
├─ components/    UI 基础组件与布局
├─ core/          权限矩阵、岗位、导航、主题、AI 厂商
├─ hooks/         复用逻辑
├─ pages/         业务页面（含各模块自有 store）
├─ router/        路由与登录 / 存储门禁
├─ store/         全局状态、会话、同步、主题、AI
├─ styles/        设计 token
└─ types/         类型契约
docs/             需求文档、部署说明、协作流程
```

## 数据流

1. 页面读写本地 zustand，交互即时响应。
2. `src/store/sync.ts` 在登录后拉取云端快照，变更 1.2 秒防抖回写，20 秒轮询其他人的更新。
3. 服务端用班长令牌读写 Gitee 上的 `classcontrol/data.json`，令牌不下发给浏览器。

## 隐私

- 名册、成绩、关怀与评价只保存在班级私有仓库；代码仓库不含真实数据。
- AI Key 只存本机，通过服务端代理调用。
- 匿名评价的数据结构不包含提交人字段。

需求文档：[docs/ClassControl-需求文档.md](docs/ClassControl-需求文档.md)
协作规则：[docs/协作流程.md](docs/协作流程.md)
