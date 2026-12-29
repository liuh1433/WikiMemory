import { useEffect, useRef } from 'react'
import { Button, Glass, SearchField } from 'glisse'
import { Bell, Upload } from 'lucide-react'
import type { ViewKey } from '../data/mock'

interface TopbarProps {
  view: ViewKey
  search: string
  onSearchChange: (value: string) => void
  onSearchSubmit: () => void
  onUpload: () => void
}

const labels: Record<ViewKey, string> = {
  overview: '总览',
  documents: '文档库',
  wiki: 'Wiki',
  ask: '问答',
  review: '审核',
}

export function Topbar({
  view,
  search,
  onSearchChange,
  onSearchSubmit,
  onUpload,
}: TopbarProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  return (
    <header className="topbar">
      <Glass className="topbar-material" variant="regular" aria-hidden="true" />
      <div className="topbar-inner">
        <div className="breadcrumb">
          <span>AI 研究库</span>
          <span className="breadcrumb-slash">/</span>
          <strong>{labels[view]}</strong>
        </div>

        <div className="topbar-actions">
          <SearchField
            ref={inputRef}
            className="topbar-search"
            value={search}
            onValueChange={onSearchChange}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onSearchSubmit()
            }}
            placeholder="搜索文档、页面或 Claim..."
            aria-label="搜索文档、页面或 Claim"
            trailing={<kbd>Ctrl K</kbd>}
            size="lg"
          />

          <div className="notification-wrap">
            <Button icon={<Bell size={18} />} aria-label="通知" size="lg" />
            <span className="notification-dot" />
          </div>

          <Button
            variant="filled"
            icon={<Upload size={18} />}
            onClick={onUpload}
            size="lg"
          >
            上传文档
          </Button>
        </div>
      </div>
    </header>
  )
}
