import { useEffect, useMemo, useState } from 'react'
import { Button, Glass, Progress, SegmentedControl, Select } from 'glisse'
import { ArrowUpRight, ChevronRight, Clock3, FileSearch, Upload, X } from 'lucide-react'
import { StatusBadge } from '../components/StatusBadge'
import type { DocKind, DocStatus, Document } from '../data/mock'

interface DocumentsPageProps {
  documents: Document[]
  search: string
  onUpload: () => void
  onOpenWiki: (pageId: string) => void
}

const statusFilters: { id: 'all' | DocStatus; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'compiled', label: '已编译' },
  { id: 'compiling', label: '编译中' },
  { id: 'review', label: '待审核' },
]

const pageLabels: Record<string, string> = {
  'llm-wiki': 'LLM Wiki',
  comparison: 'LLM Wiki vs. RAG',
  mem0: 'Mem0',
  rag: 'RAG',
  compilation: '知识编译',
}

function fileLabel(kind: DocKind) {
  if (kind === 'pdf') return 'PDF'
  if (kind === 'docx') return 'DOC'
  return 'MD'
}

export function DocumentsPage({ documents, search, onUpload, onOpenWiki }: DocumentsPageProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | DocStatus>('all')
  const [kindFilter, setKindFilter] = useState<'all' | DocKind>('all')
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null)

  const counts = useMemo(
    () => ({
      all: documents.length,
      compiled: documents.filter((doc) => doc.status === 'compiled').length,
      compiling: documents.filter((doc) => doc.status === 'compiling').length,
      review: documents.filter((doc) => doc.status === 'review').length,
    }),
    [documents],
  )

  const statusItems = statusFilters.map((item) => ({
    value: item.id,
    label: (
      <span className="filter-label">
        {item.label}
        <span className="filter-count">{counts[item.id]}</span>
      </span>
    ),
  }))

  const kindItems = [
    { value: 'all', label: '全部类型' },
    { value: 'pdf', label: 'PDF' },
    { value: 'markdown', label: 'Markdown' },
    { value: 'docx', label: 'DOCX' },
  ]

  const filtered = documents.filter((doc) => {
    const matchesStatus = statusFilter === 'all' || doc.status === statusFilter
    const matchesKind = kindFilter === 'all' || doc.kind === kindFilter
    const query = search.trim().toLowerCase()
    const matchesSearch =
      !query || `${doc.title} ${doc.source} ${doc.excerpt}`.toLowerCase().includes(query)
    return matchesStatus && matchesKind && matchesSearch
  })

  useEffect(() => {
    if (!selectedDoc) return
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedDoc(null)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectedDoc])

  return (
    <div className="page documents-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">SOURCE LIBRARY</div>
          <h1>文档库</h1>
          <p>原始资料按内容哈希版本化；上传后自动解析、抽取 Claim 并编译到 Wiki。</p>
        </div>
        <Button variant="filled" icon={<Upload size={18} />} onClick={onUpload} size="lg">
          上传文档
        </Button>
      </div>

      <div className="doc-summary-row">
        <div className="summary-pill">
          <strong>{counts.all}</strong>
          <span>份资料</span>
        </div>
        <div className="summary-pill">
          <strong>{counts.compiled}</strong>
          <span>份已编译</span>
        </div>
        <div className="summary-pill">
          <strong>{counts.compiling}</strong>
          <span>个任务进行中</span>
        </div>
        <div className="summary-pill muted">
          <Clock3 size={14} />
          <span>最近编译 2 分钟前</span>
        </div>
      </div>

      <Glass className="documents-panel" variant="regular">
        <div className="doc-toolbar">
          <SegmentedControl
            aria-label="按状态筛选"
            className="status-filter"
            items={statusItems}
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as 'all' | DocStatus)}
            size="md"
          />

          <div className="toolbar-right">
            <Select
              aria-label="按文件类型筛选"
              className="kind-filter"
              items={kindItems}
              value={kindFilter}
              onValueChange={(value) => setKindFilter(value as 'all' | DocKind)}
              size="md"
            />
            <span className="result-count">{filtered.length} 个结果</span>
          </div>
        </div>

        <div className="doc-table">
          <div className="doc-table-head">
            <span>文档</span>
            <span>状态</span>
            <span>Claim</span>
            <span>Wiki 页面</span>
            <span>更新时间</span>
            <span />
          </div>

          {filtered.length > 0 ? (
            filtered.map((doc) => (
              <button
                type="button"
                className="doc-row"
                key={doc.id}
                onClick={() => setSelectedDoc(doc)}
              >
                <span className="doc-identity">
                  <span className={`file-tile ${doc.kind}`}>{fileLabel(doc.kind)}</span>
                  <span className="doc-title-wrap">
                    <span className="doc-title">{doc.title}</span>
                    <span className="doc-meta">
                      {doc.source} · {doc.pages} 页 / {doc.size}
                    </span>
                  </span>
                </span>
                <span className="doc-status-cell">
                  <StatusBadge status={doc.status} />
                  {doc.status === 'compiling' && doc.progress ? (
                    <Progress
                      aria-label={`${doc.title} 编译进度`}
                      className="inline-progress"
                      value={doc.progress}
                      max={100}
                    />
                  ) : null}
                </span>
                <span className="doc-number">{doc.claims.toLocaleString('zh-CN')}</span>
                <span className="doc-number">{doc.wikiPages}</span>
                <span className="doc-time">{doc.updatedAt}</span>
                <span className="doc-chevron">
                  <ChevronRight size={17} />
                </span>
              </button>
            ))
          ) : (
            <div className="empty-state">
              <FileSearch size={30} />
              <strong>没有匹配的文档</strong>
              <span>尝试换一个关键词，或清除当前筛选条件。</span>
            </div>
          )}
        </div>

        <div className="table-footnote">
          <span>所有来源均可回溯到原始文档</span>
          <span>支持格式：PDF、Markdown、DOCX、HTML、TXT</span>
        </div>
      </Glass>

      {selectedDoc ? (
        <div
          className="drawer-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedDoc(null)
          }}
        >
          <aside className="document-drawer" aria-label="文档详情">
            <Glass className="drawer-material" variant="regular" aria-hidden="true" />
            <div className="drawer-inner">
              <div className="drawer-head">
                <div className="drawer-heading">
                  <span className={`file-tile ${selectedDoc.kind}`}>
                    {fileLabel(selectedDoc.kind)}
                  </span>
                  <div>
                    <div className="eyebrow">DOCUMENT DETAIL</div>
                    <h2>{selectedDoc.title}</h2>
                  </div>
                </div>
                <Button
                  icon={<X size={18} />}
                  aria-label="关闭文档详情"
                  onClick={() => setSelectedDoc(null)}
                  size="sm"
                />
              </div>

              <div className="drawer-meta">
                <StatusBadge status={selectedDoc.status} />
                <span>{selectedDoc.source}</span>
                <span>{selectedDoc.pages} 页</span>
                <span>{selectedDoc.size}</span>
              </div>

              <p className="drawer-excerpt">{selectedDoc.excerpt}</p>

              {selectedDoc.status === 'compiling' && selectedDoc.progress ? (
                <div className="drawer-progress-card">
                  <div className="drawer-progress-head">
                    <span>编译进行中</span>
                    <strong>{selectedDoc.progress}%</strong>
                  </div>
                  <Progress
                    aria-label="文档编译进度"
                    className="drawer-progress-bar"
                    value={selectedDoc.progress}
                    max={100}
                  />
                  <span className="drawer-progress-note">正在更新受影响的页面与检索索引。</span>
                </div>
              ) : null}

              <div className="drawer-section">
                <div className="drawer-section-head">
                  <h3>编译链路</h3>
                  <span>5 个阶段</span>
                </div>
                <div className="stage-strip">
                  {selectedDoc.stages.map((stage, index) => (
                    <div className={`stage-cell ${stage.state}`} key={stage.label}>
                      <span className="stage-index">{index + 1}</span>
                      <span className="stage-name">{stage.label}</span>
                      <span className="stage-detail">{stage.detail}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="drawer-section">
                <div className="drawer-section-head">
                  <h3>抽取的关键 Claim</h3>
                  <span>{selectedDoc.keyClaims.length} 条</span>
                </div>
                <div className="drawer-claim-list">
                  {selectedDoc.keyClaims.map((claim) => (
                    <article className="drawer-claim" key={claim.id}>
                      <p>{claim.text}</p>
                      <div className="drawer-claim-meta">
                        <span>{claim.source}</span>
                        <span>{claim.locator}</span>
                        <strong>{Math.round(claim.confidence * 100)}%</strong>
                      </div>
                    </article>
                  ))}
                </div>
              </div>

              <div className="drawer-section">
                <div className="drawer-section-head">
                  <h3>生成的 Wiki 页面</h3>
                  <span>{selectedDoc.generatedPageIds.length} 个</span>
                </div>
                <div className="generated-pages">
                  {selectedDoc.generatedPageIds.map((pageId) => (
                    <button
                      type="button"
                      className="generated-page"
                      key={pageId}
                      onClick={() => {
                        onOpenWiki(pageId)
                        setSelectedDoc(null)
                      }}
                    >
                      <span>{pageLabels[pageId] ?? pageId}</span>
                      <ArrowUpRight size={14} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="drawer-footer">
                <span>来源页面与 Claim 均可从 Wiki 追溯。</span>
                <Button
                  variant="filled"
                  icon={<ArrowUpRight size={18} />}
                  onClick={() => {
                    if (selectedDoc.generatedPageIds[0]) {
                      onOpenWiki(selectedDoc.generatedPageIds[0])
                    }
                    setSelectedDoc(null)
                  }}
                  size="lg"
                >
                  在 Wiki 中打开
                </Button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  )
}
