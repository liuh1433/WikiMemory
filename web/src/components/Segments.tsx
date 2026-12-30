import type { ReactNode } from 'react'
import { useSelectionTrack } from './useSelectionTrack'

interface SegmentsProps<T extends string> {
  label: string
  value: T
  options: { id: T; content: ReactNode }[]
  onChange: (id: T) => void
}

export function Segments<T extends string>({ label, value, options, onChange }: SegmentsProps<T>) {
  const ref = useSelectionTrack<HTMLDivElement>(value)
  return (
    <div className="selection-track segments" ref={ref} role="tablist" aria-label={label}>
      {options.map(({ id, content }, index) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={id === value}
          tabIndex={id === value ? 0 : -1}
          className={id === value ? 'active' : ''}
          onClick={() => onChange(id)}
          onKeyDown={event => {
            const last = options.length - 1
            const targets: Record<string, number> = {
              ArrowLeft: index === 0 ? last : index - 1,
              ArrowRight: index === last ? 0 : index + 1,
              Home: 0,
              End: last,
            }
            const next = targets[event.key]
            if (next === undefined) return
            event.preventDefault()
            ref.current?.querySelectorAll('button')[next].focus({ preventScroll: true })
            onChange(options[next].id)
          }}
        >
          {content}
        </button>
      ))}
    </div>
  )
}
