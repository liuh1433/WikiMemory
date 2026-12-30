import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  GitCompareArrows,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import type { ReviewItem } from '../data/mock'
import { CountUp } from '../components/OverviewMotion'

interface ReviewPageProps {
  items: ReviewItem[]
  onResolve: (itemId: string, resolution: string) => void
  onOpenWiki: (pageId: string) => void
}

export function ReviewPage({
  items,
  onResolve,
  onOpenWiki,
}: ReviewPageProps) {
  const pending = items.filter((item) => item.state === 'pending')
  const resolved = items.filter((item) => item.state === 'resolved')

  return (
    <div className="page review-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">HUMAN IN THE LOOP</div>
          <h1>审核台</h1>
          <p>保留冲突双方、查看证据、再决定当前页面应展示什么。</p>
        </div>
        <div className="review-summary">
          <div>
            <span>待处理</span>
            <strong><CountUp value={pending.length} /></strong>
          </div>
          <div>
            <span>已处理</span>
            <strong><CountUp value={resolved.length} /></strong>
          </div>
        </div>
      </div>

      {pending.length === 0 && resolved.length > 0 ? (
        <div className="resolved-banner">
          <ShieldCheck size={18} />
          <span>本轮冲突已处理完。Wiki 页面会按你的裁决重新编译。</span>
        </div>
      ) : null}

      <div className="conflict-list">
        {items.map((item) => {
          const isResolved = item.state === 'resolved'
          return (
            <article
              className={`conflict-card panel ${isResolved ? 'resolved' : ''}`}
              key={item.id}
            >
              <div className="conflict-head">
                <div className="conflict-heading">
                  <div className="conflict-kicker">
                    <span className={`severity-pill ${item.severity}`}>
                      <AlertTriangle size={12} />
                      {item.severity === 'high' ? '高优先级' : '中优先级'}
                    </span>
                    <span>冲突</span>
                    <button
                      type="button"
                      className="conflict-page-link"
                      onClick={() => onOpenWiki(item.pageId)}
                    >
                      {item.pageTitle}
                      <ArrowUpRight size={13} />
                    </button>
                  </div>
                  <h2>{item.title}</h2>
                  <p>{item.question}</p>
                </div>

                {isResolved ? (
                  <span className="resolved-pill">
                    <Check size={13} />
                    已处理
                  </span>
                ) : (
                  <span className="pending-pill">待判断</span>
                )}
              </div>

              <div className="conflict-compare">
                <div className="claim-panel old">
                  <div className="claim-panel-head">
                    <span className="claim-side-label">旧结论</span>
                    <span>{item.older.date}</span>
                  </div>
                  <p>{item.older.text}</p>
                  <div className="claim-source">
                    {item.older.source} · {item.older.locator}
                  </div>
                </div>

                <div className="compare-divider">
                  <span>
                    <GitCompareArrows size={16} />
                  </span>
                </div>

                <div className="claim-panel new">
                  <div className="claim-panel-head">
                    <span className="claim-side-label">新证据</span>
                    <span>{item.newer.date}</span>
                  </div>
                  <p>{item.newer.text}</p>
                  <div className="claim-source">
                    {item.newer.source} · {item.newer.locator}
                  </div>
                </div>
              </div>

              <div className="conflict-note">
                <Sparkles size={15} />
                <span>{item.note}</span>
              </div>

              {isResolved ? (
                <div className="resolution-row">
                  <span>你的裁决：{item.resolution}</span>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => onOpenWiki(item.pageId)}
                  >
                    查看页面
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              ) : (
                <div className="conflict-actions">
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => onResolve(item.id, '采用新结论')}
                  >
                    <Check size={15} />
                    采用新结论
                  </button>
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => onResolve(item.id, '保留旧结论')}
                  >
                    保留旧结论
                  </button>
                  <button
                    type="button"
                    className="text-button subtle"
                    onClick={() => onResolve(item.id, '标记待确认')}
                  >
                    标记待确认
                  </button>
                </div>
              )}
            </article>
          )
        })}
      </div>

      <div className="review-footnote">
        <AlertTriangle size={14} />
        <span>裁决会记录为事件，并触发受影响页面重新编译。</span>
      </div>
    </div>
  )
}
