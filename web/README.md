# WikiMemory 前端

React + TypeScript + Vite 前端。M1 的文档摄入链路——连接设置、上传、文档库、来源摘要页与 Claim/证据——已经接入真实 Go API；Wiki 概念页、问答与审核仍保留本地交互原型。

## 运行

先按根目录 [README](../README.md) 启动 PostgreSQL、API 与 Worker，然后：

```powershell
pnpm install
pnpm dev --host 127.0.0.1 --port 5173
```

打开 <http://127.0.0.1:5173/>。Vite 将 `/api` 与 `/healthz` 代理到 `127.0.0.1:8080`。首次打开会提示输入 API Key，本地开发使用 API 启动时的 `local-dev-key`。

![总览](screenshots/overview.png)

![文档库](screenshots/documents.png)

`screenshots/` 目录保存了总览、文档库与问答页面的截图，设计调整后可以重新生成。

## 页面路由

| 路由 | 内容 |
|---|---|
| `#/overview` | 核心指标、最近编译与管线使用真实文档；主题图谱与审核队列仍为原型 |
| `#/documents` | 真实文档库、状态/类型筛选、上传、文档详情抽屉、来源摘要页与 Claim/证据 |
| `#/wiki` | 原型：概念页索引、阅读器、反向链接与图谱视图 |
| `#/ask` | 原型：问答流程、引用与证据面板 |
| `#/review` | 原型：冲突对比与裁决操作 |

## 数据接入

- 真实 API 客户端位于 [`src/api.ts`](src/api.ts)，使用同源 `/api/v1/*`；API Key 通过连接设置对话框输入，只保存在当前浏览器的 `localStorage`。
- 文档库、上传与任务轮询、文档详情中的 Claim、来源摘要页弹窗使用真实 API 数据。
- 总览的文档统计、最近编译与管线使用真实文档数据；主题图谱和审核队列、Wiki 概念页、问答与审核仍来自 [`src/data/mock.ts`](src/data/mock.ts)，等待后续里程碑接入。

## 已实现交互

- 在连接设置中输入或断开 API Key，自动加载文档列表；
- 上传 Markdown/TXT，轮询 Worker 任务并显示真实摄取结果；
- 搜索文档、按状态和文件类型筛选；
- 打开文档抽屉，查看编译链路、Claim 与来源摘要页；
- 在来源摘要页弹窗中查看全部 Claim 和证据；
- 在窄屏下使用响应式布局；
- 保留知识图谱、Wiki、问答与审核的原型交互。

## 视觉风格

当前界面是苹果风格的本地知识工作台：冷白背景、系统字体、4–16px 的紧凑圆角、统一白色面板、发丝分隔线和宽松留白。

视觉方向参考了 [naplesblue/apple-design-skill](https://github.com/naplesblue/apple-design-skill) 的层级与玻璃质感原则，以及 [emilkowalski/skills](https://github.com/emilkowalski/skills) 中 `apple-design` 的交互与动效原则。主题覆盖层位于 [`src/apple.css`](src/apple.css)，在 [`src/main.tsx`](src/main.tsx) 中晚于基础布局样式加载。

## 检查

```powershell
pnpm build
pnpm lint
```
