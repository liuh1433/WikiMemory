import { useEffect, useRef } from 'react'
import { Bell, KeyRound, Search } from 'lucide-react'
import type { ViewKey } from '../data/mock'

interface TopbarProps {
  view: ViewKey
  search: string
  onSearchChange: (value: string) => void
  onSearchSubmit: () => void
  onOpenConnection: () => void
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
  onOpenConnection,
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

        <button
          type="button"
          className="icon-button"
          aria-label="连接设置"
          title="连接设置"
          onClick={onOpenConnection}
        >
          <KeyRound size={17} />
        </button>

        <button type="button" className="icon-button" aria-label="通知">
          <Bell size={17} />
          <span className="notification-dot" />
        </button>

      </div>
    </header>
  )
}
