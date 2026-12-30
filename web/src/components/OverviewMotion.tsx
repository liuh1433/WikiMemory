import { useLayoutEffect, useRef, type PointerEvent } from 'react'
import './OverviewMotion.css'

// 参考 React Bits 的 TextPressure、BlurText 和 CountUp，按总览页的交互范围精简。
// https://github.com/DavidHDev/react-bits，许可见 public/react-bits-license.txt。
const formatter = new Intl.NumberFormat('zh-CN')

export function CountUp({ value }: { value: number }) {
  const output = useRef<HTMLSpanElement>(null)
  const current = useRef(0)

  useLayoutEffect(() => {
    const node = output.current
    if (!node) return
    const from = current.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const start = performance.now()
    let frame = 0

    function tick(now: number) {
      const t = reduced.matches || from === value ? 1 : Math.min(1, (now - start) / 760)
      current.current = Math.round(from + (value - from) * (1 - (1 - t) ** 3))
      node!.textContent = formatter.format(current.current)
      if (t < 1) frame = requestAnimationFrame(tick)
    }

    tick(start)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return <span ref={output} aria-label={formatter.format(value)} />
}

export function PressureWord() {
  function setPressure(event: PointerEvent<HTMLDivElement>) {
    const area = event.currentTarget
    const box = area.getBoundingClientRect()
    const strength = Array.from(area.children, letter => {
      if (event.type === 'pointerleave' || event.type === 'pointercancel') return 0
      const rect = letter.getBoundingClientRect()
      const dx = event.clientX - rect.x - rect.width / 2
      const dy = event.clientY - rect.y - rect.height / 2
      return Math.max(0, 1 - Math.hypot(dx, dy) / (box.width * 0.32))
    })
    strength.forEach((value, i) => {
      const letter = area.children[i] as HTMLElement
      letter.style.setProperty('--pressure', value.toFixed(2))
    })
  }

  return (
    <div className="pressure-word" aria-hidden="true" onPointerMove={setPressure}
      onPointerLeave={setPressure} onPointerCancel={setPressure}>
      {Array.from('WIKIMEMORY', (letter, index) => (
        <span key={index} style={{ animationDelay: (120 + index * 44) + 'ms' }}>{letter}</span>
      ))}
    </div>
  )
}
