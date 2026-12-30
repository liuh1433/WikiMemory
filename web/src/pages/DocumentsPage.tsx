import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowUpRight,
  ChevronRight,
  Clock3,
  FileSearch,
  Filter,
  KeyRound,
  Loader2,
  Upload,
  X,
} from 'lucide-react'
import { errorMessage, getPage } from '../api'
import type { ClaimDetail, PageDetail } from '../api'
import { SourcePageModal } from '../components/SourcePageModal'
import { StatusBadge } from '../components/StatusBadge'
import type { DocClaim, DocKind, DocStatus, Document } from '../data/mock'

interface DocumentsPageProps {
  documents: Document[]
  search: string
  onUpload: () => void
  loading: boolean
  error: string | null
  connected: boolean
  onConnect: () => void
}

type KindFilter = 'all' | 'markdown' | 'text'

const statusFilters: { id: 'all' | DocStatus; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'compiled', label: '已编译' },
  { id: 'compiling', label: '编译中' },
  { id: 'review', label: '待审核' },
  { id: 'failed', label: '失败' },
]

function fileLabel(kind: DocKind) {
  if (kind === 'pdf') return 'PDF'
  if (kind === 'docx') return 'DOC'
  if (kind === 'text') return 'TXT'
  return 'MD'
}

function breadthLabel(doc: Document) {
  if (doc.pages > 0) return `${doc.pages} 页`
  return `${doc.spanCount ?? 0} 个证据块`
}

function claimToDocClaim(claim: ClaimDetail): DocClaim {
  const firstEvidence = claim.evidence[0]
  return {
    id: claim.id,
    text: claim.text,
    source: firstEvidence?.source.filename ?? '来源文档',
    locator: firstEvidence ? `span ${firstEvidence.span.ordinal}` : '无证据',
    confidence: claim.confidence,
  }
}

export function DocumentsPage({
  documents,
  search,
  onUpload,
  loading,
  error,
  connected,
  onConnect,
}: DocumentsPageProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | DocStatus>('all')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null)
  const [pageDetail, setPageDetail] = useState<PageDetail | null>(null)
  const [pageLoading, setPageLoading] = useState(false)
  const [pageError, setPageError] = useState<string | null>(null)
  const [sourcePageId, setSourcePageId] = useState<string | null>(null)
  const detailRequest = useRef(0)

  const counts = useMemo(
    () => ({
      all: documents.length,
      compiled: documents.filter((doc) => doc.status === 'compiled').length,
      compiling: documents.filter((doc) => doc.status === 'compiling').length,
      review: documents.filter((doc) => doc.status === 'review').length,
      failed: documents.filter((doc) => doc.status === 'failed').length,
    }),
    [documents],
  )

  const filtered = documents.filter((doc) => {
    const matchesStatus = statusFilter === 'all' || doc.status === statusFilter
    const matchesKind = kindFilter === 'all' || doc.kind === kindFilter
    const query = search.trim().toLowerCase()
    const matchesSearch =
      !query ||
      `${doc.title} ${doc.source} ${doc.excerpt}`.toLowerCase().includes(query)
    return matchesStatus && matchesKind && matchesSearch
  })

  const keyClaims = pageDetail
    ? pageDetail.claims.slice(0, 3).map(claimToDocClaim)
    : selectedDoc?.keyClaims ?? []

  const closeDrawer = () => {
    detailRequest.current += 1
    setSelectedDoc(null)
    setPageDetail(null)
    setPageError(null)
    setPageLoading(false)
  }

  const openDocument = async (doc: Document) => {
    const request = detailRequest.current + 1
    detailRequest.current = request
    setSelectedDoc(doc)
    setPageDetail(null)
    setPageError(null)
    setPageLoading(false)

    const pageId = doc.generatedPageIds[0]
    if (!pageId) return

    setPageLoading(true)
    try {
      const detail = await getPage(pageId)
      if (detailRequest.current === request) {
        setPageDetail(detail)
      }
    } catch (cause) {
      if (detailRequest.current === request) {
        setPageError(errorMessage(cause))
      }
    } finally {
      if (detailRequest.current === request) {
        setPageLoading(false)
      }
    }
  }

  const openSourcePage = () => {
    if (!selectedDoc?.generatedPageIds[0]) return
    const pageId = selectedDoc.generatedPageIds[0]
    closeDrawer()
    setSourcePageId(pageId)
  }

  useEffect(() => {
    if (!selectedDoc) return
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectedDoc])

  const hasDocuments = documents.length > 0
  const emptyCopy = loading
    ? { title: '正在加载来源', detail: '正在读取文档、Claim 与来源页。' }
    : hasDocuments
      ? { title: '没有匹配的文档', detail: '尝试换一个关键词，或清除当前筛选条件。' }
      : { title: '还没有来源文档', detail: '上传 Markdown 或 TXT 文档，生成带证据的来源摘要页。' }

  return (
    <div className="page documents-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">SOURCE LIBRARY</div>
          <h1>文档库</h1>
          <p>原始资料按内容哈希版本化；上传后自动解析、抽取 Claim 并生成来源摘要页。</p>
        </div>
        <button type="button" className="primary-button" onClick={onUpload}>
          <Upload size={16} />
          上传文档
        </button>
      </div>

      {error ? (
        <div className="connection-banner error">
          <span>{error}</span>
          <button type="button" className="text-button" onClick={onConnect}>
            <KeyRound size={14} />
            连接设置
          </button>
        </div>
      ) : !connected ? (
        <div className="connection-banner">
          <span>尚未连接后端，输入 API Key 后加载文档。</span>
          <button type="button" className="text-button" onClick={onConnect}>
            <KeyRound size={14} />
            连接设置
          </button>
        </div>
      ) : null}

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
          <span>{documents[0] ? `最近更新 ${documents[0].updatedAt}` : '暂无更新'}</span>
        </div>
      </div>

      <section className="panel documents-panel">
        <div className="doc-toolbar">
          <div className="segmented-tabs" role="tablist" aria-label="按状态筛选">
            {statusFilters.map((item) => (
              <button
                type="button"
                key={item.id}
                role="tab"
                aria-selected={statusFilter === item.id}
                className={`segment ${statusFilter === item.id ? 'active' : ''}`}
                onClick={() => setStatusFilter(item.id)}
              >
                {item.label}
                <span>{counts[item.id]}</span>
              </button>
            ))}
          </div>

          <div className="toolbar-right">
            <label className="select-control">
              <Filter size={14} />
              <select
                value={kindFilter}
                onChange={(event) => setKindFilter(event.target.value as KindFilter)}
                aria-label="按文件类型筛选"
              >
                <option value="all">全部类型</option>
                <option value="markdown">Markdown</option>
                <option value="text">TXT</option>
              </select>
            </label>
            <span className="result-count">{filtered.length} 个结果</span>
          </div>
        </div>

        <div className="doc-table">
          <div className="doc-table-head">
            <span>文档</span>
            <span>状态</span>
            <span>Claim</span>
            <span>来源页</span>
            <span>更新时间</span>
            <span />
          </div>

          {filtered.length > 0 ? (
            filtered.map((doc) => (
              <button
                type="button"
                className="doc-row"
                key={doc.id}
                onClick={() => void openDocument(doc)}
              >
                <span className="doc-identity">
                  <span className={`file-tile ${doc.kind}`}>
                    {fileLabel(doc.kind)}
                  </span>
                  <span className="doc-title-wrap">
                    <span className="doc-title">{doc.title}</span>
                    <span className="doc-meta">
                      {doc.source} · {breadthLabel(doc)} / {doc.size}
                    </span>
                  </span>
                </span>
                <span className="doc-status-cell">
                  <StatusBadge status={doc.status} />
                </span>
                <span className="doc-number">
                  {doc.claims.toLocaleString('zh-CN')}
                </span>
                <span className="doc-number">{doc.wikiPages}</span>
                <span className="doc-time">{doc.updatedAt}</span>
                <span className="doc-chevron">
                  <ChevronRight size={17} />
                </span>
              </button>
            ))
          ) : (
            <div className="empty-state">
              {loading ? <Loader2 size={28} className="spin" /> : <FileSearch size={30} />}
              <strong>{emptyCopy.title}</strong>
              <span>{emptyCopy.detail}</span>
            </div>
          )}
        </div>

        <div className="table-footnote">
          <span>所有来源均可回溯到原始文档</span>
          <span>当前支持：Markdown、TXT</span>
        </div>
      </section>

      {selectedDoc
        ? createPortal(
            <div
              className="drawer-backdrop"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) closeDrawer()
              }}
            >
              <aside className="document-drawer" aria-label="文档详情">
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
              <button
                type="button"
                className="icon-button light"
                aria-label="关闭文档详情"
                onClick={closeDrawer}
              >
                <X size={18} />
              </button>
            </div>

            <div className="drawer-meta">
              <StatusBadge status={selectedDoc.status} />
              <span>{selectedDoc.source}</span>
              <span>{breadthLabel(selectedDoc)}</span>
              <span>{selectedDoc.size}</span>
            </div>

            <p className="drawer-excerpt">{selectedDoc.excerpt}</p>

            <div className="drawer-section">
              <div className="drawer-section-head">
                <h3>编译链路</h3>
                <span>{selectedDoc.stages.length} 个阶段</span>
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
                <span>{selectedDoc.claims} 条</span>
              </div>
              {pageLoading ? (
                <div className="drawer-inline-state">
                  <Loader2 size={14} className="spin" />
                  <span>正在加载 Claim...</span>
                </div>
              ) : pageError ? (
                <div className="connection-error">{pageError}</div>
              ) : keyClaims.length > 0 ? (
                <div className="drawer-claim-list">
                  {keyClaims.map((claim) => (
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
              ) : (
                <div className="drawer-inline-state">尚未生成 Claim</div>
              )}
            </div>

            <div className="drawer-section">
              <div className="drawer-section-head">
                <h3>来源摘要页</h3>
                <span>{selectedDoc.generatedPageIds.length} 个</span>
              </div>
              {selectedDoc.generatedPageIds.length > 0 ? (
                <div className="generated-pages">
                  <button
                    type="button"
                    className="generated-page"
                    onClick={openSourcePage}
                  >
                    <span>{pageDetail?.title ?? '来源摘要页'}</span>
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              ) : (
                <div className="drawer-inline-state">
                  {selectedDoc.status === 'failed' ? '解析失败，未生成来源页' : '等待 Worker 生成来源页'}
                </div>
              )}
            </div>

            <div className="drawer-footer">
              <span>来源页中的每条 Claim 都绑定了原文证据。</span>
              <button
                type="button"
                className="primary-button"
                onClick={openSourcePage}
                disabled={selectedDoc.generatedPageIds.length === 0}
              >
                查看来源摘要页
                <ArrowUpRight size={15} />
              </button>
            </div>
              </aside>
            </div>,
            document.body,
          )
        : null}

      {sourcePageId ? (
        <SourcePageModal pageId={sourcePageId} onClose={() => setSourcePageId(null)} />
      ) : null}
    </div>
  )
}
