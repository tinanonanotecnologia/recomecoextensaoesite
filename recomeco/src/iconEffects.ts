declare global {
  interface Window { recomecoBurst?: (source: string, x: number, y: number) => void }
}

const iconSelector = '.toy-icon img, .substance-icon img, .medals img, .dashboard-medals img, svg.lucide'
const packagedIcon = /^arte\/(icones-3d\/[a-z0-9-]+\.png|medalha-[0-9]+-3d\.png)$/

function emit(source: string, x: number, y: number) {
  if (window.parent === window) {
    window.recomecoBurst?.(source, x, y)
    return
  }
  const runtime = (globalThis as typeof globalThis & {
    chrome?: { runtime?: { sendMessage: (message: object) => Promise<boolean> } }
  }).chrome?.runtime
  // The clicked icon can identify a substance or mood. Keep it off the website's message channel.
  void runtime?.sendMessage({ type: 'recomeco:efeito-icone', source, x, y })
    .then((shown) => { if (!shown) window.recomecoBurst?.(source, x, y) })
    .catch(() => window.recomecoBurst?.(source, x, y))
}

export function animateIconClick(event: MouseEvent) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !(event.target instanceof Element)) return
  const target = event.target
  const icon = target.closest(iconSelector) ?? target.closest('button, a, label')?.querySelector(iconSelector)
  if (!icon) return
  const box = icon.getBoundingClientRect()
  const x = event.detail ? event.clientX : box.left + box.width / 2
  const y = event.detail ? event.clientY : box.top + box.height / 2
  const visual = icon instanceof HTMLImageElement ? icon.currentSrc : getComputedStyle(icon).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1]
  if (visual) {
    const url = new URL(visual, document.baseURI)
    const path = url.pathname.slice(1)
    if (url.origin === location.origin && packagedIcon.test(path)) {
      emit(path, x, y)
      return
    }
  }

  if (!(icon instanceof SVGElement)) return
  const glyph = icon.cloneNode(true) as SVGElement
  glyph.setAttribute('width', '40')
  glyph.setAttribute('height', '40')
  glyph.setAttribute('color', getComputedStyle(icon).color)
  const vector = new Blob([new XMLSerializer().serializeToString(glyph)], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(vector)
  const image = new Image()
  image.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 40
    const context = canvas.getContext('2d')
    if (context) {
      context.drawImage(image, 0, 0, 40, 40)
      emit(canvas.toDataURL('image/png'), x, y)
    }
    URL.revokeObjectURL(url)
  }
  image.onerror = () => URL.revokeObjectURL(url)
  image.src = url
}
