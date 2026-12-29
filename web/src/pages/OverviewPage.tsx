import type { ReactNode } from 'react'
import { Button, Glass, Progress } from 'glisse'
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
  const compiling = documents.filter((doc) => doc.status === 'compiling').length
  const recentDocs = documents.slice(0, 4)

  const pipeline = [
    { label: '解析文档', value: `${documents.length}/${documents.length}`, width: '100%' },
    { label: '抽取 Claim', value: `${documents.length}/${documents.length}`, width: '100%' },
    {
      label: '编译页面',
      value: `${documents.filter((doc) => doc.status !== 'compiling').length}/${documents.length}`,
      width: `${(documents.filter((doc) => doc.status !== 'compiling').length / documents.length) * 100}%`,
    },
    {
      label: '建立索引',
      value: `${documents.filter((doc) => doc.status !== 'compiling').length}/${documents.length}`,
      width: `${(documents.filter((doc) => doc.status !== 'compiling').length / documents.length) * 100}%`,
    },
  ]

  return (
    <div className="page overview-page">
      <section className="hero-card" data-theme="dark">
        <div className="hero-backdrop" data-glisse-backdrop="" aria-hidden="true" />
        <Glass className="hero-material" variant="clear" aria-hidden="true" />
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
            <Button
              variant="filled"
              icon={<BookOpen size={18} />}
              onClick={() => onNavigate('wiki')}
              size="lg"
            >
              打开 Wiki
            </Button>
            <Button
              icon={<Upload size={18} />}
              onClick={onUpload}
              size="lg"
            >
              上传一份资料
            </Button>
          </div>
          <div className="hero-footnote">
            <span className="pulse-dot" />
            {compiling > 0 ? `${compiling} 个编译任务进行中` : '编译队列空闲'}
            <span className="hero-footnote-sep">·</span>
            最近更新 2 分钟前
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

      <Glass
        className="stats-grid"
        variant="regular"
        role="group"
        aria-label="核心指标"
      >
        <StatCard
          icon={<Layers3 size={18} />}
          label="资料"
          value={documents.length.toLocaleString('zh-CN')}
          delta="本周新增 3 份"
          kind="docs"
        />
        <StatCard
          icon={<Quote size={18} />}
          label="Claim"
          value={totalClaims.toLocaleString('zh-CN')}
          delta="本周新增 128 条"
          kind="claims"
        />
        <StatCard
          icon={<BookOpen size={18} />}
          label="Wiki 页面"
          value={totalPages.toLocaleString('zh-CN')}
          delta="本周新增 9 个"
          kind="pages"
        />
        <StatCard
          icon={<BadgeCheck size={18} />}
          label="引用支持率"
          value="96.8%"
          delta="人工抽检 · 2,016 条引用"
          kind="cited"
        />
      </Glass>

      <Glass className="overview-grid top-grid" variant="regular">
        <article className="panel graph-panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">KNOWLEDGE MAP</div>
              <h2>主题图谱</h2>
              <p>页面、实体与证据之间的连接；点击节点进入 Wiki。</p>
            </div>
            <Button size="sm" onClick={() => onNavigate('wiki')}>
              打开 Wiki
            </Button>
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
      </Glass>

      <Glass className="overview-grid bottom-grid" variant="regular">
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
            {recentDocs.map((doc) => (
              <button
                type="button"
                key={doc.id}
                className="recent-row"
                onClick={() => onNavigate('documents')}
              >
                <span className={`file-tile ${doc.kind}`}>
                  {doc.kind === 'pdf' ? 'PDF' : doc.kind === 'docx' ? 'DOC' : 'MD'}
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
            ))}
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
                  <Progress
                    aria-label={`${stage.label}进度`}
                    className="pipeline-progress"
                    value={Number.parseFloat(stage.width)}
                    max={100}
                  />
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
      </Glass>
    </div>
  )
}
