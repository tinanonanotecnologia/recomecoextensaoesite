(() => {
  const key = '__recomecoDock'
  if (globalThis[key]) return

  const panelUrl = new URL(chrome.runtime.getURL('index.html'))
  panelUrl.searchParams.set('incorporado', '1')
  const panelOrigin = panelUrl.protocol + '//' + panelUrl.host
  const frame = document.createElement('iframe')
  frame.src = panelUrl.href
  frame.title = 'Painel Recomeço'
  frame.setAttribute('allow', "microphone 'none'; camera 'none'; geolocation 'none'")

  const host = document.createElement('div')
  host.style.cssText = 'all:initial!important;display:block!important;position:sticky!important;top:0!important;z-index:2147483647!important;'
  const shadow = host.attachShadow({ mode: 'closed' })
  frame.style.cssText = 'display:block;width:100%;height:56px;border:0;color-scheme:light'
  shadow.append(frame)

  const navigation = new Map()
  const headerSelector = '[role="banner"], header, [data-pagelet="BlueBar"]'
  const interactiveOverlay = '[role="dialog"], [role="listbox"]'

  function restoreNavigation(element, { original, priority, applied }) {
    if (element.style.getPropertyValue('top') !== applied || element.style.getPropertyPriority('top') !== 'important') return
    if (original) element.style.setProperty('top', original, priority)
    else element.style.removeProperty('top')
  }

  function findNavigation() {
    const candidates = new Map()
    const checked = new Set()
    const pageWidth = document.documentElement.clientWidth

    function inspect(start) {
      for (let element = start; element && element !== document.body; element = element.parentElement) {
        if (navigation.has(element)) continue
        if (element === host || checked.has(element)) break
        checked.add(element)
        const style = getComputedStyle(element)
        if (style.position !== 'fixed' && style.position !== 'sticky') continue
        const bounds = element.getBoundingClientRect()
        const top = Number.parseFloat(style.top)
        const nearTop = Number.isFinite(top) ? top >= -4 && top <= 12 : Math.abs(bounds.top) <= 12
        const topStrip = bounds.width >= pageWidth * .75 && bounds.height >= 22 && bounds.height <= 120
        const edge = Math.max(74, pageWidth * .055)
        const touchesSide = (bounds.left <= edge && bounds.right <= pageWidth * .5) ||
          (bounds.right >= pageWidth - edge && bounds.left >= pageWidth * .5)
        const sideControls = touchesSide && bounds.width >= 35 && bounds.height >= 30 && bounds.height <= 82 &&
          (element.matches('a, button, [role="button"], [role="search"]') || element.querySelector('a, button, input, [role="button"]'))
        if (!nearTop || (!topStrip && !sideControls) || element.closest(interactiveOverlay)) continue
        candidates.set(element, {
          original: element.style.getPropertyValue('top'),
          priority: element.style.getPropertyPriority('top'),
          offset: Number.isFinite(top) ? top : Math.max(0, bounds.top),
          viewportFixed: style.position === 'fixed' && !element.offsetParent,
        })
      }
    }

    const headers = document.querySelectorAll(headerSelector)
    for (const header of headers) {
      inspect(header)
      for (const item of header.querySelectorAll('[role="navigation"], nav, [role="search"]')) inspect(item)
    }
    for (const x of [.015, .06, .15, .5, .85, .94, .985]) {
      for (const y of [8, 26, 44]) {
        for (const element of document.elementsFromPoint(pageWidth * x, y)) inspect(element)
      }
    }

    for (const [element, entry] of navigation) {
      if (!element.isConnected || (!entry.viewportFixed && [...candidates.keys()].some((candidate) => candidate.contains(element)))) {
        restoreNavigation(element, entry)
        navigation.delete(element)
      }
    }
    const targets = [...candidates.keys(), ...navigation.keys()]
    for (const [element, entry] of candidates) {
      if (entry.viewportFixed || !targets.some((other) => other !== element && other.contains(element))) navigation.set(element, entry)
    }
  }

  function mount(refresh = false) {
    const needsMount = !host.isConnected && document.body
    if (needsMount || refresh || !navigation.size) findNavigation()
    if (needsMount) document.body.prepend(host)
    const height = host.getBoundingClientRect().height
    for (const [element, entry] of navigation) {
      const current = element.style.getPropertyValue('top')
      const priority = element.style.getPropertyPriority('top')
      if (entry.applied !== undefined && (current !== entry.applied || priority !== 'important')) {
        entry.original = current
        entry.priority = priority
        const nativeTop = Number.parseFloat(getComputedStyle(element).top)
        if (Number.isFinite(nativeTop)) entry.offset = nativeTop
      }
      element.style.setProperty('top', height + entry.offset + 'px', 'important')
      // CSSOM can round fractional pixels when it serializes the value.
      entry.applied = element.style.getPropertyValue('top')
    }
  }

  let layout = { header: 56, expanded: false }
  let sentHomePadding = 0

  function fit() {
    const header = Math.min(180, Math.max(40, Math.ceil(layout.header)))
    const preview = layout.preview
    if (!layout.expanded && preview && [preview.left, preview.right, preview.height].every(Number.isFinite)) {
      const width = host.clientWidth
      const left = Math.max(0, Math.min(width, preview.left))
      const right = Math.max(left, Math.min(width, preview.right))
      const height = Math.max(header, Math.min(innerHeight, header + preview.height + 8))
      const bottom = Math.max(header, Math.min(height - 4, header + preview.height))
      const radius = Math.max(0, Math.min(13, (right - left) / 2, (bottom - header) / 2))
      host.style.setProperty('height', header + 'px', 'important')
      frame.style.position = 'absolute'
      frame.style.inset = '0 auto auto 0'
      frame.style.height = height + 'px'
      // Outside the menu and card, clicks go through to the page below.
      frame.style.clipPath = `path("M 0 0 H ${width} V ${header} H ${right - radius} Q ${right} ${header} ${right} ${header + radius} V ${bottom - radius} Q ${right} ${bottom} ${right - radius} ${bottom} H ${left + radius} Q ${left} ${bottom} ${left} ${bottom - radius} V ${header + radius} Q ${left} ${header} ${left + radius} ${header} H 0 Z")`
      mount()
      return
    }
    const contentHeight = Number.isFinite(layout.content) ? header + layout.content : undefined
    const pageReserve = 65
    const maxHeight = innerHeight - pageReserve
    const homePadding = layout.expanded && layout.desktopHome && contentHeight !== undefined
      ? Math.max(0, Math.min(8, Math.floor((maxHeight - contentHeight) / 4)))
      : 0
    if (homePadding !== sentHomePadding) {
      sentHomePadding = homePadding
      frame.contentWindow?.postMessage({ type: 'recomeco:espaco-inicio', padding: homePadding }, panelOrigin)
    }
    const room = contentHeight !== undefined
      ? Math.min(contentHeight + homePadding * 4, maxHeight)
      : Math.min(710, Math.floor(innerHeight * 0.68))
    const next = layout.expanded ? Math.max(header, room) : header
    host.style.removeProperty('height')
    frame.style.removeProperty('position')
    frame.style.removeProperty('inset')
    frame.style.removeProperty('clip-path')
    frame.style.height = next + 'px'
    mount()
  }

  function burst(message, sender, respond) {
    if (message?.type !== 'recomeco:efeito-icone' || sender.id !== chrome.runtime.id) return
    const { source, x, y } = message
    if (typeof source !== 'string' || !Number.isFinite(x) || !Number.isFinite(y) ||
        x < 0 || y < 0 || x > frame.clientWidth || y > frame.clientHeight) return respond(false)
    const local = /^arte\/(icones-3d\/[a-z0-9-]+\.png|medalha-[0-9]+-3d\.png)$/.test(source)
    const png = source.length < 12000 && /^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(source)
    if (!local && !png) return respond(false)
    const box = frame.getBoundingClientRect()
    globalThis.recomecoBurst?.(local ? chrome.runtime.getURL(source) : source, box.left + x, box.top + y)
    respond(true)
  }

  function resize(event) {
    if (event.source !== frame.contentWindow || event.origin !== panelOrigin) return
    if (event.data?.type !== 'recomeco:altura' || !Number.isFinite(event.data.header)) return
    layout = event.data
    fit()
  }

  let queued = 0
  const observer = new MutationObserver((records) => {
    if (queued) return
    const replaced = [...navigation.keys()].some((element) => !element.isConnected)
    const addedHeader = records.some((record) => [...record.addedNodes].some((node) =>
      node instanceof Element && (node.matches(headerSelector) || node.querySelector(headerSelector))))
    if (!host.isConnected || !navigation.size || replaced || addedHeader) {
      queued = requestAnimationFrame(() => { queued = 0; mount(true) })
    }
  })
  observer.observe(document.documentElement, { childList: true, subtree: true })
  chrome.runtime.onMessage?.addListener(burst)
  window.addEventListener('message', resize)
  window.addEventListener('resize', fit)
  globalThis[key] = () => {
    observer.disconnect()
    chrome.runtime.onMessage?.removeListener(burst)
    cancelAnimationFrame(queued)
    window.removeEventListener('message', resize)
    window.removeEventListener('resize', fit)

    for (const [element, entry] of navigation) restoreNavigation(element, entry)
    host.remove()
    delete globalThis[key]
  }
  mount()
})()
