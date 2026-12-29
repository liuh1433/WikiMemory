import { useEffect, useRef } from 'react'
import { Bell, Search, Upload } from 'lucide-react'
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
      <div className="breadcrumb">
        <span>AI 研究库</span>
        <span className="breadcrumb-slash">/</span>
        <strong>{labels[view]}</strong>
      </div>

      <div className="topbar-actions">
        <div className="search-box">
          <Search size={16} />
          <input
            ref={inputRef}
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onSearchSubmit()
            }}
            placeholder="搜索文档、页面或 Claim..."
            aria-label="搜索文档、页面或 Claim"
          />
          <kbd>Ctrl K</kbd>
        </div>

        <span className="mock-pill">M0 · WIREFRAME</span>

        <button
          type="button"
          className="icon-button"
          aria-label="通知"
          title="演示模式：通知中心尚未接入"
        >
          <Bell size={17} />
          <span className="notification-dot" />
        </button>

        <button type="button" className="primary-button compact" onClick={onUpload}>
          <Upload size={15} />
          上传文档
        </button>
      </div>
    </header>
  )
}
