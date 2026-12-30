# WikiMemory

**把资料编译成一座可追溯的 Wiki。**

WikiMemory 是一个本地优先的知识编译器：把原始文档解析成可核验的 Claim 与证据，再编译成可持续维护、互相链接的 Markdown Wiki，而不是每次问答都重新检索原始片段。

![WikiMemory overview](web/screenshots/overview.png)

## 当前状态

当前处于 **M0：基础工程 + 前端交互原型**。前端部分已经完成，后端正在从骨架进入摄入流水线。

| 部分 | 状态 |
|---|---|
| React / Vite 前端 | 已完成，使用本地 mock 数据展示完整交互 |
| Go API 骨架 | 已实现 `GET /healthz` |
| PostgreSQL + pgvector | 本地 Docker Compose 与初始迁移已就绪 |
| 上传、解析、Claim 抽取、Wiki 编译 | 下一步进入 M1 |
| RAG / 混合检索 / 引用问答 | 规划在 M3 |

当前仓库里可以直接体验的是**前端原型**；后端 API 与前端尚未联调。

## 核心思路

WikiMemory 不是“把文档切块后每次现查”的纯 RAG，也不是让 LLM 在每次回答时重写一遍笔记。它把知识处理拆成三层：

1. **Raw**：原始文档保持不可变，并记录内容哈希、版本和存储位置。
2. **Claim / Evidence**：编译阶段抽取原子断言，每条 Claim 绑定可定位的 Source Span。
3. **Wiki Page**：Claim 被编译进可持续维护的页面；回答时再做检索和证据核验。

这套结构让结论可以回溯、页面可以增量重建，冲突也可以通过审核队列保留时间线，而不是直接覆盖旧结论。

## 前端

前端位于 [`web/`](web/)，包含一个完整的 M0 演示工作台：

| 路由 | 页面 |
|---|---|
| `#/overview` | 总览：核心指标、主题图谱、审核队列、最近编译、编译管线 |
| `#/documents` | 文档库：状态与类型筛选、文档详情抽屉、模拟上传与编译流程 |
| `#/wiki` | Wiki：页面索引、阅读器、来源、反向链接、健康度、图谱视图 |
| `#/ask` | 问答：预置问题、Claim 引用链、可切换证据面板 |
| `#/review` | 审核台：冲突对比、来源追溯、裁决动作 |

前端交互均已实现：

- 搜索文档、按状态和文件类型筛选；
- 打开文档抽屉，查看编译链路、关键 Claim 与生成的 Wiki 页面；
- 模拟上传文件并走完五阶段编译流程；
- 点击知识图谱节点进入对应 Wiki 页面；
- 在 Wiki 中切换页面与图谱视图；
- 问答页展示可选中引用和证据详情；
- 在审核台采用新结论、保留旧结论或标记待确认。

前端数据集中在 [`web/src/data/mock.ts`](web/src/data/mock.ts)，暂未调用后端 API。视觉为苹果风格的本地工作台：紧凑圆角、系统字体、冷白表面、蓝色强调色和宽松留白。

## 快速开始

### 环境要求

- Go 1.24+
- Node.js 22+ 与 pnpm 10+
- Docker Desktop / Docker Compose
- `migrate` CLI（带 postgres driver）

### 1. 启动 PostgreSQL

```bash
docker compose up -d db
```

数据库监听 `127.0.0.1:5432`，开发凭据为：

- database: `wikimemory`
- user: `wikimemory`
- password: `wikimemory_dev`

> `docker-compose.yml` 当前使用 `docker.m.daocloud.io/pgvector/pgvector:pg17` 镜像；如果网络环境允许，也可以替换为 `pgvector/pgvector:pg17`。

### 2. 应用迁移

```bash
go install -tags postgres github.com/golang-migrate/migrate/v4/cmd/migrate@latest
migrate -path migrations \
  -database "postgres://wikimemory:wikimemory_dev@127.0.0.1:5432/wikimemory?sslmode=disable" up
```

初始迁移会启用 `vector` 扩展，并创建 `source`、`span`、`ingest_job` 三张表。

### 3. 启动 API

默认监听 `:8080`：

```bash
go run ./cmd/api
```

检查健康状态：

```bash
curl http://127.0.0.1:8080/healthz
# {"status":"ok"}
```

可通过 `WIKIMEMORY_HTTP_ADDR` 覆盖监听地址。

### 4. 启动前端

```bash
cd web
pnpm install
pnpm dev --host 127.0.0.1 --port 5173
```

打开 <http://127.0.0.1:5173/>。

更多前端说明见 [`web/README.md`](web/README.md)。

`Makefile` 也提供了常用快捷命令：

```bash
make db-up
make migrate-up
make run-api
make web-dev
```

## 容器化部署

服务器上只需要 Docker 与 Docker Compose，不需要安装 Go、Node.js、pnpm 或 `migrate` 到宿主机。

1. 准备环境变量：

```bash
cp .env.example .env
# 修改 .env 中的 WIKIMEMORY_DB_PASSWORD，使用强密码
```

2. 构建并启动完整服务：

```bash
docker compose up -d --build
```

3. 访问：

- 前端：`http://<服务器 IP>/`
- 健康检查：`http://<服务器 IP>/healthz`

服务编排：

- `db`：PostgreSQL 17 + pgvector，数据保存在 `wikimemory_pgdata` 卷中；
- `migrate`：等待数据库健康后执行 `migrations/`，完成后退出；
- `api`：Go API，构建阶段使用 `Dockerfile`，只绑定宿主机 `127.0.0.1:8080`；
- `web`：Node 多阶段构建前端，再由 Nginx 提供静态资源并反向代理 `/healthz` 与 `/api/`，对宿主机暴露 80 端口。

后续新增迁移后，重新执行一次：

```bash
docker compose run --rm migrate
```

确保云服务器安全组已放行 80 端口。

## 技术栈

**后端**

- Go 1.24，当前使用标准库 `net/http`
- PostgreSQL 17 + pgvector
- Docker Compose 本地开发环境
- `golang-migrate` 数据库迁移

**前端**

- React 19 + TypeScript 7
- Vite 8
- lucide-react 图标
- 原生 CSS 设计层
- pnpm + oxlint

## 架构

```mermaid
flowchart LR
    A[原始文档] --> B[解析与 Span 切分]
    B --> C[Claim 抽取与证据绑定]
    C --> D[Wiki 编译器]
    C --> E[冲突 / 审核队列]
    E --> D
    D --> F[Wiki Pages]
    F --> G[带引用的问答]
    F -.-> H[Obsidian Vault 投影]
```

当前已落地与后续规划的关系：

- **M0**：Go API / worker 骨架、PostgreSQL 初始 schema、前端交互原型。
- **M1**：文件上传、解析、Source Span、Claim 抽取与来源摘要页。
- **M2**：实体解析、Wiki 页面编译、冲突标记、Vault 投影、索引与日志。
- **M3**：混合检索、带引用回答、引用校验与无证据拒答。
- **M4**：评测集、基线对比、完整上传 → 编译 → 问答演示。

Obsidian Vault 是 Wiki 编译结果的一种兼容投影，数据存储仍然是唯一事实来源；Vault 编辑与重编译的边界会在后续阶段实现。

## 数据模型（当前）

| 表 | 用途 |
|---|---|
| `source` | 不可变来源文档：内容哈希、文件名、存储路径、解析状态 |
| `span` | 来源文档中的可定位片段：页码、章节路径、字符区间、校验和 |
| `ingest_job` | 摄入任务队列：状态、重试次数、锁与运行时间 |

`pgvector` 扩展已经在迁移中启用，为后续 Claim / 检索索引做准备。

## 项目结构

```text
.
├── cmd/
│   ├── api/                 Go API 入口
│   └── worker/              worker 占位入口
├── internal/httpapi/        HTTP handler 与测试
├── migrations/              PostgreSQL schema 迁移
├── web/                     React + Vite 前端
│   ├── src/pages/           总览、文档、Wiki、问答、审核
│   ├── src/components/      侧栏、顶栏、上传、图谱等组件
│   ├── src/data/            本地 mock 数据
│   ├── screenshots/         界面截图
│   ├── Dockerfile           前端构建 + Nginx 运行时
│   └── nginx.conf           静态站点与 API 代理配置
├── Dockerfile               Go API 多阶段构建
├── Dockerfile.migrate       数据库迁移镜像
├── docker-compose.yml       PostgreSQL + 迁移 + API + Web
├── Makefile                 常用开发命令
└── README.md
```

## 检查

```bash
# 后端
go test ./...
go vet ./...

# 前端
pnpm --dir web build
pnpm --dir web lint
```

## 设计参考

- [Mem0](https://github.com/mem0ai/mem0)：原子记忆、稳定 ID、写入历史与记忆生命周期。
- [LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)：Karpathy 关于“持续维护一份 LLM Wiki”的构想文档。
- [OpenKB](https://pypi.org/project/openkb/)：本地知识库与页面生成的实现参考。
- [PageIndex](https://github.com/VectifyAI/PageIndex)：无向量、基于索引的检索。
- [GraphRAG](https://github.com/microsoft/graphrag) / [Graphiti](https://github.com/getzep/graphiti)：实体、关系与时间线。
- [Obsidian](https://obsidian.md/)：Vault、Markdown 链接与本地知识工作流。

## 下一步

1. 实现文档上传与解析 API，落地 Source Span。
2. 建立 Claim / Evidence 数据表与抽取流水线。
3. 实现 Wiki 编译器、审核事件和增量页面重建。
4. 将前端 mock 数据替换为真实 API。
5. 接入混合检索与带引用的问答。

## 协作约定

后续提交信息、Pull Request / Issue 描述、项目文档和界面文案统一使用中文；提交格式、工程边界与验证要求见 [AGENTS.md](AGENTS.md)。
