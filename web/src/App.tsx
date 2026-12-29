import { useEffect, useRef, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { UploadModal } from './components/UploadModal'
import {
  documents as initialDocuments,
  reviewItems as initialReviewItems,
  wikiPages as initialWikiPages,
} from './data/mock'
import type { Document, ReviewItem, ViewKey, WikiPage } from './data/mock'
import { AskPage } from './pages/AskPage'
import { DocumentsPage } from './pages/DocumentsPage'
import { OverviewPage } from './pages/OverviewPage'
import { ReviewPage } from './pages/ReviewPage'
import { WikiPage as WikiPageView } from './pages/WikiPage'

const views: ViewKey[] = ['overview', 'documents', 'wiki', 'ask', 'review']
const viewLabels: Record<ViewKey, string> = {
  overview: '总览',
  documents: '文档库',
  wiki: 'Wiki',
  ask: '问答',
  review: '审核',
}

function routeFromHash(): ViewKey {
  const raw = window.location.hash.replace(/^#\/?/, '')
  return views.includes(raw as ViewKey) ? (raw as ViewKey) : 'overview'
}

function App() {
  const [view, setView] = useState<ViewKey>(routeFromHash)
  const [documents, setDocuments] = useState<Document[]>(initialDocuments)
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>(initialReviewItems)
  const [pages, setPages] = useState<WikiPage[]>(initialWikiPages)
  const [selectedPageId, setSelectedPageId] = useState('llm-wiki')
  const [search, setSearch] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)

  useEffect(() => {
    const handler = () => {
      setView(routeFromHash())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', handler)
    return () => window.removeEventListener('hashchange', handler)
  }, [])

  useEffect(() => {
    document.title = `${viewLabels[view]} · WikiMemory`
  }, [view])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  const showToast = (message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3200)
  }

  const navigate = (nextView: ViewKey) => {
    if (window.location.hash !== `#/${nextView}`) {
      window.location.hash = `#/${nextView}`
    }
    setView(nextView)
    window.scrollTo(0, 0)
  }

  const openWiki = (pageId: string) => {
    setSelectedPageId(pageId)
    navigate('wiki')
  }

  const pendingReviews = reviewItems.filter((item) => item.state === 'pending').length

  const handleUploadComplete = (document: Document) => {
    setDocuments((current) => [document, ...current])
  }

  const handleResolve = (itemId: string, resolution: string) => {
    const item = reviewItems.find((entry) => entry.id === itemId)
    if (!item) return

    const nextItems = reviewItems.map((entry) =>
      entry.id === itemId
        ? { ...entry, state: 'resolved' as const, resolution }
        : entry,
    )
    setReviewItems(nextItems)

    const hasPendingForPage = nextItems.some(
      (entry) => entry.pageId === item.pageId && entry.state === 'pending',
    )
    if (!hasPendingForPage) {
      setPages((current) =>
        current.map((page) =>
          page.id === item.pageId ? { ...page, status: 'published' } : page,
        ),
      )
    }

    showToast(`已记录裁决：${resolution}`)
  }

  return (
    <div className="app-shell">
      <div className="liquid-backdrop" data-glisse-backdrop="" aria-hidden="true" />

      <Sidebar
        view={view}
        onNavigate={navigate}
        documentCount={documents.length}
        pendingReviews={pendingReviews}
      />

      <div className="app-main">
        <Topbar
          view={view}
          search={search}
          onSearchChange={setSearch}
          onSearchSubmit={() => {
            if (view !== 'documents' && view !== 'wiki') navigate('documents')
          }}
          onUpload={() => setUploadOpen(true)}
        />

        <main className="main-content">
          <div className="view-transition" key={view}>
            {view === 'overview' ? (
              <OverviewPage
                documents={documents}
                reviewItems={reviewItems}
                onNavigate={navigate}
                onUpload={() => setUploadOpen(true)}
                onOpenWiki={openWiki}
              />
            ) : null}

            {view === 'documents' ? (
              <DocumentsPage
                documents={documents}
                search={search}
                onUpload={() => setUploadOpen(true)}
                onOpenWiki={openWiki}
              />
            ) : null}

            {view === 'wiki' ? (
              <WikiPageView
                pages={pages}
                selectedPageId={selectedPageId}
                search={search}
                onSelectPage={setSelectedPageId}
              />
            ) : null}

            {view === 'ask' ? <AskPage onOpenWiki={openWiki} /> : null}

            {view === 'review' ? (
              <ReviewPage
                items={reviewItems}
                onResolve={handleResolve}
                onOpenWiki={openWiki}
              />
            ) : null}
          </div>
        </main>
      </div>

      {uploadOpen ? (
        <UploadModal
          onClose={() => setUploadOpen(false)}
          onComplete={handleUploadComplete}
          onViewDocuments={() => navigate('documents')}
        />
      ) : null}

      {toast ? (
        <div className="toast" role="status">
          <CheckCircle2 size={17} />
          <span>{toast}</span>
        </div>
      ) : null}
    </div>
  )
}

export default App
