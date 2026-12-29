import { useState } from 'react'
import { Button, Glass, Progress, SegmentedControl } from 'glisse'
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  GitBranch,
  Link2,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { KnowledgeGraph } from '../components/KnowledgeGraph'
import { RichText } from '../components/RichText'
import { StatusBadge } from '../components/StatusBadge'
import type { WikiPage as WikiPageType } from '../data/mock'

interface WikiPageProps {
  pages: WikiPageType[]
  selectedPageId: string
  search: string
  onSelectPage: (pageId: string) => void
}

const typeOrder: WikiPageType['type'][] = [
  'concept',
  'entity',
  'comparison',
  'synthesis',
]

const groupLabels: Record<WikiPageType['type'], string> = {
  concept: '概念',
  entity: '实体',
  comparison: '对比',
  synthesis: '综述',
}

function pageTypeClass(type: WikiPageType['type']) {
  return `dot-${type}`
}

export function WikiPage({
  pages,
  selectedPageId,
  search,
  onSelectPage,
}: WikiPageProps) {
  const [tab, setTab] = useState<'pages' | 'graph'>('pages')
  const selectedPage =
    pages.find((page) => page.id === selectedPageId) ?? pages[0]

  const query = search.trim().toLowerCase()
  const filteredPages = pages.filter(
    (page) =>
      !query ||
      `${page.title} ${page.summary} ${page.typeLabel}`
        .toLowerCase()
        .includes(query),
  )

  return (
    <div className="page wiki-page">
      <div className="page-heading wiki-heading">
        <div>
          <div className="eyebrow">COMPILED WIKI</div>
          <h1>Wiki</h1>
          <p>
            从原始资料编译出的知识视图。{pages.length} 个核心页面，按 Claim 与证据重建。
          </p>
        </div>
        <SegmentedControl
          aria-label="Wiki 视图"
          className="view-switch"
          value={tab}
          onValueChange={(value) => setTab(value as 'pages' | 'graph')}
          size="md"
          items={[
            {
              value: 'pages',
              label: (
                <>
                  <BookOpen size={15} />
                  页面
                </>
              ),
            },
            {
              value: 'graph',
              label: (
                <>
                  <GitBranch size={15} />
                  图谱
                </>
              ),
            },
          ]}
        />
      </div>

      {tab === 'pages' ? (
        <Glass className="wiki-layout" variant="regular">
          <aside className="wiki-index panel">
            <div className="panel-head compact-head">
              <div>
                <div className="eyebrow">PAGES</div>
                <h2>页面索引</h2>
              </div>
              <span className="index-count">{filteredPages.length}</span>
            </div>

            {filteredPages.length > 0 ? (
              <div className="page-index-list">
                {typeOrder.map((type) => {
                  const group = filteredPages.filter((page) => page.type === type)
                  if (group.length === 0) return null
                  return (
                    <div className="page-group" key={type}>
                      <div className="page-group-label">
                        {groupLabels[type]}
                      </div>
                      {group.map((page) => (
                        <button
                          type="button"
                          key={page.id}
                          className={`page-index-item ${
                            page.id === selectedPage.id ? 'active' : ''
                          }`}
                          onClick={() => onSelectPage(page.id)}
                        >
                          <span className={`page-dot ${pageTypeClass(page.type)}`} />
                          <span className="page-index-copy">
                            <span>{page.title}</span>
                            <small>{page.claimCount} 条 Claim</small>
                          </span>
                          <ChevronRight size={14} />
                        </button>
                      ))}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="index-empty">
                <Search size={18} />
                <span>没有匹配的页面</span>
              </div>
            )}
          </aside>

          <article className="wiki-sheet panel">
            <div className="wiki-sheet-meta">
              <span className={`type-chip ${selectedPage.type}`}>
                {selectedPage.typeLabel}
              </span>
              <StatusBadge status={selectedPage.status} subtle />
              <span className="meta-muted">更新于 {selectedPage.updatedAt}</span>
            </div>

            <h2 className="wiki-title">{selectedPage.title}</h2>
            <p className="wiki-summary">{selectedPage.summary}</p>

            {selectedPage.status === 'contested' ? (
              <div className="conflict-callout">
                <ShieldCheck size={18} />
                <div>
                  <strong>这一页存在待裁决冲突</strong>
                  <span>
                    新证据已保留，当前页面同时展示双方；不会静默覆盖旧结论。
                  </span>
                </div>
                <ArrowUpRight size={15} />
              </div>
            ) : null}

            <div className="wiki-body">
              {selectedPage.sections.map((section) => (
                <section key={section.heading}>
                  <h3>{section.heading}</h3>
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph}>
                      <RichText text={paragraph} />
                    </p>
                  ))}
                </section>
              ))}
            </div>

            <div className="wiki-sheet-footer">
              <span>
                <Sparkles size={14} />
                由 {selectedPage.claimCount} 条 Claim 综合 · 最近校验 {selectedPage.updatedAt}
              </span>
              <span className="meta-muted">v12 · wiki-compiler@0.3.0</span>
            </div>
          </article>

          <aside className="wiki-side">
            <section className="wiki-side-card panel">
              <div className="side-card-title">
                <Link2 size={15} />
                来源
              </div>
              <div className="source-list">
                {selectedPage.sourceLabels.map((source) => (
                  <span key={source} className="source-item">
                    <i />
                    {source}
                  </span>
                ))}
              </div>
            </section>

            <section className="wiki-side-card panel">
              <div className="side-card-title">
                <GitBranch size={15} />
                反向链接
              </div>
              <div className="backlink-list">
                {selectedPage.backlinks.map((backlink) => (
                  <span className="backlink-item" key={backlink}>
                    <span>{backlink}</span>
                    <ArrowUpRight size={13} />
                  </span>
                ))}
              </div>
            </section>

            <section className="wiki-side-card panel">
              <div className="side-card-title">
                <ShieldCheck size={15} />
                页面健康
              </div>
              <div className="health-metrics">
                <div>
                  <span>引用覆盖</span>
                  <strong>100%</strong>
                </div>
                <div>
                  <span>置信度</span>
                  <strong>{Math.round(selectedPage.confidence * 100)}%</strong>
                </div>
                <div>
                  <span>证据条目</span>
                  <strong>{selectedPage.evidenceIds.length}</strong>
                </div>
              </div>
              <Progress
                aria-label="页面健康度"
                className="health-bar"
                value={selectedPage.confidence * 100}
                max={100}
              />
            </section>
          </aside>
        </Glass>
      ) : (
        <Glass className="wiki-graph-layout" variant="regular">
          <article className="panel graph-panel large">
            <div className="panel-head">
              <div>
                <div className="eyebrow">KNOWLEDGE MAP</div>
                <h2>主题图谱</h2>
                <p>点击页面节点切换到右侧摘要。</p>
              </div>
              <span className="graph-count">{pages.length} 个核心页面</span>
            </div>
            <KnowledgeGraph
              activeId={selectedPage.id}
              onSelect={onSelectPage}
            />
            <div className="graph-legend">
              <span><i className="legend-dot concept" />概念</span>
              <span><i className="legend-dot entity" />实体</span>
              <span><i className="legend-dot comparison" />对比</span>
              <span><i className="legend-dot system" />系统对象</span>
            </div>
          </article>

          <aside className="graph-side panel">
            <div className="eyebrow">SELECTED PAGE</div>
            <h2>{selectedPage.title}</h2>
            <p>{selectedPage.summary}</p>
            <div className="graph-side-meta">
              <span className={`type-chip ${selectedPage.type}`}>
                {selectedPage.typeLabel}
              </span>
              <span>{selectedPage.claimCount} 条 Claim</span>
            </div>
            <div className="graph-side-links">
              {selectedPage.sourceLabels.map((source) => (
                <span key={source}>{source}</span>
              ))}
            </div>
            <Button
              variant="filled"
              icon={<ArrowUpRight size={18} />}
              onClick={() => setTab('pages')}
            >
              阅读页面
            </Button>
          </aside>
        </Glass>
      )}
    </div>
  )
}
