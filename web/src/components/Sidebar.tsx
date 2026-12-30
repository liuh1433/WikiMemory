import {
  BookOpen,
  ChevronDown,
  Files,
  LayoutDashboard,
  MessageSquare,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import type { ViewKey } from '../data/mock'

interface SidebarProps {
  view: ViewKey
  onNavigate: (view: ViewKey) => void
  documentCount: number
  pendingReviews: number
  compilingCount: number
  connected: boolean
}

const navItems: {
  id: ViewKey
  label: string
  icon: typeof LayoutDashboard
}[] = [
  { id: 'overview', label: '总览', icon: LayoutDashboard },
  { id: 'documents', label: '文档', icon: Files },
  { id: 'wiki', label: 'Wiki', icon: BookOpen },
  { id: 'ask', label: '问答', icon: MessageSquare },
  { id: 'review', label: '审核', icon: ShieldAlert },
]

export function Sidebar({
  view,
  onNavigate,
  documentCount,
  pendingReviews,
  compilingCount,
  connected,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <span>W</span>
          <span className="brand-mark-dot" />
        </div>
        <div className="brand-copy">
          <div className="brand-name">WikiMemory</div>
          <div className="brand-tagline">compiled knowledge</div>
        </div>
      </div>

      <button type="button" className="workspace-switch">
        <span className="workspace-avatar">AI</span>
        <span className="workspace-copy">
          <span className="workspace-title">AI 研究库</span>
          <span className="workspace-meta">个人空间</span>
        </span>
        <ChevronDown size={15} />
      </button>

      <div className="sidebar-section-label">工作台</div>
      <nav className="nav-list" aria-label="主导航">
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
            <button
              type="button"
              key={item.id}
              className={`nav-item ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.label}
              title={item.label}
              onClick={() => onNavigate(item.id)}
            >
              <Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} />
              <span className="nav-label">{item.label}</span>
              {count ? <span className="nav-count">{count}</span> : null}
            </button>
          )
        })}
      </nav>

      <div className="sidebar-spacer" />

      <div className="compile-health">
        <div className="health-head">
          <span className={`health-dot ${connected ? '' : 'offline'}`} />
          {connected ? '编译队列正常' : '尚未连接后端'}
        </div>
        <div className="health-copy">
          <Sparkles size={13} />
          <span>
            {connected
              ? compilingCount > 0
                ? `${compilingCount} 个任务进行中`
                : '队列空闲'
              : '输入 API Key 开始'}
          </span>
        </div>
      </div>

      <div className="profile">
        <div className="profile-avatar">LS</div>
        <div className="profile-copy">
          <div className="profile-name">林深</div>
          <div className="profile-role">个人开发者</div>
        </div>
        <ChevronDown size={15} />
      </div>
    </aside>
  )
}
