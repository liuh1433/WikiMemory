import { useEffect, useRef } from 'react'

// 参考 React Bits Dot Field。行间距随深度变化，保留前后两层波峰。
export function DotWave() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const card = canvas.parentElement!
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0
    let height = 0
    let visible = false
    let frame = 0
    let last = 0
    let phase = 0
    let x = 0
    let y = 0
    let strength = 0
    let hover = false

    function draw(context: CanvasRenderingContext2D) {
      context.clearRect(0, 0, width, height)
      const rows = 22
      for (let row = 0; row <= rows; row++) {
        const depth = row / rows
        const scale = 0.72 + depth * 0.56
        for (let col = -width / 2 - 24; col < width / 2 + 24; col += 9 * scale) {
          const u = col / width + 0.5
          const wave = Math.sin(u * 8 + phase + depth * 3.2)
          const swell = Math.cos(u * 12 - phase * 0.65 - depth * 2)
          let px = col + width / 2
          let py = height * (0.46 + depth * 0.57 + 0.25 * wave + 0.11 * swell)
          const dx = px - x
          const dy = py - y
          const force = strength * Math.max(0, 1 - (dx * dx + dy * dy) / 18000) ** 3
          px += dx * force * 0.56
          py += dy * force * 0.56 - force * 9
          if (py > height + 4 || py < -4) continue

          // 两侧数字与中间字标下方压低亮度。
          const edge = Math.max(0, Math.min(1, (u - 0.07) * 6, (0.91 - u) * 7))
          const center = Math.min(1, Math.abs(py / height - 0.5) * 4)
          const opacity = (0.12 + edge * 0.88) * (0.24 + center * 0.76)
          context.globalAlpha = opacity * (0.35 + depth * 0.46 + force * 0.28)
          context.beginPath()
          context.arc(px, py, scale * (1.22 + force * 1.05), 0, Math.PI * 2)
          context.fill()
        }
      }
    }

    function tick(now: number) {
      frame = requestAnimationFrame(tick)
      if (now - last < 1000 / (hover ? 40 : 24)) return
      const elapsed = Math.min(now - last, 80)
      last = now
      phase += elapsed * 0.00042
      strength += (Number(hover) - strength) * (1 - Math.exp(-elapsed / 125))
      draw(ctx!)
    }

    function sync() {
      cancelAnimationFrame(frame)
      if (motion.matches) strength = 0
      if (!visible || document.hidden || !width) return
      draw(ctx!)
      if (!motion.matches) frame = requestAnimationFrame(tick)
    }

    const resize = new ResizeObserver(() => {
      width = card.clientWidth
      height = card.clientHeight
      const ratio = Math.min(window.devicePixelRatio, 2)
      canvas.width = width * ratio
      canvas.height = height * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      const ink = ctx.createLinearGradient(0, 0, width, 0)
      ink.addColorStop(0.1, '#668cff')
      ink.addColorStop(0.5, '#91bcff')
      ink.addColorStop(0.85, '#56d4c0')
      ctx.fillStyle = ink
      sync()
    })
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    function move(event: PointerEvent) {
      const box = canvas.getBoundingClientRect()
      x = event.clientX - box.left
      y = event.clientY - box.top
      hover = true
    }
    function leave() { hover = false }

    resize.observe(card)
    view.observe(card)
    motion.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    card.addEventListener('pointermove', move)
    card.addEventListener('pointerleave', leave)
    card.addEventListener('pointercancel', leave)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      view.disconnect()
      motion.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      card.removeEventListener('pointermove', move)
      card.removeEventListener('pointerleave', leave)
      card.removeEventListener('pointercancel', leave)
    }
  }, [])

  return <canvas className="dot-wave" ref={ref} aria-hidden="true" />
}
