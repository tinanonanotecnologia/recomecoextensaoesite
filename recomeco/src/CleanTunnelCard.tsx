import { createElement, useEffect, useRef } from 'react'
import './cleanTunnel.js'

export function CleanTunnelCard({ since, saveStart }: { since?: number; saveStart: (since: number) => boolean }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    function save(event: Event) {
      if (!saveStart((event as CustomEvent<number>).detail)) event.preventDefault()
    }
    element.addEventListener('clean-start', save)
    return () => element.removeEventListener('clean-start', save)
  }, [saveStart])

  return createElement('recomeco-clean-tunnel', { ref, 'start-time': since, className: 'dashboard-clean-tunnel' })
}
