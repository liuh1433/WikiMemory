# WikiMemory 前端

React + TypeScript + Vite 前端，用于在接入后端之前验证界面布局和完整交互流程。

## 运行

```powershell
pnpm install
pnpm dev --host 127.0.0.1 --port 5173
```

打开 <http://127.0.0.1:5173/>。

![总览](screenshots/overview.png)

`screenshots/` 目录保存了总览与问答页面的截图，设计调整后可以重新生成。

## 页面路由

| 路由 | 内容 |
|---|---|
| `#/overview` | 总览、编译管线、知识图谱、审核队列 |
| `#/documents` | 文档库、筛选、文档详情抽屉 |
| `#/wiki` | 页面索引、编译页面、反向链接、图谱视图 |
| `#/ask` | 问答流程、可选中引用、证据面板 |
| `#/review` | 冲突对比与裁决操作 |

页面数据当前全部来自 [`src/data/mock.ts`](src/data/mock.ts)，下一步接入 Go API。

## 已实现交互

- 上传文件并模拟五阶段编译流程；
- 打开文档抽屉，查看 Claim 与生成的 Wiki 页面；
- 点击知识图谱节点进入对应 Wiki 页面；
- 在 Wiki 中切换页面与图谱视图；
- 在问答页尝试预置问题并查看关联证据；
- 在审核台处理冲突；
- 在窄屏下使用响应式布局。

## 视觉风格

当前界面是苹果风格的本地知识工作台：冷白背景、系统字体、4–16px 的紧凑圆角、统一白色面板、发丝分隔线和宽松留白。

视觉方向参考了 [naplesblue/apple-design-skill](https://github.com/naplesblue/apple-design-skill) 的层级与玻璃质感原则，以及 [emilkowalski/skills](https://github.com/emilkowalski/skills) 中 `apple-design` 的交互与动效原则。主题覆盖层位于 [`src/apple.css`](src/apple.css)，在 [`src/main.tsx`](src/main.tsx) 中晚于基础布局样式加载。

## 检查

```powershell
pnpm build
pnpm lint
```
