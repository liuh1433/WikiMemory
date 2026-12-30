import { useLayoutEffect, useRef } from 'react'

// 用按钮在容器内的坐标定位底板，横向滚动时底板和按钮一起移动。
export function useSelectionTrack<T extends HTMLElement>(selected: string) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const track = ref.current
    if (!track) return
    const active = track.querySelector<HTMLElement>(':scope > .active')
    if (!active) return
    const measure = () => {
      track.style.setProperty('--pick-x', active.offsetLeft + 'px')
      track.style.setProperty('--pick-y', active.offsetTop + 'px')
      track.style.setProperty('--pick-w', active.offsetWidth + 'px')
      track.style.setProperty('--pick-h', active.offsetHeight + 'px')
      const end = active.offsetLeft + active.offsetWidth
      if (active.offsetLeft < track.scrollLeft) track.scrollLeft = active.offsetLeft
      else if (end > track.scrollLeft + track.clientWidth) track.scrollLeft = end - track.clientWidth
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(track)
    for (const child of track.children) observer.observe(child)
    return () => observer.disconnect()
  }, [selected])
  return ref
}
