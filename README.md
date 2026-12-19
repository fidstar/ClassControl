# ClassControl 班宝

面向大学班委的班级工作台：**按岗位自动装配权限、菜单与看板**。

班长导入一次名册、为每个岗位生成绑定口令，班委凭口令认领岗位；系统据此生成各自的工作台——发公告、派任务、串联工作流、点名、记录关怀、提交匿名评价。

## 快速开始

```bash
npm install
npm run dev        # http://127.0.0.1:5180
npm run typecheck  # 类型检查
npm run build      # 生产构建，产物在 dist/
npm run preview    # 预览构建产物
```

## 已实现

| 模块 | 状态 |
|---|---|
| 岗位与权限（19 岗位 / 三层权限 / 关闭岗位移交） | ✅ |
| 岗位绑定口令（10 格输入、重置、解绑） | ✅ |
| 工作台 / 待办清单（月历 + 提醒 + 共享） | ✅ |
| 班级名册（A–G 七列导入 / 模板下载 / 即时生效） | ✅ |
| 同学档案 / 成长与关怀（按岗位分字段编辑） | ✅ |
| 点名（6 种模式 / 置灰 / 导出 / 任务分栏） | ✅ |
| 串联工作流（班委发起 + 班长审核 + 免审核） | ✅ |
| 宿舍与卫生（Excel 解析 + 学期折线图 + 公示归档） | ✅ |
| 班费与物资 / 匿名评价 | ✅ |
| 通知公告 / 任务中心 / 成绩中心 / 数据看板 | ✅ |
| AI 多模型配置 / Git 数据同步 | 🚧 规划中 |

当前构建命令：`npm run build`（内含 `tsc --noEmit` 类型检查 + `vite build` 生产打包），产物在 `dist/`。
CI 见 `.github/workflows/ci.yml`：PR 推送到 `main` / `dev` 时自动依次执行 `npm run typecheck`、`npm run check:nav`（导航 ↔ 路由一致性）、`npm run build`，任一失败即阻断合并。

## 技术栈

React 18 · TypeScript · Vite 5 · Tailwind 3 · zustand · lucide-react
设计规范对齐 Apple HIG（Liquid Glass 功能层、SF 文字层级、44pt 触控目标）。

## 目录结构

```
src/
├─ api/           接口层（mock / http 一键切换）
├─ components/    UI 基础组件与布局
├─ core/          权限矩阵、岗位、导航（内核，单点维护）
├─ hooks/         复用逻辑
├─ mocks/         化名种子数据
├─ pages/         业务页面
├─ router/        路由与权限守卫
├─ store/         全局状态与业务数据
├─ styles/        设计 token
└─ types/         类型契约
docs/             需求文档、协作流程
```

## 权限与隐私

- 所有演示数据均为化名（`同学01–30`），不含真实姓名、学号、手机号。
- 成绩、关怀档案、评价按 L3/L4 分级隔离，访问留痕。
- 禁止把真实名册、API Key、岗位口令提交进仓库。

## 协作

三人协作规则见 [docs/协作流程.md](docs/协作流程.md)：
内核文件单点维护、页面并行开发、PR 必须通过 CI。

需求文档：[docs/ClassControl-需求文档.md](docs/ClassControl-需求文档.md)
