import type { ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Clock3,
  FileText,
  Layers3,
  LoaderCircle,
  Quote,
} from 'lucide-react'
import { DotWave } from '../components/DotWave'
import { CountUp, PressureWord } from '../components/OverviewMotion'
import { StatusBadge } from '../components/StatusBadge'
import type { Document, ViewKey } from '../data/mock'

interface OverviewPageProps {
  documents: Document[]
  loading: boolean
  error: string | null
  connected: boolean
  onNavigate: (view: ViewKey) => void
  onConnect: () => void
}

function MetricCard({
  label,
  value,
  icon,
  detail,
}: {
  label: string
  value: number
  icon: ReactNode
  detail: string
}) {
  return (
    <article className="dash-metric">
      <div className="metric-face">
        <div className="dash-metric-top">
          <span className="dash-metric-icon">{icon}</span>
          <span>{label}</span>
        </div>
        <strong className="dash-metric-value"><CountUp value={value} /></strong>
      </div>
      <span className="dash-metric-detail">{detail}</span>
    </article>
  )
}

export function OverviewPage({
  documents,
  loading,
  error,
  connected,
  onNavigate,
  onConnect,
}: OverviewPageProps) {
  const totalClaims = documents.reduce((sum, document) => sum + document.claims, 0)
  const totalPages = documents.reduce((sum, document) => sum + document.wikiPages, 0)
  const processingCount = documents.filter((document) => document.status === 'compiling').length
  const failedCount = documents.filter((document) => document.status === 'failed').length
  const parsedCount = documents.filter((document) => (document.spanCount ?? 0) > 0).length
  const claimedCount = documents.filter((document) => document.claims > 0).length
  const pageCount = documents.filter((document) => document.wikiPages > 0).length
  const recentDocuments = documents.slice(0, 5)

  const pipeline = [
    { label: '文档解析', done: parsedCount, total: documents.length, icon: <FileText size={16} /> },
    { label: 'Claim 抽取', done: claimedCount, total: documents.length, icon: <Quote size={16} /> },
    { label: '来源页', done: pageCount, total: documents.length, icon: <BookOpen size={16} /> },
  ]

  return (
    <div className="page dashboard-page">
      <header className="dash-header">
        <div>
          <h1><span>总</span><span>览</span></h1>
        </div>
        <div className="dash-header-actions">
          <span className={`dash-connection ${connected ? 'is-connected' : ''}`}>
            <i />
            {connected ? '已连接' : '未连接'}
          </span>
        </div>
      </header>

      {!connected ? (
        <section className="dash-connect-card">
          <div className="dash-connect-mark"><Layers3 size={19} /></div>
          <div className="dash-connect-copy">
            <strong>连接知识库</strong>
            <span>连接 API 后查看文档和编译数据</span>
          </div>
          <button type="button" onClick={onConnect}>连接 <ArrowRight size={15} /></button>
        </section>
      ) : null}

      {error ? (
        <div className="dash-error" role="status">
          <span>{error}</span>
          <button type="button" onClick={onConnect}>连接设置</button>
        </div>
      ) : null}

      <section className="dash-overview-card" aria-label="知识库概况">
        <DotWave />
        <div className="dash-overview-main">
          <div className="dash-overview-label"><span />知识库</div>
          <div className="dash-overview-count">
            {loading ? <span className="dash-loading-value"><LoaderCircle size={26} />加载中</span> : <CountUp value={documents.length} />}
            {!loading ? <span>份资料</span> : null}
          </div>
          <div className="dash-overview-bottom">
            <span>{totalClaims.toLocaleString('zh-CN')} 条 Claim</span>
            <i />
            <span>{totalPages.toLocaleString('zh-CN')} 个来源页</span>
          </div>
        </div>
        <PressureWord />
        <div className="dash-overview-side">
          <div className="dash-mini-title">摄入状态</div>
          <div className="dash-status-line">
            <span><i className="status-ready" />已完成</span>
            <strong>{documents.length - processingCount - failedCount}</strong>
          </div>
          <div className="dash-status-line">
            <span><i className="status-working" />处理中</span>
            <strong>{processingCount}</strong>
          </div>
          <div className="dash-status-line">
            <span><i className="status-failed" />失败</span>
            <strong>{failedCount}</strong>
          </div>
        </div>
      </section>

      <section className="dash-metrics-grid" aria-label="内容统计">
        <MetricCard label="文档" value={documents.length} icon={<FileText size={17} />} detail={`${parsedCount} 份已解析`} />
        <MetricCard label="Claim" value={totalClaims} icon={<Quote size={17} />} detail={`来自 ${claimedCount} 份文档`} />
        <MetricCard label="来源页" value={totalPages} icon={<BookOpen size={17} />} detail={`${documents.length - pageCount} 份未生成`} />
        <MetricCard label="处理中" value={processingCount} icon={<Clock3 size={17} />} detail={failedCount ? `${failedCount} 份失败` : processingCount ? '编译中' : connected ? '队列空闲' : '未连接'} />
      </section>

      <section className="dash-content-grid">
        <article className="dash-panel dash-recent-panel">
          <div className="dash-panel-header">
            <div>
              <span className="dash-panel-kicker">LIBRARY</span>
              <h2>最近文档</h2>
            </div>
            <button type="button" className="dash-text-link" onClick={() => onNavigate('documents')}>
              全部文档 <ArrowUpRight size={15} />
            </button>
          </div>

          {recentDocuments.length ? (
            <div className="dash-document-list">
              {recentDocuments.map((document) => (
                <button
                  type="button"
                  className="dash-document-row"
                  key={document.id}
                  onClick={() => onNavigate('documents')}
                >
                  <span className={`dash-file-icon file-${document.kind}`}><FileText size={17} /></span>
                  <span className="dash-document-copy">
                    <strong>{document.title}</strong>
                    <span>{document.source} <i /> {document.claims} 条 Claim</span>
                  </span>
                  <span className="dash-document-status">
                    <StatusBadge status={document.status} subtle />
                    <span>{document.updatedAt}</span>
                  </span>
                  <ArrowRight className="dash-row-arrow" size={15} />
                </button>
              ))}
            </div>
          ) : (
            <div className="dash-empty">
              <span className="dash-empty-icon"><FileText size={20} /></span>
              <strong>{loading ? '正在读取文档' : '还没有文档'}</strong>
              <span>{loading ? '文档列表更新后会显示在这里' : connected ? '上传一份资料开始' : '连接后显示文档列表'}</span>
            </div>
          )}
        </article>

        <article className="dash-panel dash-pipeline-panel">
          <div className="dash-panel-header">
            <div>
              <span className="dash-panel-kicker">PROCESSING</span>
              <h2>处理进度</h2>
            </div>
            <span className="dash-pipeline-icon"><Layers3 size={17} /></span>
          </div>
          <div className="dash-pipeline-list">
            {pipeline.map((stage, index) => {
              const ratio = stage.total ? Math.round((stage.done / stage.total) * 100) : 0
              return (
                <div className="dash-pipeline-row" key={stage.label}>
                  <span className={`dash-pipeline-stage-icon stage-${index}`}>{stage.icon}</span>
                  <div className="dash-pipeline-stage-main">
                    <div className="dash-pipeline-label">
                      <strong>{stage.label}</strong>
                      <span>{stage.done}<i>/</i>{stage.total}</span>
                    </div>
                    <div className="dash-progress-track"><i style={{ width: `${ratio}%` }} /></div>
                  </div>
                  {ratio === 100 && stage.total > 0 ? <Check className="dash-stage-check" size={15} /> : null}
                </div>
              )
            })}
          </div>
          <button type="button" className="dash-pipeline-footer" onClick={() => onNavigate('documents')}>
            <span>{processingCount ? `${processingCount} 个任务处理中` : '查看摄入记录'}</span>
            <ArrowUpRight size={15} />
          </button>
        </article>
      </section>
    </div>
  )
}
