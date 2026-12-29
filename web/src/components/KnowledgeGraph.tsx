import type { CSSProperties } from 'react'
import { graphEdges, graphNodes } from '../data/mock'

interface KnowledgeGraphProps {
  activeId?: string | null
  onSelect?: (pageId: string) => void
}

export function KnowledgeGraph({ activeId, onSelect }: KnowledgeGraphProps) {
  const byId = new Map(graphNodes.map((node) => [node.id, node]))

  return (
    <div className="graph-frame">
      <div className="graph-grid" aria-hidden="true" />
      <svg
        className="graph-edges"
        viewBox="0 0 480 320"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {graphEdges.map((edge) => {
          const source = byId.get(edge.from)
          const target = byId.get(edge.to)
          if (!source || !target) return null
          return (
            <line
              key={`${edge.from}-${edge.to}`}
              x1={source.x}
              y1={source.y}
              x2={target.x}
              y2={target.y}
              className={
                activeId && (edge.from === activeId || edge.to === activeId)
                  ? 'edge-hot'
                  : ''
              }
            />
          )
        })}
      </svg>

      {graphNodes.map((node) => {
        const isActive = activeId === node.id
        const clickable = Boolean(node.pageId && onSelect)

        return (
          <button
            type="button"
            key={node.id}
            className={`graph-node node-${node.kind} ${isActive ? 'is-active' : ''}`}
            style={
              {
                left: `${(node.x / 480) * 100}%`,
                top: `${(node.y / 320) * 100}%`,
                '--node-size': `${node.size}px`,
              } as CSSProperties
            }
            title={node.pageId ? `打开 ${node.label}` : node.label}
            disabled={!clickable}
            onClick={() => node.pageId && onSelect?.(node.pageId)}
          >
            <span className="node-halo" />
            <span className="node-dot" />
            <span className="node-label">{node.label}</span>
          </button>
        )
      })}
    </div>
  )
}
