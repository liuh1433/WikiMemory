import { Fragment } from 'react'
import { evidence } from '../data/mock'

const labels: Record<string, string> = {
  e1: 'Mem0 2025',
  e2: 'Mem0 2026',
  e3: 'LLM Wiki',
  e4: '预注册对比',
  e5: 'OpenKB',
  e6: 'Beyond RAG',
  e7: '试点',
  e8: 'Mem0 v3',
}

function renderBold(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>
    }
    return <Fragment key={index}>{part}</Fragment>
  })
}

interface RichTextProps {
  text: string
  interactive?: boolean
  onCitation?: (evidenceId: string) => void
  activeCitation?: string | null
}

export function RichText({
  text,
  interactive = false,
  onCitation,
  activeCitation,
}: RichTextProps) {
  const parts = text.split(/(\[\[e\d+\]\])/g)

  return (
    <>
      {parts.map((part, index) => {
        const match = part.match(/^\[\[(e\d+)\]\]$/)
        if (match) {
          const id = match[1]
          const item = evidence.find((entry) => entry.id === id)
          const label = labels[id] ?? id

          if (interactive && onCitation) {
            return (
              <button
                type="button"
                key={`${id}-${index}`}
                className={`citation-pill interactive ${
                  activeCitation === id ? 'active' : ''
                }`}
                title={item?.claim}
                onClick={() => onCitation(id)}
              >
                {label}
              </button>
            )
          }

          return (
            <span
              className="citation-pill"
              key={`${id}-${index}`}
              title={item?.claim}
            >
              {label}
            </span>
          )
        }

        return (
          <Fragment key={`text-${index}`}>{renderBold(part)}</Fragment>
        )
      })}
    </>
  )
}
