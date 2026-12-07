const dockKey = (tabId) => 'recomeco:dock:' + tabId

async function mount(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ['icon-burst.js', 'dock.js'] })
}

chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id === undefined) return
  const url = new URL(tab.url || 'about:blank')
  if (url.protocol === 'https:' && (url.hostname === 'facebook.com' || url.hostname.endsWith('.facebook.com'))) {
    try {
      const [result] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          if (!globalThis.__recomecoDock) return false
          globalThis.__recomecoDock()
          return true
        },
      })
      const key = dockKey(tab.id)
      if (result.result) await chrome.storage.session.remove(key)
      else {
        await mount(tab.id)
        await chrome.storage.session.set({ [key]: true })
      }
      return
    } catch (error) {
      console.warn('Não foi possível incorporar o Recomeço nesta página.', error)
    }
  }
  await chrome.tabs.create({ url: chrome.runtime.getURL('index.html') })
})

chrome.tabs.onUpdated.addListener(async (tabId, change) => {
  if (change.status !== 'complete') return
  const key = dockKey(tabId)
  if (!(await chrome.storage.session.get(key))[key]) return
  try { await mount(tabId) }
  catch { await chrome.storage.session.remove(key) }
})

chrome.tabs.onRemoved.addListener((tabId) => { void chrome.storage.session.remove(dockKey(tabId)) })

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const panel = chrome.runtime.getURL('index.html')
  if (message?.type !== 'recomeco:efeito-icone' || sender.tab?.id === undefined || sender.frameId === 0 ||
      !sender.url?.startsWith(panel + '?incorporado=1')) return
  void chrome.tabs.sendMessage(sender.tab.id, message, { frameId: 0 }).then(respond, () => respond(false))
  return true
})
