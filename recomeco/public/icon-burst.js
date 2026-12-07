(() => {
  if (globalThis.recomecoBurst) return
  let layer

  globalThis.recomecoBurst = (source, x, y) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!layer?.host.isConnected) {
      const host = document.createElement('div')
      host.setAttribute('aria-hidden', 'true')
      host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;overflow:hidden!important;pointer-events:none!important;z-index:2147483647!important;'
      layer = host.attachShadow({ mode: 'closed' })
      document.documentElement.append(host)
    }

    const container = layer
    const amount = 18
    while (container.childElementCount > 126) container.firstElementChild.remove()
    for (let index = 0; index < amount; index++) {
      const particle = document.createElement('img')
      const angle = index * (Math.PI * 2 / amount) + Math.random() * .28
      const distance = 75 + Math.random() * Math.min(300, innerWidth * .24)
      const size = 16 + Math.random() * 17
      const dx = Math.cos(angle) * distance
      const dy = Math.sin(angle) * distance
      particle.src = source
      particle.alt = ''
      particle.style.cssText = `display:block!important;position:absolute!important;pointer-events:none!important;object-fit:contain!important;border:0!important;padding:0!important;margin:0!important;background:none!important;left:${x - size / 2}px!important;top:${y - size / 2}px!important;width:${size}px!important;height:${size}px!important;`
      container.append(particle)
      const effect = particle.animate([
        { transform: 'scale(.35)', opacity: .82 },
        { transform: `translate(${dx * .67}px,${dy * .67}px) rotate(${index % 2 ? 18 : -18}deg) scale(1.12)`, opacity: 1, offset: .44 },
        { transform: `translate(${dx}px,${dy + 20}px) rotate(${index % 2 ? 48 : -48}deg) scale(.55)`, opacity: 0 },
      ], { duration: 620 + Math.random() * 180, easing: 'cubic-bezier(.16,.64,.34,1)', fill: 'both' })
      effect.finished.catch(() => {}).finally(() => {
        particle.remove()
        if (!container.childElementCount) container.host.remove()
      })
    }
  }
})()
