import { Fragment } from 'react'
import { useSelectionTrack } from './useSelectionTrack'
import {
  BookOpen,
  Settings2,
  Files,
  LayoutDashboard,
  MessageSquare,
  ShieldAlert,
  Database,
} from 'lucide-react'
import type { ViewKey } from '../data/mock'

interface SidebarProps {
  view: ViewKey
  onNavigate: (view: ViewKey) => void
  documentCount: number
  pendingReviews: number
  compilingCount: number
  onConnect: () => void
  connected: boolean
}

const navItems: {
  id: ViewKey
  group?: string
  label: string
  icon: typeof LayoutDashboard
}[] = [
  { id: 'overview', group: '工作台', label: '总览', icon: LayoutDashboard },
  { id: 'documents', label: '文档库', icon: Files },
  { id: 'wiki', group: '知识', label: 'Wiki', icon: BookOpen },
  { id: 'ask', label: '问答', icon: MessageSquare },
  { id: 'review', group: '管理', label: '审核', icon: ShieldAlert },
]

export function Sidebar({
  view,
  onNavigate,
  documentCount,
  pendingReviews,
  compilingCount,
  connected,
  onConnect,
}: SidebarProps) {
  const track = useSelectionTrack<HTMLElement>(view)
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <span>W</span>
          <span className="brand-mark-dot" />
        </div>
        <div className="brand-copy">
          <div className="brand-name">WikiMemory</div>
        </div>
      </div>

      <div className="workspace-switch">
        <span className="workspace-avatar">AI</span>
        <span className="workspace-copy">
          <span className="workspace-title">AI 研究库</span>
          <span className="workspace-meta">个人空间</span>
        </span>
      </div>

      <nav ref={track} className="nav-list selection-track" aria-label="主导航">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = view === item.id
          const count =
            item.id === 'documents'
              ? documentCount
              : item.id === 'review'
                ? pendingReviews
                : null

          return (
            <Fragment key={item.id}>
              {item.group && <div className="sidebar-section-label">{item.group}</div>}
              <button
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                title={item.label}
                onClick={() => onNavigate(item.id)}
              >
                <Icon size={20} strokeWidth={1.8} />
                <span className="nav-label">{item.label}</span>
                {count ? <span className="nav-count">{count}</span> : null}
              </button>
            </Fragment>
          )
        })}
      </nav>

      <div className="sidebar-spacer" />

      <button type="button" className="sidebar-connection" onClick={onConnect} aria-label="连接设置">
        <Database size={20} strokeWidth={1.8} />
        <span>{connected ? (compilingCount ? `${compilingCount} 个任务进行中` : '已连接') : '未连接'}</span>
        <Settings2 size={16} />
      </button>

      <div className="profile">
        <div className="profile-avatar">LS</div>
        <div className="profile-copy">
          <div className="profile-name">林深</div>
          <div className="profile-role">个人开发者</div>
        </div>
      </div>
    </aside>
  )
}
