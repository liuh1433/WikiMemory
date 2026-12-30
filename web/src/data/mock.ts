export type ViewKey = 'overview' | 'documents' | 'wiki' | 'ask' | 'review'

export type DocKind = 'pdf' | 'markdown' | 'text' | 'docx'
export type DocStatus = 'compiled' | 'compiling' | 'review' | 'failed'

export interface PipelineStage {
  label: string
  state: 'done' | 'active' | 'pending' | 'failed'
  detail?: string
}

export interface DocClaim {
  id: string
  text: string
  source: string
  locator: string
  confidence: number
}

export interface Document {
  id: string
  title: string
  kind: DocKind
  size: string
  pages: number
  spanCount?: number
  claims: number
  wikiPages: number
  status: DocStatus
  progress?: number
  updatedAt: string
  source: string
  excerpt: string
  stages: PipelineStage[]
  keyClaims: DocClaim[]
  generatedPageIds: string[]
}

export interface Evidence {
  id: string
  label: string
  source: string
  locator: string
  quote: string
  claim: string
  confidence: number
}

export interface WikiSection {
  heading: string
  paragraphs: string[]
}

export interface WikiPage {
  id: string
  title: string
  type: 'concept' | 'entity' | 'comparison' | 'synthesis'
  typeLabel: string
  status: 'published' | 'contested' | 'draft'
  confidence: number
  updatedAt: string
  summary: string
  sections: WikiSection[]
  sourceLabels: string[]
  backlinks: string[]
  claimCount: number
  evidenceIds: string[]
}

export interface ReviewClaim {
  label: string
  source: string
  locator: string
  date: string
  text: string
}

export interface ReviewItem {
  id: string
  title: string
  question: string
  severity: 'high' | 'medium'
  pageId: string
  pageTitle: string
  state: 'pending' | 'resolved'
  resolution?: string
  older: ReviewClaim
  newer: ReviewClaim
  note: string
}

export interface GraphNode {
  id: string
  label: string
  kind: 'concept' | 'entity' | 'comparison' | 'system'
  pageId?: string
  x: number
  y: number
  size: number
}

export interface GraphEdge {
  from: string
  to: string
}

export interface AnswerBlock {
  kind: 'paragraph' | 'bullets' | 'callout'
  text?: string
  items?: string[]
  tone?: 'warning' | 'info'
}

export interface AskPreset {
  id: string
  question: string
  shortQuestion: string
  latency: string
  evidenceIds: string[]
  wikiPageId?: string
  blocks: AnswerBlock[]
}

export const evidence: Evidence[] = [
  {
    id: 'e1',
    label: 'Mem0 论文 2025',
    source: 'Mem0: Building Production-Ready AI Agents with Scalable Long-Term Memory',
    locator: 'arXiv:2504.19413 · §2.1 / p.4',
    quote:
      'Following extraction, the update phase evaluates each candidate fact against existing memories... ADD for creation... UPDATE for augmentation... DELETE for removal... NOOP when no modification is required.',
    claim: '旧版 Mem0 在写入时由 LLM 对 ADD / UPDATE / DELETE / NOOP 进行裁决。',
    confidence: 0.93,
  },
  {
    id: 'e2',
    label: 'Mem0 README 2026',
    source: 'Mem0 README · New Memory Algorithm (April 2026)',
    locator: '§ New Memory Algorithm · 2026-04',
    quote:
      'Single-pass ADD-only extraction — one LLM call, no UPDATE/DELETE. Memories accumulate; nothing is overwritten.',
    claim: '2026 年的 OSS 算法改为单次 ADD-only 抽取，冲突后移到检索阶段处理。',
    confidence: 0.96,
  },
  {
    id: 'e3',
    label: 'LLM Wiki',
    source: 'Andrej Karpathy · LLM Wiki (idea file)',
    locator: 'gist · 2026-04-04',
    quote:
      'Instead of just retrieving from raw documents at query time, the LLM incrementally builds and maintains a persistent wiki — a structured, interlinked collection of markdown files...',
    claim: 'LLM Wiki 将综合前移到摄入阶段，在原始资料与查询之间维护一个持续 Wiki。',
    confidence: 0.95,
  },
  {
    id: 'e4',
    label: '预注册对比 2026',
    source: 'Single-Round Vector RAG vs an LLM-Compiled Wiki',
    locator: 'arXiv:2605.18490 · Abstract',
    quote:
      'The wiki was cheaper to build but spent about 21 times more LLM tokens per query, so no break-even point exists.',
    claim: '在特定小语料上，编译 Wiki 的查询 token 约为向量 RAG 的 21 倍。',
    confidence: 0.9,
  },
  {
    id: 'e5',
    label: 'OpenKB 项目说明',
    source: 'OpenKB · Open LLM Knowledge Base',
    locator: 'PyPI / README',
    quote:
      'A single source might touch 10–15 wiki pages. Knowledge accumulates: each document enriches the existing wiki rather than sitting in isolation.',
    claim: '一次摄入可能更新 10–15 个页面，知识在已有 Wiki 上累积。',
    confidence: 0.88,
  },
  {
    id: 'e6',
    label: 'Beyond RAG 立场论文',
    source: 'Beyond RAG: LLM Wikis as Living Semantic Memory',
    locator: 'Zenodo · 2026-05',
    quote:
      'The wiki pattern failed to outperform RAG in two tested domains, and ... is bounded by the scale of a personal knowledge base.',
    claim: '该立场论文报告 Wiki 模式在两个测试领域没有超过 RAG，并指出规模限制。',
    confidence: 0.86,
  },
  {
    id: 'e7',
    label: '废水诊断试点',
    source: 'Does the Wiki Grow Smarter?',
    locator: 'scierxiv · 2026',
    quote:
      'No wiki variant outperformed strong RAG... three maintainer degenerations: fragmentation, atomization, and over-merging.',
    claim: '例外密集型任务试点中，没有 Wiki 变体超过强 RAG，并出现三类维护退化。',
    confidence: 0.82,
  },
  {
    id: 'e8',
    label: 'Mem0 v3 迁移说明',
    source: 'Mem0 Docs · OSS v2 → v3 Migration',
    locator: 'docs.mem0.ai · 2026',
    quote:
      'Graph memory moved to Platform: the external graph store integration is removed from OSS; graph memory is now a built-in, always-on Mem0 Platform feature.',
    claim: 'Mem0 OSS v3 移除了外部图存储集成，图记忆改为 Platform 能力。',
    confidence: 0.93,
  },
]

export const documents: Document[] = [
  {
    id: 'd1',
    title: 'Mem0: Building Production-Ready AI Agents with Scalable Long-Term Memory',
    kind: 'pdf',
    size: '2.8 MB',
    pages: 34,
    claims: 428,
    wikiPages: 12,
    status: 'compiled',
    updatedAt: '2 分钟前',
    source: 'arXiv:2504.19413',
    excerpt: '提取、整合与检索的长期记忆层；含 Mem0g 图变体与 LOCOMO 评测。',
    stages: [
      { label: '解析', state: 'done', detail: '34 页 · 86 个 Span' },
      { label: '抽取', state: 'done', detail: '428 条 Claim' },
      { label: '实体', state: 'done', detail: '21 个实体' },
      { label: '编译', state: 'done', detail: '12 个页面' },
      { label: '索引', state: 'done', detail: '4.2s' },
    ],
    keyClaims: [
      {
        id: 'c1',
        text: '旧版 Mem0 在写入时由 LLM 在 ADD / UPDATE / DELETE / NOOP 之间裁决。',
        source: 'Mem0 论文 2025',
        locator: '§2.1 / p.4',
        confidence: 0.93,
      },
      {
        id: 'c2',
        text: 'Mem0g 使用带类型实体节点、有向关系边和语义三元组检索。',
        source: 'Mem0 论文 2025',
        locator: '§2.2 / p.5',
        confidence: 0.91,
      },
      {
        id: 'c3',
        text: '论文报告相对全上下文 91% 的 p95 延迟下降与超过 90% 的 token 节省。',
        source: 'Mem0 论文 2025',
        locator: 'Abstract',
        confidence: 0.88,
      },
    ],
    generatedPageIds: ['mem0', 'compilation'],
  },
  {
    id: 'd2',
    title: 'LLM Wiki — 持久化知识库模式',
    kind: 'markdown',
    size: '18 KB',
    pages: 7,
    claims: 214,
    wikiPages: 6,
    status: 'compiled',
    updatedAt: '18 分钟前',
    source: 'Karpathy · llm-wiki gist',
    excerpt: 'raw / wiki / schema 三层，ingest / query / lint 三个操作。',
    stages: [
      { label: '解析', state: 'done', detail: '7 个 section' },
      { label: '抽取', state: 'done', detail: '214 条 Claim' },
      { label: '实体', state: 'done', detail: '14 个实体' },
      { label: '编译', state: 'done', detail: '6 个页面' },
      { label: '索引', state: 'done', detail: '1.8s' },
    ],
    keyClaims: [
      {
        id: 'c4',
        text: 'LLM Wiki 将综合前移到摄入阶段，而不是每次查询时重新推导。',
        source: 'LLM Wiki',
        locator: 'The core idea',
        confidence: 0.95,
      },
      {
        id: 'c5',
        text: '一次摄入可能更新 10–15 个 Wiki 页面。',
        source: 'LLM Wiki',
        locator: 'Key claims',
        confidence: 0.92,
      },
      {
        id: 'c6',
        text: 'raw 层是不可变事实来源，Wiki 层由 LLM 持续维护。',
        source: 'LLM Wiki',
        locator: 'Three layers',
        confidence: 0.93,
      },
    ],
    generatedPageIds: ['llm-wiki', 'comparison'],
  },
  {
    id: 'd3',
    title: 'OpenKB: Open LLM Knowledge Base',
    kind: 'markdown',
    size: '24 KB',
    pages: 5,
    claims: 96,
    wikiPages: 3,
    status: 'compiled',
    updatedAt: '1 小时前',
    source: 'PyPI / OpenKB README',
    excerpt: '基于 PageIndex 的开源 Wiki 编译工具；支持 Agent Skill 导出。',
    stages: [
      { label: '解析', state: 'done', detail: '5 个 section' },
      { label: '抽取', state: 'done', detail: '96 条 Claim' },
      { label: '实体', state: 'done', detail: '9 个实体' },
      { label: '编译', state: 'done', detail: '3 个页面' },
      { label: '索引', state: 'done', detail: '0.9s' },
    ],
    keyClaims: [
      {
        id: 'c7',
        text: 'OpenKB 用 PageIndex 树索引处理长 PDF，并把文档编译成互链 Wiki。',
        source: 'OpenKB 项目说明',
        locator: 'How OpenKB Works',
        confidence: 0.9,
      },
      {
        id: 'c8',
        text: 'OpenKB 的 recompile 会覆盖手工编辑，这是需要规避的维护风险。',
        source: 'OpenKB 项目说明',
        locator: 'Usage · recompile',
        confidence: 0.87,
      },
      {
        id: 'c9',
        text: 'Wiki 是纯 Markdown，可在 Obsidian 中直接打开。',
        source: 'OpenKB 项目说明',
        locator: 'Obsidian Integration',
        confidence: 0.94,
      },
    ],
    generatedPageIds: ['llm-wiki', 'comparison'],
  },
  {
    id: 'd4',
    title: 'GraphRAG 索引方法综述',
    kind: 'pdf',
    size: '3.1 MB',
    pages: 28,
    claims: 312,
    wikiPages: 8,
    status: 'compiling',
    progress: 68,
    updatedAt: '正在编译',
    source: 'Microsoft GraphRAG docs / 相关论文',
    excerpt: '实体、关系、claims 抽取与多层级社区摘要。',
    stages: [
      { label: '解析', state: 'done', detail: '28 页 · 71 个 Span' },
      { label: '抽取', state: 'done', detail: '312 条 Claim' },
      { label: '实体', state: 'done', detail: '36 个实体' },
      { label: '编译', state: 'active', detail: '68% · 6 / 8 页面' },
      { label: '索引', state: 'pending', detail: '等待编译完成' },
    ],
    keyClaims: [
      {
        id: 'c10',
        text: 'GraphRAG 在索引阶段抽取实体、关系和 claims，并生成多层社区摘要。',
        source: 'GraphRAG 索引综述',
        locator: 'Indexing pipeline',
        confidence: 0.92,
      },
      {
        id: 'c11',
        text: 'GraphRAG 更适合静态文档的全局分析，增量更新和时间性是短板。',
        source: 'GraphRAG 索引综述',
        locator: 'Trade-offs',
        confidence: 0.84,
      },
      {
        id: 'c12',
        text: '社区摘要可以回答“整个语料在讲什么”的问题。',
        source: 'GraphRAG 索引综述',
        locator: 'Global search',
        confidence: 0.86,
      },
    ],
    generatedPageIds: ['rag', 'compilation'],
  },
  {
    id: 'd5',
    title: 'Single-Round Vector RAG vs an LLM-Compiled Wiki',
    kind: 'pdf',
    size: '1.6 MB',
    pages: 13,
    claims: 187,
    wikiPages: 5,
    status: 'compiled',
    updatedAt: '昨天',
    source: 'arXiv:2605.18490',
    excerpt: '预注册对比：Wiki 在跨论文连接上更好，但查询 token 约为 RAG 的 21 倍。',
    stages: [
      { label: '解析', state: 'done', detail: '13 页 · 41 个 Span' },
      { label: '抽取', state: 'done', detail: '187 条 Claim' },
      { label: '实体', state: 'done', detail: '18 个实体' },
      { label: '编译', state: 'done', detail: '5 个页面' },
      { label: '索引', state: 'done', detail: '2.3s' },
    ],
    keyClaims: [
      {
        id: 'c13',
        text: 'Wiki 构建更便宜，但查询时消耗约 21 倍 LLM token，未找到盈亏平衡点。',
        source: '预注册对比 2026',
        locator: 'Abstract',
        confidence: 0.9,
      },
      {
        id: 'c14',
        text: 'Wiki 在连接跨论文发现上更好，但组织优势未达到预注册阈值。',
        source: '预注册对比 2026',
        locator: 'Findings',
        confidence: 0.89,
      },
      {
        id: 'c15',
        text: '分解式 RAG 变体缩小了 Wiki 的综合优势。',
        source: '预注册对比 2026',
        locator: 'Exploratory analysis',
        confidence: 0.86,
      },
    ],
    generatedPageIds: ['comparison', 'llm-wiki'],
  },
  {
    id: 'd6',
    title: '企业知识库需求评审纪要',
    kind: 'docx',
    size: '460 KB',
    pages: 6,
    claims: 54,
    wikiPages: 2,
    status: 'review',
    updatedAt: '2 小时前',
    source: '内部会议纪要',
    excerpt: '权限、审计、版本线与人工审核流程的需求讨论。',
    stages: [
      { label: '解析', state: 'done', detail: '6 页 · 19 个 Span' },
      { label: '抽取', state: 'done', detail: '54 条 Claim' },
      { label: '实体', state: 'done', detail: '7 个实体' },
      { label: '编译', state: 'done', detail: '2 个页面' },
      { label: '索引', state: 'done', detail: '等待审核' },
    ],
    keyClaims: [
      {
        id: 'c16',
        text: '企业知识库需要保留 Claim 版本线，而不是用新事实覆盖旧事实。',
        source: '需求评审纪要',
        locator: '第 2 页 / 版本线',
        confidence: 0.82,
      },
      {
        id: 'c17',
        text: 'Vault 应默认只读，Agent 只能写入 proposals 区。',
        source: '需求评审纪要',
        locator: '第 4 页 / 写入权限',
        confidence: 0.8,
      },
      {
        id: 'c18',
        text: '引用必须能回到来源文档的具体页码和段落。',
        source: '需求评审纪要',
        locator: '第 5 页 / 可追溯性',
        confidence: 0.91,
      },
    ],
    generatedPageIds: ['compilation'],
  },
  {
    id: 'd7',
    title: 'PageIndex: Vectorless, Reasoning-based RAG',
    kind: 'pdf',
    size: '2.2 MB',
    pages: 22,
    claims: 203,
    wikiPages: 7,
    status: 'compiled',
    updatedAt: '2 天前',
    source: 'VectifyAI / PageIndex',
    excerpt: '不用向量库，用层级树索引和 LLM 推理定位长文档。',
    stages: [
      { label: '解析', state: 'done', detail: '22 页 · 57 个 Span' },
      { label: '抽取', state: 'done', detail: '203 条 Claim' },
      { label: '实体', state: 'done', detail: '11 个实体' },
      { label: '编译', state: 'done', detail: '7 个页面' },
      { label: '索引', state: 'done', detail: '3.5s' },
    ],
    keyClaims: [
      {
        id: 'c19',
        text: 'PageIndex 从文档版面生成层级树索引，让 LLM 在树上推理、定位页码。',
        source: 'PageIndex README',
        locator: 'What is PageIndex?',
        confidence: 0.94,
      },
      {
        id: 'c20',
        text: 'PageIndex 更适合长 PDF 的来源内导航，不替代全局 Wiki 检索。',
        source: 'PageIndex README',
        locator: 'Use cases',
        confidence: 0.85,
      },
      {
        id: 'c21',
        text: '树索引支持可解释的页码级引用。',
        source: 'PageIndex README',
        locator: 'Citations',
        confidence: 0.9,
      },
    ],
    generatedPageIds: ['rag', 'compilation'],
  },
  {
    id: 'd8',
    title: 'Mem0 OSS v3 迁移说明',
    kind: 'markdown',
    size: '11 KB',
    pages: 4,
    claims: 72,
    wikiPages: 2,
    status: 'compiling',
    progress: 82,
    updatedAt: '正在编译',
    source: 'docs.mem0.ai',
    excerpt: 'ADD-only 抽取、实体链接、混合检索，以及图记忆迁移到 Platform。',
    stages: [
      { label: '解析', state: 'done', detail: '4 个 section' },
      { label: '抽取', state: 'done', detail: '72 条 Claim' },
      { label: '实体', state: 'done', detail: '8 个实体' },
      { label: '编译', state: 'done', detail: '2 个页面' },
      { label: '索引', state: 'active', detail: '82% · 更新检索索引' },
    ],
    keyClaims: [
      {
        id: 'c22',
        text: 'OSS v3 的自动抽取改为单次 ADD-only，不再自动 UPDATE/DELETE。',
        source: 'Mem0 OSS v3 迁移说明',
        locator: 'Overview',
        confidence: 0.96,
      },
      {
        id: 'c23',
        text: '实体链接和 BM25 / 语义融合被用于提升长期记忆检索。',
        source: 'Mem0 OSS v3 迁移说明',
        locator: 'Breaking changes',
        confidence: 0.9,
      },
      {
        id: 'c24',
        text: 'Mem0 OSS v3 移除了外部图存储集成，图记忆转为 Platform 能力。',
        source: 'Mem0 OSS v3 迁移说明',
        locator: 'Graph memory',
        confidence: 0.92,
      },
    ],
    generatedPageIds: ['mem0', 'compilation'],
  },
]

export const wikiPages: WikiPage[] = [
  {
    id: 'llm-wiki',
    title: 'LLM Wiki',
    type: 'concept',
    typeLabel: '概念',
    status: 'published',
    confidence: 0.88,
    updatedAt: '2 分钟前',
    summary: '将知识综合前移到摄入阶段、由 LLM 持续维护的持久化 Markdown 知识库。',
    sections: [
      {
        heading: '核心机制',
        paragraphs: [
          '当新资料进入时，编译器阅读原文并把关键结论整合进已有页面，而不是在每次查询时从 chunk 重新拼接。[[e3]]',
          '页面之间通过 Wikilink 与实体别名连接，索引和日志让知识可以被人和 Agent 导航。[[e5]]',
        ],
      },
      {
        heading: '与 RAG 的边界',
        paragraphs: [
          'Wiki 不是 RAG 的替代品。它把部分检索和综合前移，但最终结论仍应回到原始证据。[[e3]]',
          '现有证据显示，它更可能帮助跨文档综合和稳定结论复用；单事实检索仍由精确召回承担。[[e4]]',
        ],
      },
      {
        heading: '在本系统中的形态',
        paragraphs: [
          'Wiki 页面是 Claim 的编译视图：正文可以综合，但每个关键断言都关联可直接打开的 Span。[[e2]]',
          '矛盾会保留为单独的时间线，页面状态可以标记为 disputed 或 contested。[[e6]]',
        ],
      },
    ],
    sourceLabels: ['LLM Wiki', 'OpenKB', '预注册对比'],
    backlinks: ['RAG', 'LLM Wiki vs. RAG', '知识编译', 'Obsidian'],
    claimCount: 214,
    evidenceIds: ['e3', 'e4', 'e5', 'e6'],
  },
  {
    id: 'rag',
    title: 'RAG（检索增强生成）',
    type: 'concept',
    typeLabel: '概念',
    status: 'published',
    confidence: 0.92,
    updatedAt: '1 小时前',
    summary: '在查询时检索相关片段，把证据拼入上下文后生成答案的范式。',
    sections: [
      {
        heading: '它擅长什么',
        paragraphs: [
          'RAG 保留了原始文档的检索能力，适合单事实定位和需要强证据回退的问题。[[e3]]',
          '当问题只需要一段原文就能回答时，查询时检索的链路短、更新成本低。[[e4]]',
        ],
      },
      {
        heading: '它的结构性缺口',
        paragraphs: [
          '每次查询都重新发现知识，跨文档综合、关系合并和版本差异需要多轮检索。[[e3]]',
          '“相似”不等于“相关”：长编号、条款和时效信息需要关键词与精确字段共同召回。[[e2]]',
        ],
      },
      {
        heading: '在本系统中的位置',
        paragraphs: [
          'RAG 是我们的检索底座，也是 Wiki 页面的证据验证路径。[[e3]]',
          '无论回答走 Wiki 还是 Chunk 检索，引用都必须能回到来源 Span。[[e4]]',
        ],
      },
    ],
    sourceLabels: ['LLM Wiki', '预注册对比', 'GraphRAG'],
    backlinks: ['LLM Wiki', 'LLM Wiki vs. RAG', 'GraphRAG', 'PageIndex'],
    claimCount: 148,
    evidenceIds: ['e3', 'e4'],
  },
  {
    id: 'comparison',
    title: 'LLM Wiki vs. RAG',
    type: 'comparison',
    typeLabel: '对比',
    status: 'contested',
    confidence: 0.74,
    updatedAt: '1 小时前',
    summary: '两者不是替代关系：Wiki 把综合前移，RAG 保留精确检索与证据回退。',
    sections: [
      {
        heading: '一句话结论',
        paragraphs: [
          'LLM Wiki 的收益来自“编译一次、持续维护”，代价是构建成本和维护漂移；RAG 的收益来自“按需取用”，代价是查询时缺少综合。[[e3]]',
          '一个预注册对比发现，Wiki 在跨论文连接上更好，但查询 token 成本约为向量 RAG 的 21 倍。[[e4]]',
        ],
      },
      {
        heading: '什么时候 Wiki 赢',
        paragraphs: [
          '跨文档解释、主题综述、版本对比、需要反复回答相似问题的知识沉淀。[[e5]]',
          '来源稳定、关系明确、人工可以审核高影响页面。[[e4]]',
        ],
      },
      {
        heading: '什么时候 RAG 赢',
        paragraphs: [
          '单事实定位、高时效数据、原文片段即可回答的问题，以及模型调用预算有限的场景。[[e4]]',
          '存在很多例外分支、维护者难以分辨的细粒度知识。[[e7]]',
        ],
      },
    ],
    sourceLabels: ['LLM Wiki', '预注册对比', 'OpenKB', '废水诊断试点'],
    backlinks: ['LLM Wiki', 'RAG', '知识编译'],
    claimCount: 192,
    evidenceIds: ['e3', 'e4', 'e5', 'e7'],
  },
  {
    id: 'mem0',
    title: 'Mem0',
    type: 'entity',
    typeLabel: '实体',
    status: 'published',
    confidence: 0.91,
    updatedAt: '12 分钟前',
    summary: '面向 AI Agent 的长期记忆层，2025 年论文和 2026 年 OSS v3 采用不同的写入策略。',
    sections: [
      {
        heading: '身份与定位',
        paragraphs: [
          'Mem0 是一个跨会话的长期记忆层，按 user / agent / run 作用域隔离记忆。[[e1]]',
          '它是“记忆系统”，不是文档知识库；本项目借鉴它的生命周期和实体链接，而不是原样复制。[[e2]]',
        ],
      },
      {
        heading: '写入策略的变化',
        paragraphs: [
          '2025 年论文中的更新阶段由 LLM 在 ADD / UPDATE / DELETE / NOOP 之间选择。[[e1]]',
          '2026 年的 OSS 算法改为单次 ADD-only 抽取，保留完整历史，冲突解决后移到检索。[[e2]]',
        ],
      },
      {
        heading: '与 WikiMemory 的关系',
        paragraphs: [
          '我们采用 Claim 的稳定 ID、追加历史和实体链接，但用 supersede / contested 代替物理删除。[[e2]]',
          '图记忆在 Mem0 OSS v3 已迁移到 Platform；本项目只有多跳需求明确后再考虑图数据库。[[e8]]',
        ],
      },
    ],
    sourceLabels: ['Mem0 论文 2025', 'Mem0 README 2026', 'Mem0 v3 迁移说明'],
    backlinks: ['知识编译', 'LLM Wiki'],
    claimCount: 428,
    evidenceIds: ['e1', 'e2', 'e8'],
  },
  {
    id: 'compilation',
    title: '知识编译',
    type: 'synthesis',
    typeLabel: '综述',
    status: 'published',
    confidence: 0.86,
    updatedAt: '30 分钟前',
    summary: '把不可变原始资料转成带证据的 Claim，再投影成可读页面的过程。',
    sections: [
      {
        heading: '流水线',
        paragraphs: [
          '解析生成 Span；抽取生成 Claim；实体解析把同一对象合并；页面编译器把 Claim 组织成可读结论。[[e2]]',
          '页面不是唯一事实来源，而是 Claim 和 Evidence 的视图。[[e3]]',
        ],
      },
      {
        heading: '为什么需要“编译”',
        paragraphs: [
          '查询时反复整合会让成本和答案稳定性变差；预编译能把综合变成可复用的资产。[[e3]]',
          '但编译必须带版本、证据和冲突状态，否则会固化错误。[[e5]]',
        ],
      },
      {
        heading: '维护承诺',
        paragraphs: [
          '新来源只重编译受影响页面，页面更新使用稳定 ID 与证据校验。[[e2]]',
          '人工审核和冲突队列是编译流程的一部分，不是一个可选的 UI。[[e6]]',
        ],
      },
    ],
    sourceLabels: ['Mem0 README 2026', 'LLM Wiki', 'OpenKB', 'Beyond RAG'],
    backlinks: ['LLM Wiki', 'Mem0', 'LLM Wiki vs. RAG', 'RAG'],
    claimCount: 96,
    evidenceIds: ['e2', 'e3', 'e5', 'e6'],
  },
]

export const reviewItems: ReviewItem[] = [
  {
    id: 'r1',
    title: 'Mem0 的写入策略：旧版 UPDATE 与新版本 ADD-only',
    question: '页面 Mem0 的“写入策略的变化”一节应如何呈现？',
    severity: 'high',
    pageId: 'mem0',
    pageTitle: 'Mem0',
    state: 'pending',
    older: {
      label: '旧版论文',
      source: 'Mem0 论文 2025',
      locator: '§2.1 / p.4',
      date: '2025-04',
      text: '提取后由 LLM 在 ADD / UPDATE / DELETE / NOOP 之间裁决，并执行更新。',
    },
    newer: {
      label: 'OSS v3 说明',
      source: 'Mem0 README 2026',
      locator: 'New Memory Algorithm',
      date: '2026-04',
      text: '单次 ADD-only 抽取，不再自动 UPDATE / DELETE；记忆累积，冲突后移至检索。',
    },
    note: '两种策略都曾存在。建议保留时间线，而不是删掉旧结论。',
  },
  {
    id: 'r2',
    title: 'LLM Wiki 是否普遍优于 RAG',
    question: '对比页中的“Wiki 成本更低”是否需要限定条件？',
    severity: 'medium',
    pageId: 'comparison',
    pageTitle: 'LLM Wiki vs. RAG',
    state: 'pending',
    older: {
      label: 'Karpathy gist',
      source: 'LLM Wiki',
      locator: 'Core idea',
      date: '2026-04',
      text: '知识编译一次并持续维护，跨引用与综合已经存在，无需每次重新推导。',
    },
    newer: {
      label: '预注册对比',
      source: 'arXiv:2605.18490',
      locator: 'Abstract',
      date: '2026-05',
      text: 'Wiki 构建更便宜，但查询 token 约为向量 RAG 的 21 倍，未找到盈亏平衡点。',
    },
    note: '“构建成本”与“查询成本”是两件事，建议分开展示。',
  },
]

export const graphNodes: GraphNode[] = [
  { id: 'llm-wiki', label: 'LLM Wiki', kind: 'concept', pageId: 'llm-wiki', x: 245, y: 78, size: 46 },
  { id: 'mem0', label: 'Mem0', kind: 'entity', pageId: 'mem0', x: 78, y: 120, size: 38 },
  { id: 'rag', label: 'RAG', kind: 'concept', pageId: 'rag', x: 150, y: 235, size: 38 },
  { id: 'comparison', label: 'Wiki vs RAG', kind: 'comparison', pageId: 'comparison', x: 365, y: 185, size: 38 },
  { id: 'compilation', label: '知识编译', kind: 'concept', pageId: 'compilation', x: 325, y: 285, size: 32 },
  { id: 'openkb', label: 'OpenKB', kind: 'entity', x: 402, y: 82, size: 24 },
  { id: 'obsidian', label: 'Obsidian', kind: 'entity', x: 132, y: 56, size: 24 },
  { id: 'evidence', label: 'Claim / Evidence', kind: 'system', x: 244, y: 220, size: 26 },
]

export const graphEdges: GraphEdge[] = [
  { from: 'mem0', to: 'evidence' },
  { from: 'openkb', to: 'llm-wiki' },
  { from: 'obsidian', to: 'llm-wiki' },
  { from: 'llm-wiki', to: 'compilation' },
  { from: 'llm-wiki', to: 'comparison' },
  { from: 'llm-wiki', to: 'evidence' },
  { from: 'rag', to: 'comparison' },
  { from: 'rag', to: 'evidence' },
  { from: 'comparison', to: 'compilation' },
  { from: 'compilation', to: 'evidence' },
]

export const askPresets: AskPreset[] = [
  {
    id: 'q1',
    question: 'LLM Wiki 与传统 RAG 的核心差异是什么？',
    shortQuestion: 'LLM Wiki vs. RAG',
    latency: '2.1s',
    evidenceIds: ['e3', 'e4', 'e2'],
    wikiPageId: 'comparison',
    blocks: [
      {
        kind: 'paragraph',
        text: '核心差异是**综合发生的时间**。传统 RAG 在查询时临时拼回相关 chunk；LLM Wiki 在摄入时就把结论写进可持续维护的页面。[[e3]]',
      },
      {
        kind: 'paragraph',
        text: '所以 Wiki 不是“检索的替代品”，而是把重复发生的跨文档综合前移。回答阶段仍应回到 Claim 与来源 Span 核验。[[e2]]',
      },
      {
        kind: 'callout',
        tone: 'warning',
        text: '证据也提醒我们不要过度乐观：在特定语料上，编译 Wiki 的查询 token 约为向量 RAG 的 21 倍；单事实检索仍然更适合 RAG。[[e4]]',
      },
    ],
  },
  {
    id: 'q2',
    question: 'Mem0 v3 如何解决事实冲突？',
    shortQuestion: 'Mem0 的冲突处理',
    latency: '1.7s',
    evidenceIds: ['e2', 'e1', 'e8'],
    wikiPageId: 'mem0',
    blocks: [
      {
        kind: 'paragraph',
        text: 'Mem0 OSS v3 的自动抽取是 **ADD-only**：一次 LLM 调用只产生新增记忆，不再在写入时自动 UPDATE / DELETE。[[e2]]',
      },
      {
        kind: 'paragraph',
        text: '旧版本则让 LLM 在 ADD / UPDATE / DELETE / NOOP 之间裁决。新版本保留历史，把冲突判断后移到检索阶段的时序和排序。[[e1]]',
      },
      {
        kind: 'bullets',
        items: [
          '**保留历史**：旧事实没有被物理覆盖，仍可用于时间线推理。[[e2]]',
          '**检索时裁决**：语义、BM25、实体匹配参与排序。[[e2]]',
          '**图记忆迁移**：Mem0 OSS v3 移除了外部图存储集成。[[e8]]',
        ],
      },
    ],
  },
  {
    id: 'q3',
    question: 'Wiki 一定比 RAG 更准吗？',
    shortQuestion: 'Wiki 是否一定更准',
    latency: '2.4s',
    evidenceIds: ['e4', 'e6', 'e7'],
    wikiPageId: 'comparison',
    blocks: [
      {
        kind: 'paragraph',
        text: '**不能这样下结论。** 预注册对比中，Wiki 在跨论文连接上更好，但组织方式优势未达到预注册阈值；RAG 在单事实 grounding 上达标。[[e4]]',
      },
      {
        kind: 'paragraph',
        text: '在例外密集型任务试点里，多个 Wiki 变体没有超过强 RAG，并出现了碎片化、原子化、过度合并三类维护退化。[[e7]]',
      },
      {
        kind: 'callout',
        tone: 'info',
        text: '因此我们采用混合架构：Wiki 负责编译与导航，RAG 负责精确定位和兜底，查询时仍做证据校验。',
      },
    ],
  },
  {
    id: 'q4',
    question: '哪些资料支持“编译式知识库”这个方向？',
    shortQuestion: '编译式知识库的证据',
    latency: '1.9s',
    evidenceIds: ['e3', 'e5', 'e6'],
    wikiPageId: 'llm-wiki',
    blocks: [
      {
        kind: 'paragraph',
        text: '最直接的来源是 Karpathy 的 LLM Wiki：用 raw / wiki / schema 三层和 ingest / query / lint 三个操作，把知识编译一次、持续维护。[[e3]]',
      },
      {
        kind: 'paragraph',
        text: 'OpenKB 进一步把它实现成 CLI：一次摄入可能触碰 10–15 个页面，说明“跨页更新”是可工程化的。[[e5]]',
      },
      {
        kind: 'callout',
        tone: 'warning',
        text: '相反证据同样需要保留：立场论文报告 Wiki 模式在两个测试领域没有超过 RAG，并指出其受个人知识库规模约束。[[e6]]',
      },
    ],
  },
]

export const uploadDemoDocument: Omit<Document, 'id' | 'updatedAt'> = {
  title: 'Mem0 Memory Types 注释稿.md',
  kind: 'markdown',
  size: '31 KB',
  pages: 5,
  claims: 18,
  wikiPages: 1,
  status: 'compiled',
  progress: 100,
  source: '本地演示文件',
  excerpt: '补充记忆类型、上下文预算与写入历史的说明。',
  stages: [
    { label: '解析', state: 'done', detail: '5 个 section' },
    { label: '抽取', state: 'done', detail: '18 条 Claim' },
    { label: '实体', state: 'done', detail: '4 个实体' },
    { label: '编译', state: 'done', detail: '1 个页面' },
    { label: '索引', state: 'done', detail: '0.8s' },
  ],
  keyClaims: [
    {
      id: 'c-new-1',
      text: '记忆类型可以帮助区分事实、事件与操作流程。',
      source: 'Mem0 Memory Types 注释稿',
      locator: '第 1 节',
      confidence: 0.86,
    },
    {
      id: 'c-new-2',
      text: '记忆系统需要在召回精度和上下文预算之间做权衡。',
      source: 'Mem0 Memory Types 注释稿',
      locator: '第 3 节',
      confidence: 0.84,
    },
    {
      id: 'c-new-3',
      text: '记忆的写入历史本身也是可检索的信息。',
      source: 'Mem0 Memory Types 注释稿',
      locator: '第 5 节',
      confidence: 0.81,
    },
  ],
  generatedPageIds: ['mem0'],
}
