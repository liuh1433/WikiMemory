import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileText, Loader2, X } from 'lucide-react'
import { errorMessage, getPage } from '../api'
import type { PageDetail } from '../api'
import { formatRelativeTime } from '../data/live'

interface SourcePageModalProps {
  pageId: string
  onClose: () => void
}

function compactWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

export function SourcePageModal({ pageId, onClose }: SourcePageModalProps) {
  const [page, setPage] = useState<PageDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    getPage(pageId)
      .then((detail) => {
        if (!cancelled) setPage(detail)
      })
      .catch((cause) => {
        if (!cancelled) setError(errorMessage(cause))
      })

    return () => {
      cancelled = true
    }
  }, [pageId])

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const evidenceCount = page?.claims.reduce((total, claim) => total + claim.evidence.length, 0) ?? 0

  return createPortal(
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="upload-modal source-page-modal"
        role="dialog"
        aria-modal="true"
        aria-label="来源摘要页"
      >
        <div className="upload-head">
          <div>
            <div className="eyebrow">SOURCE PAGE</div>
            <h2>{page?.title ?? '来源摘要页'}</h2>
            <p>
              {page ? `${page.path} · 修订 v${page.current_revision}` : '正在加载来源摘要页'}
            </p>
          </div>
          <button
            type="button"
            className="icon-button light"
            aria-label="关闭来源摘要页"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="source-page-body">
          {error ? <div className="connection-error">{error}</div> : null}
          {!page && !error ? (
            <div className="source-page-loading">
              <Loader2 size={18} className="spin" />
              <span>正在加载来源摘要页...</span>
            </div>
          ) : null}

          {page ? (
            <>
              <div className="source-page-summary">
                <FileText size={17} />
                <span>
                  本页由 <strong>{page.claim_count}</strong> 条 Claim 与{' '}
                  <strong>{evidenceCount}</strong> 个证据引用生成。
                </span>
                <span className="meta-muted">更新于 {formatRelativeTime(page.updated_at)}</span>
              </div>

              {page.claims.length === 0 ? (
                <div className="source-page-empty">这份来源还没有抽取到 Claim。</div>
              ) : (
                <div className="source-page-claims">
                  {page.claims.map((claim, index) => (
                  <article className="source-page-claim" key={claim.id}>
                    <div className="source-page-claim-head">
                      <span>Claim {String(index + 1).padStart(2, '0')}</span>
                      <strong>{Math.round(claim.confidence * 100)}%</strong>
                    </div>
                    <p>{claim.text}</p>
                    {claim.evidence.map((evidence) => (
                      <div className="source-page-evidence" key={evidence.id}>
                        <span>
                          {evidence.source.filename} · span {evidence.span.ordinal}
                        </span>
                        <blockquote>
                          <q>{compactWhitespace(evidence.quote)}</q>
                        </blockquote>
                      </div>
                    ))}
                  </article>
                ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      </section>
    </div>,
    document.body,
  )
}
