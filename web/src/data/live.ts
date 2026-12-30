import type { DocumentSummary } from '../api'
import type { DocKind, DocStatus, Document, PipelineStage } from './mock'

export function kindFromFilename(filename: string): DocKind {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.pdf')) return 'pdf'
  if (lower.endsWith('.docx')) return 'docx'
  if (lower.endsWith('.txt')) return 'text'
  return 'markdown'
}

export function formatKindLabel(kind: DocKind): string {
  if (kind === 'pdf') return 'PDF'
  if (kind === 'docx') return 'DOCX'
  if (kind === 'text') return 'TXT'
  return 'Markdown'
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

export function formatRelativeTime(iso: string): string {
  const timestamp = new Date(iso).getTime()
  if (!Number.isFinite(timestamp)) return ''

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000))
  if (diffSeconds < 60) return '刚刚'

  const minutes = Math.floor(diffSeconds / 60)
  if (minutes < 60) return `${minutes} 分钟前`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时前`

  const days = Math.floor(hours / 24)
  if (days < 30) return `${days} 天前`

  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(timestamp))
}

function documentStatus(summary: DocumentSummary): DocStatus {
  if (summary.parse_status === 'failed' || summary.latest_job?.status === 'failed') {
    return 'failed'
  }
  if (summary.parse_status === 'parsed') {
    return 'compiled'
  }
  if (summary.latest_job?.status === 'needs_review') {
    return 'review'
  }
  return 'compiling'
}

function buildStages(summary: DocumentSummary, status: DocStatus): PipelineStage[] {
  const parseState: PipelineStage['state'] =
    status === 'failed' ? 'failed' : summary.span_count > 0 ? 'done' : 'active'
  const claimState: PipelineStage['state'] =
    summary.claim_count > 0 ? 'done' : parseState === 'done' && status === 'compiling' ? 'active' : 'pending'
  const pageState: PipelineStage['state'] =
    summary.summary_page ? 'done' : claimState === 'done' && status === 'compiling' ? 'active' : 'pending'

  return [
    { label: '解析', state: status === 'compiled' ? 'done' : parseState, detail: `${summary.span_count} 个证据块` },
    { label: '抽取', state: status === 'compiled' ? 'done' : claimState, detail: `${summary.claim_count} 条 Claim` },
    {
      label: '编译',
      state: status === 'compiled' ? 'done' : pageState,
      detail: summary.summary_page ? '1 个来源页' : '等待生成',
    },
  ]
}

function summaryExcerpt(summary: DocumentSummary, status: DocStatus): string {
  if (status === 'failed') {
    return summary.latest_job?.last_error
      ? `解析失败：${summary.latest_job.last_error}`
      : '解析失败，请检查原始文件。'
  }
  if (status === 'compiled') {
    return `已生成来源摘要页，包含 ${summary.span_count} 个证据块与 ${summary.claim_count} 条 Claim。`
  }
  if (summary.span_count > 0) {
    return 'Worker 正在处理文档，完成后会更新来源摘要页。'
  }
  return '文档已进入队列，等待解析与 Claim 抽取。'
}

export function documentFromSummary(summary: DocumentSummary): Document {
  const kind = kindFromFilename(summary.filename)
  const status = documentStatus(summary)
  return {
    id: summary.id,
    title: summary.filename,
    kind,
    size: formatBytes(summary.byte_size),
    pages: summary.page_count ?? 0,
    spanCount: summary.span_count,
    claims: summary.claim_count,
    wikiPages: summary.summary_page ? 1 : 0,
    status,
    updatedAt: formatRelativeTime(summary.updated_at),
    source: formatKindLabel(kind),
    excerpt: summaryExcerpt(summary, status),
    stages: buildStages(summary, status),
    keyClaims: [],
    generatedPageIds: summary.summary_page ? [summary.summary_page.id] : [],
  }
}
