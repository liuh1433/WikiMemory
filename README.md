# WikiMemory

**把资料编译成一座可追溯的 Wiki。**

WikiMemory 是一个本地优先的知识编译器：把原始文档解析成可核验的 Claim 与证据，再编译成可持续维护、互相链接的 Markdown Wiki，而不是每次问答都重新检索原始片段。

![WikiMemory 总览界面](web/screenshots/overview.png)

## 当前状态

当前处于 **M1：证据优先摄入链路与前端接入已完成，并在 Docker 服务器部署验证**。文档上传、Markdown/TXT 解析、Source Span、Claim 抽取、证据绑定、来源摘要页及查询接口已经落地；文档库、上传流程、来源摘要页与 Claim/证据面板已切换到真实 API。工作台近期完成统一视觉调整，侧边栏、页面切换、指标卡与动效采用一致规范。Wiki 概念页、问答与审核仍保留交互原型，等待后续里程碑。

| 部分 | 状态 |
|---|---|
| React / Vite 前端 | 文档库、上传、来源摘要页与 Claim/证据已接入真实 API；Wiki 概念页、问答与审核仍为原型 |
| Go API | 上传、来源、任务、文档列表、页面与 Claim 查询接口；`/api/v1` 需要 `X-API-Key` |
| PostgreSQL + pgvector | 本地 Docker Compose 与两版迁移已就绪 |
| 摄入流水线 | Markdown/TXT 上传、内容哈希幂等、任务队列、异步 Worker、Source Span 已实现 |
| Claim 与来源摘要页 | Fake 规则抽取、Claim/Evidence 表、内容哈希去重与来源摘要页生成已实现 |
| Claim/页面查询 API | 已实现文档列表、页面列表/详情与 Claim 详情接口 |
| 前端真实 API 接入 | M1 文档摄入链路已接入；浏览器 API Key 连接设置已实现 |
| Wiki 编译、实体与冲突、Vault 投影 | 规划在 M2 |
| RAG / 混合检索 / 引用问答 | 规划在 M3 |

文档库、上传与来源摘要页已经切换为真实 API 数据；Wiki 概念页、问答与审核仍使用本地原型数据，后续里程碑再接真实接口。

## 核心思路

WikiMemory 不是“把文档切块后每次现查”的纯 RAG，也不是让 LLM 在每次回答时重写一遍笔记。它把知识处理拆成三层：

1. **Raw**：原始文档保持不可变，并记录内容哈希、版本和存储位置。
2. **Claim / Evidence**：编译阶段抽取原子断言，每条 Claim 绑定可定位的 Source Span。
3. **Wiki Page**：Claim 被编译进可持续维护的页面；回答时再做检索和证据核验。

这套结构让结论可以回溯、页面可以增量重建，冲突也可以通过审核队列保留时间线，而不是直接覆盖旧结论。

## 前端

前端位于 [`web/`](web/)，包含 M1 可用的文档摄入工作台，并保留后续页面的交互原型。

![文档库](web/screenshots/documents.png)

| 路由 | 页面 |
|---|---|
| `#/overview` | 总览：真实文档指标、最近编译与摄入管线；主题图谱与审核队列仍为原型 |
| `#/documents` | 文档库：真实文档列表、状态与类型筛选、唯一的上传入口、文档详情抽屉、来源摘要页与 Claim/证据展示 |
| `#/wiki` | 原型：概念页索引、阅读器、来源、反向链接、健康度、图谱视图（M2 接入） |
| `#/ask` | 原型：问答引用链、可切换证据面板（M3 接入） |
| `#/review` | 原型：冲突对比、来源追溯与裁决动作（M2 接入） |

当前已实现的前端交互：

- 首次打开或在顶栏打开连接设置，输入 API Key 后加载真实数据；
- 搜索文档、按状态和文件类型筛选；
- 打开文档抽屉，查看真实编译链路、Claim 与来源摘要页；
- 上传 Markdown/TXT，轮询 Worker 任务并显示摄取结果；
- 在来源摘要页弹窗中查看全部 Claim 与证据；
- 保留 Wiki 概念页、图谱、问答与审核的原型交互，供后续里程碑接入。

上传操作只放在文档库页面，顶栏和总览不再重复提供上传按钮。顶栏保留全局搜索、连接设置和通知入口。侧边栏按工作台、知识、管理分组，选中项使用滑动底板反馈；文档状态与 Wiki 页面/图谱切换也使用统一的分段控件，并支持键盘切换。指标卡采用浅灰底托与白色内容面，数值使用等宽数字，图表区按主次分栏。动效遵循系统减少动态效果设置。

真实数据通过 [`web/src/api.ts`](web/src/api.ts) 访问同源 `/api`；API Key 由连接设置输入，仅保存在当前浏览器。Wiki 概念页、问答与审核仍使用 [`web/src/data/mock.ts`](web/src/data/mock.ts)，不会被描述为真实后端结果。界面采用冷白工作台、低饱和灰阶、蓝色强调色、系统中文字体与宽松留白。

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
go install -tags postgres github.com/golang-migrate/migrate/v4/cmd/migrate@v4.19.1
migrate -path migrations \
  -database "postgres://wikimemory:wikimemory_dev@127.0.0.1:5432/wikimemory?sslmode=disable" up
```

迁移会启用 `vector` 扩展，并创建 `source`、`span`、`ingest_job`，以及 `claim`、`claim_evidence`、`page`、`page_claim`。

### 3. 启动 API

本地开发需要数据库和管理员 API Key：

```bash
export WIKIMEMORY_DATABASE_URL="postgres://wikimemory:wikimemory_dev@127.0.0.1:5432/wikimemory?sslmode=disable"
export WIKIMEMORY_API_KEY="local-dev-key"
export WIKIMEMORY_DATA_DIR="./data"

go run ./cmd/api
```

默认监听 `:8080`。检查健康状态：

```bash
curl http://127.0.0.1:8080/healthz
# {"status":"ok"}
```

可通过 `WIKIMEMORY_HTTP_ADDR` 覆盖监听地址。未配置 `WIKIMEMORY_API_KEY` 时，`/api/v1/*` 会返回 503，健康检查不受影响。

> 直接运行 Go 进程不会自动读取 `.env`，请显式导出环境变量；Docker Compose 会自动读取 `.env`。Windows PowerShell 使用 `$env:WIKIMEMORY_DATABASE_URL="..."` 形式设置。

### 4. 启动 Worker

新开一个终端，使用相同的数据库和 `WIKIMEMORY_DATA_DIR`：

```bash
export WIKIMEMORY_DATABASE_URL="postgres://wikimemory:wikimemory_dev@127.0.0.1:5432/wikimemory?sslmode=disable"
export WIKIMEMORY_DATA_DIR="./data"

go run ./cmd/worker
```

Worker 会领取 `ingest_job`，读取原始文件，写入 `span`、Claim、证据关系与来源摘要页。当前 Claim 抽取使用确定性的 Fake 规则抽取器，后续可替换为 LLM 实现。

### 5. 启动前端

```bash
cd web
pnpm install
pnpm dev --host 127.0.0.1 --port 5173
```

打开 <http://127.0.0.1:5173/>。Vite 已将 `/api` 与 `/healthz` 代理到 `127.0.0.1:8080`；首次打开会要求输入 API Key，本地开发使用与上一步相同的 `local-dev-key`。

更多前端说明见 [`web/README.md`](web/README.md)。

`Makefile` 也提供了常用快捷命令：

```bash
make db-up
make migrate-up
make run-api
make run-worker
make web-dev
```

## 后端 API（当前）

除 `/healthz` 外，`/api/v1` 路由需要请求头 `X-API-Key`。当前支持 Markdown（`.md`、`.markdown`）和纯文本（`.txt`）上传，单文件上限默认 20 MiB。

| 方法 | 路径 | 说明 |
|---|---|---|
| `POST` | `/api/v1/documents` | 上传文件，保存来源并创建解析任务；新文件返回 `202`，重复内容返回 `200` |
| `GET` | `/api/v1/documents` | 查询文档列表，包含 Span/Claim 计数、来源摘要页与最近任务 |
| `GET` | `/api/v1/documents/{id}` | 查询来源及解析状态 |
| `GET` | `/api/v1/jobs/{id}` | 查询任务状态、重试次数与错误 |
| `GET` | `/api/v1/pages` | 查询页面列表，可用 `source_id` 过滤 |
| `GET` | `/api/v1/pages/{id}` | 查询页面正文及其引用的 Claim、证据与 Span |
| `GET` | `/api/v1/claims/{id}` | 查询 Claim 及其全部证据 |

上传示例：

```bash
curl -X POST \
  -H "X-API-Key: local-dev-key" \
  -F "file=@notes.md" \
  http://127.0.0.1:8080/api/v1/documents
```

上传会按文件内容计算 SHA-256；相同内容重复上传时返回已有来源，不重复创建任务。解析、Claim 抽取和来源摘要页生成在 Worker 中异步执行，失败任务最多尝试 3 次，仍失败时将来源设为 `failed`。

页面详情中的证据会按页面所属来源过滤；独立 Claim 查询返回该 Claim 在全部来源中的证据。

## 容器化部署

服务器上只需要 Docker 与 Docker Compose，不需要安装 Go、Node.js、pnpm 或 `migrate` 到宿主机。

1. 准备环境变量：

```bash
cp .env.example .env
# 修改 WIKIMEMORY_DB_PASSWORD 与 WIKIMEMORY_API_KEY，使用强密码
```

2. 构建并启动完整服务：

```bash
docker compose up -d --build
```

3. 访问：

- 前端：`http://<服务器 IP>/`（首次打开时输入 `.env` 中的 `WIKIMEMORY_API_KEY`）
- 健康检查：`http://<服务器 IP>/healthz`

浏览器中的 API Key 由连接设置对话框输入，只保存在当前浏览器，不会写入前端静态构建产物。服务器上可通过 `docker compose exec -T api printenv WIKIMEMORY_API_KEY` 查看当前值。

服务编排：

- `db`：PostgreSQL 17 + pgvector，数据保存在 `wikimemory_pgdata` 卷中；
- `migrate`：等待数据库健康后执行 `migrations/`，完成后退出；
- `api`：Go API，构建阶段使用 `Dockerfile`，只绑定宿主机 `127.0.0.1:8080`；
- `worker`：同一镜像中的异步解析进程，读取原始文件并写入 Source Span、Claim 与来源摘要页；
- `web`：Node 多阶段构建前端，再由 Nginx 提供静态资源并反向代理 `/healthz` 与 `/api/`，对宿主机暴露 80 端口。

原始上传文件与 Worker 共享 `wikimemory_data` 卷。对外访问 `/api/v1/*` 需要 `X-API-Key`，值来自 `.env` 中的 `WIKIMEMORY_API_KEY`。

### 更新已部署的前端

本次工作台视觉更新只涉及前端，没有数据库迁移。服务器已有部署时，在项目目录确认工作区状态后拉取代码，只重建并更新 `web` 服务：

```bash
git status --short
git pull --ff-only
docker compose up -d --build web
docker compose ps
curl -fsS http://127.0.0.1/healthz
```

该流程保留 PostgreSQL 与原始文档数据卷，不重建数据库或 API/Worker 容器。若服务器项目目录存在未提交修改，先检查并妥善处理后再拉取。

后续新增迁移后，重新执行一次：

```bash
docker compose run --rm migrate
```

确保云服务器安全组已放行 80 端口。

## 技术栈

**后端**

- Go 1.24，标准库 `net/http`，PostgreSQL 访问使用 pgx v5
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
- **M1（已完成）**：文件上传、Markdown/TXT 解析、Source Span、异步 Worker、Claim/证据关系、来源摘要页、查询 API、前端真实 API 接入与 Docker 服务器部署验证均已完成。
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
| `claim` | 可核验的原子 Claim：文本、内容哈希、状态、置信度与抽取器版本 |
| `claim_evidence` | Claim 与证据块的绑定：引用文本、支撑类型与抽取器版本 |
| `page` | 编译页面：路径、类型、标题、正文、修订号与审核状态 |
| `page_claim` | 页面引用的 Claim 及所在段落、排序 |

`pgvector` 扩展已经在迁移中启用，为后续检索索引做准备。

`span.char_start` 与 `span.char_end` 目前按 Unicode 码点计数，区间为左闭右开；`checksum` 是证据文本的 SHA-256。上传文件的原始内容保存在 `WIKIMEMORY_DATA_DIR/raw/`，按内容哈希命名。

Claim 的内容哈希按规范化文本计算；完全相同文本的 Claim 会复用同一行并追加证据来源。来源摘要页当前写入 `sources/<source_id>.md`，页面正文由来源元数据、Claim 列表和证据引用生成。

## 项目结构

```text
.
├── cmd/
│   ├── api/                 Go API 入口
│   └── worker/              异步解析 Worker
├── internal/config/         环境配置
├── internal/domain/         领域模型与稳定 ID
├── internal/parsing/        Markdown/TXT 解析与 Span 切分
├── internal/claims/         Claim 抽取接口、Fake 抽取器与证据校验
├── internal/ingest/         上传用例、任务处理与 Worker
├── internal/wiki/           来源摘要页编译
├── internal/store/postgres/ PostgreSQL 仓库
├── internal/httpapi/        HTTP API、认证与测试
├── migrations/              PostgreSQL schema 迁移
├── web/                     React + Vite 前端
│   ├── src/api.ts           浏览器 API Key 与真实 API 客户端
│   ├── src/pages/           总览、文档、Wiki、问答、审核
│   ├── src/components/      侧栏、顶栏、上传、连接设置、来源页等组件
│   ├── src/data/            真实数据映射与后续页面的本地原型数据
│   ├── screenshots/         界面截图
│   ├── Dockerfile           前端构建 + Nginx 运行时
│   └── nginx.conf           静态站点与 API 代理配置
├── Dockerfile               Go API 与 Worker 多阶段构建
├── Dockerfile.migrate       数据库迁移镜像
├── docker-compose.yml       PostgreSQL + 迁移 + API + Worker + Web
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

1. 实现 Wiki 编译器、实体页面、冲突审核与增量页面重建，并将 Wiki 与审核前端接入真实接口。
2. 将 Fake 抽取器替换为可配置的 LLM 抽取器，保留证据校验、内容哈希去重与失败重试。
3. 扩展 HTML、PDF、DOCX 解析与页码/版面信息。
4. 实现混合检索与带引用的问答，并接入问答页面。
5. 完善 API Key 的分发、权限与连接管理；当前 Key 只保存在浏览器本地。

## 协作约定

后续提交信息、Pull Request / Issue 描述、项目文档和界面文案统一使用中文；提交格式、工程边界与验证要求见 [AGENTS.md](AGENTS.md)。
