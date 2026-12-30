import type { ReactNode } from 'react'
import {
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  ChevronRight,
  Clock3,
  FileText,
  Layers3,
  Quote,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import { KnowledgeGraph } from '../components/KnowledgeGraph'
import { StatusBadge } from '../components/StatusBadge'
import type { Document, ReviewItem, ViewKey } from '../data/mock'

interface OverviewPageProps {
  documents: Document[]
  reviewItems: ReviewItem[]
  onNavigate: (view: ViewKey) => void
  onUpload: () => void
  onOpenWiki: (pageId: string) => void
}

const sparkPoints: Record<string, string> = {
  docs: '0,21 12,17 24,18 36,9 48,12 60,4 72,7 84,2',
  claims: '0,22 12,20 24,14 36,16 48,11 60,8 72,6 84,1',
  pages: '0,19 12,20 24,15 36,16 48,10 60,11 72,4 84,3',
  cited: '0,20 12,19 24,19 36,14 48,15 60,10 72,7 84,4',
}

function Sparkline({ kind }: { kind: keyof typeof sparkPoints }) {
  return (
    <svg className="sparkline" viewBox="0 0 84 28" aria-hidden="true">
      <polyline points={sparkPoints[kind]} fill="none" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  )
}

function StatCard({
  icon,
  label,
  value,
  delta,
  kind,
}: {
  icon: ReactNode
  label: string
  value: string
  delta: string
  kind: keyof typeof sparkPoints
}) {
  return (
    <article className="stat-card">
      <div className="stat-top">
        <span className="stat-icon">{icon}</span>
        <span className="stat-label">{label}</span>
        <Sparkline kind={kind} />
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-delta">{delta}</div>
    </article>
  )
}

export function OverviewPage({
  documents,
  reviewItems,
  onNavigate,
  onUpload,
  onOpenWiki,
}: OverviewPageProps) {
  const totalClaims = documents.reduce((sum, doc) => sum + doc.claims, 0)
  const totalPages = documents.reduce((sum, doc) => sum + doc.wikiPages, 0)
  const pendingReviews = reviewItems.filter((item) => item.state === 'pending')
  const compiled = documents.filter((doc) => doc.status === 'compiled').length
  const compiling = documents.filter((doc) => doc.status === 'compiling').length
  const recentDocs = documents.slice(0, 4)
  const latestUpdated = documents[0]?.updatedAt ?? '暂无更新'

  const ratio = (done: number) => {
    if (documents.length === 0) return { value: '0/0', width: '0%' }
    return {
      value: `${done}/${documents.length}`,
      width: `${(done / documents.length) * 100}%`,
    }
  }
  const parsed = documents.filter((doc) => (doc.spanCount ?? 0) > 0).length
  const claimed = documents.filter((doc) => doc.claims > 0).length
  const compiledPages = documents.filter((doc) => doc.wikiPages > 0).length
  const parsedRatio = ratio(parsed)
  const claimRatio = ratio(claimed)
  const pageRatio = ratio(compiledPages)

  const pipeline = [
    { label: '解析文档', ...parsedRatio },
    { label: '抽取 Claim', ...claimRatio },
    { label: '生成来源页', ...pageRatio },
  ]

  return (
    <div className="page overview-page">
      <section className="hero-card">
        <div className="hero-copy">
          <div className="hero-kicker">
            <span className="kicker-dot" />
            COMPILED KNOWLEDGE
          </div>
          <h1>
            让文档长成一座
            <br />
            <span>可追溯的 Wiki。</span>
          </h1>
          <p>
            上传资料后自动抽取 Claim、生成互链页面，
            <br className="desktop-only" />
            每个关键结论都能回到原文证据。
          </p>
          <div className="hero-actions">
            <button type="button" className="lime-button" onClick={() => onNavigate('wiki')}>
              <BookOpen size={16} />
              打开 Wiki
              <ArrowUpRight size={15} />
            </button>
            <button type="button" className="glass-button" onClick={onUpload}>
              <Upload size={15} />
              上传一份资料
            </button>
          </div>
          <div className="hero-footnote">
            <span className="pulse-dot" />
            {compiling > 0 ? `${compiling} 个编译任务进行中` : '编译队列空闲'}
            <span className="hero-footnote-sep">·</span>
            最近更新 {latestUpdated}
          </div>
        </div>

        <div className="compile-stack" aria-label="知识编译流程">
          <div className="stack-chip raw">
            <div className="stack-icon">
              <FileText size={17} />
            </div>
            <div>
              <div className="stack-label">Raw sources</div>
              <div className="stack-meta">不可变原始资料</div>
            </div>
            <span className="stack-value">{documents.length}</span>
          </div>
          <div className="stack-connector">
            <span />
            <span>ingest</span>
            <span />
          </div>
          <div className="stack-chip claims">
            <div className="stack-icon">
              <Quote size={17} />
            </div>
            <div>
              <div className="stack-label">Claims + evidence</div>
              <div className="stack-meta">可核验的原子事实</div>
            </div>
            <span className="stack-value">{totalClaims.toLocaleString('zh-CN')}</span>
          </div>
          <div className="stack-connector">
            <span />
            <span>compile</span>
            <span />
          </div>
          <div className="stack-chip wiki">
            <div className="stack-icon">
              <BookOpen size={17} />
            </div>
            <div>
              <div className="stack-label">Wiki pages</div>
              <div className="stack-meta">可重建的编译视图</div>
            </div>
            <span className="stack-value">{totalPages}</span>
          </div>
        </div>
      </section>

      <section className="stats-grid" aria-label="核心指标">
        <StatCard
          icon={<Layers3 size={18} />}
          label="资料"
          value={documents.length.toLocaleString('zh-CN')}
          delta={`${compiled} 份已编译`}
          kind="docs"
        />
        <StatCard
          icon={<Quote size={18} />}
          label="Claim"
          value={totalClaims.toLocaleString('zh-CN')}
          delta="均绑定原文证据"
          kind="claims"
        />
        <StatCard
          icon={<BookOpen size={18} />}
          label="来源页"
          value={totalPages.toLocaleString('zh-CN')}
          delta="由 Claim 编译生成"
          kind="pages"
        />
        <StatCard
          icon={<BadgeCheck size={18} />}
          label="证据绑定率"
          value={totalClaims > 0 ? '100%' : '—'}
          delta="每条 Claim 至少一个证据"
          kind="cited"
        />
      </section>

      <section className="overview-grid top-grid">
        <article className="panel graph-panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">KNOWLEDGE MAP</div>
              <h2>主题图谱</h2>
              <p>页面、实体与证据之间的连接；点击节点进入 Wiki。</p>
            </div>
            <button type="button" className="ghost-button" onClick={() => onNavigate('wiki')}>
              打开 Wiki
              <ArrowUpRight size={14} />
            </button>
          </div>
          <KnowledgeGraph activeId="llm-wiki" onSelect={onOpenWiki} />
          <div className="graph-legend">
            <span><i className="legend-dot concept" />概念</span>
            <span><i className="legend-dot entity" />实体</span>
            <span><i className="legend-dot comparison" />对比</span>
            <span><i className="legend-dot system" />系统对象</span>
          </div>
        </article>

        <article className="panel review-panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">REVIEW QUEUE</div>
              <h2>需要你判断</h2>
            </div>
            {pendingReviews.length > 0 ? (
              <span className="count-bubble">{pendingReviews.length}</span>
            ) : null}
          </div>

          {pendingReviews.length > 0 ? (
            <div className="review-list">
              {pendingReviews.slice(0, 2).map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className="review-preview"
                  onClick={() => onNavigate('review')}
                >
                  <span className={`severity-dot ${item.severity}`} />
                  <span className="review-preview-copy">
                    <span className="review-preview-kicker">
                      {item.pageTitle}
                    </span>
                    <span className="review-preview-title">{item.title}</span>
                    <span className="review-preview-note">{item.note}</span>
                  </span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-review">
              <ShieldCheck size={28} />
              <strong>审核队列已清空</strong>
              <span>所有冲突都已人工裁决。</span>
            </div>
          )}

          <button type="button" className="panel-link" onClick={() => onNavigate('review')}>
            进入审核台
            <ArrowUpRight size={14} />
          </button>
        </article>
      </section>

      <section className="overview-grid bottom-grid">
        <article className="panel recent-panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">RECENTLY COMPILED</div>
              <h2>最近编译</h2>
            </div>
            <button type="button" className="text-button" onClick={() => onNavigate('documents')}>
              全部文档
              <ArrowUpRight size={14} />
            </button>
          </div>

          <div className="recent-list">
            {recentDocs.length > 0 ? (
              recentDocs.map((doc) => (
                <button
                  type="button"
                  key={doc.id}
                  className="recent-row"
                  onClick={() => onNavigate('documents')}
                >
                  <span className={`file-tile ${doc.kind}`}>
                    {doc.kind === 'pdf'
                      ? 'PDF'
                      : doc.kind === 'docx'
                        ? 'DOC'
                        : doc.kind === 'text'
                          ? 'TXT'
                          : 'MD'}
                  </span>
                  <span className="recent-main">
                    <span className="recent-title">{doc.title}</span>
                    <span className="recent-meta">
                      {doc.source} · {doc.claims.toLocaleString('zh-CN')} 条 Claim
                    </span>
                  </span>
                  <span className="recent-side">
                    <StatusBadge status={doc.status} subtle />
                    <span className="recent-time">
                      <Clock3 size={12} />
                      {doc.updatedAt}
                    </span>
                  </span>
                </button>
              ))
            ) : (
              <div className="empty-state">
                <FileText size={28} />
                <strong>还没有来源文档</strong>
                <span>上传 Markdown 或 TXT 文件后，这里会出现最近编译记录。</span>
              </div>
            )}
          </div>
        </article>

        <article className="panel pipeline-panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">COMPILER PIPELINE</div>
              <h2>编译管线</h2>
            </div>
            <Sparkles size={18} className="panel-sparkle" />
          </div>

          <div className="pipeline-list">
            {pipeline.map((stage, index) => (
              <div className="pipeline-row" key={stage.label}>
                <div className="pipeline-number">{String(index + 1).padStart(2, '0')}</div>
                <div className="pipeline-main">
                  <div className="pipeline-label-line">
                    <span>{stage.label}</span>
                    <strong>{stage.value}</strong>
                  </div>
                  <div className="progress-track">
                    <span style={{ width: stage.width }} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pipeline-footer">
            <span className="pipeline-footer-icon">
              <Layers3 size={14} />
            </span>
            <span>页面变更只重编译受影响的部分，原始证据保持不变。</span>
          </div>
        </article>
      </section>
    </div>
  )
}
