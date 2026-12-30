import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Loader2,
} from 'lucide-react'

type KnownStatus =
  | 'compiled'
  | 'compiling'
  | 'review'
  | 'failed'
  | 'published'
  | 'contested'
  | 'draft'

const statusCopy: Record<KnownStatus, string> = {
  compiled: '已编译',
  compiling: '编译中',
  review: '待审核',
  failed: '失败',
  published: '已发布',
  contested: '有冲突',
  draft: '草稿',
}

interface StatusBadgeProps {
  status: KnownStatus
  subtle?: boolean
}

export function StatusBadge({ status, subtle = false }: StatusBadgeProps) {
  let icon = <CheckCircle2 size={13} />
  if (status === 'compiling') {
    icon = <Loader2 size={13} className="spin" />
  }
  if (status === 'review' || status === 'contested' || status === 'failed') {
    icon = <AlertTriangle size={13} />
  }
  if (status === 'draft') {
    icon = <CircleDot size={13} />
  }

  return (
    <span className={`status-badge status-${status} ${subtle ? 'subtle' : ''}`}>
      {icon}
      {statusCopy[status]}
    </span>
  )
}
