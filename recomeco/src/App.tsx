import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  ArrowDownToLine, Bell, BookOpen, Building2, ChartNoAxesColumnIncreasing, ChevronLeft, CirclePlay, CircleUserRound,
  Clapperboard, HeartHandshake, History, House, LockKeyhole, Menu, ShieldCheck, Trophy, Users, X, ChevronDown, ChevronUp,
} from 'lucide-react'
import { Achievements, Diary, HistoryPage, Library, Record, RegisterCatalog, TrackForm } from './Personal'
import { Groups, Professionals, Support } from './Support'
import { categoryRows, Dashboard } from './Dashboard'
import type { DashboardCategory } from './Dashboard'
import { ClinicPortal, ClinicProfile, ClinicRegistration, Clinics, ClinicReview, ClinicStatistics, FamilyPortal } from './Clinics'
import { Admin } from './Admin'
import { CleanClock } from './CleanClock'
import { cacheDirectory, cachedDirectory, directoryEndpoint, directoryTokenKey, publicDirectory, publishDirectory, readDirectory } from './directorySync'
import type { DirectorySnapshot } from './directorySync'
import { Social } from './Social'
import { art, Callout, Heading, LinkRow, Modal, ToyIcon } from './ui'
import { clearMedia, initialCommunity, readCommunity, readViewedPosts, resetCommunity, storyLifetime, writeCommunity, writeViewedPosts } from './community'
import type { SaveCommunity } from './community'
import { categories, cleanSince, clearData, dateKey, empty, normalize, persist, readData } from './model'
import type { Category, Entry, Substance } from './model'
import type { SaveData } from './Personal'

const tabs = [
  { id: 'inicio', label: 'Início', icon: House },
  { id: 'registrar', label: 'Registrar', icon: ChartNoAxesColumnIncreasing },
  { id: 'historico', label: 'Histórico', icon: History },
  { id: 'conquistas', label: 'Conquistas', icon: Trophy },
  { id: 'apoio', label: 'Apoio', icon: HeartHandshake },
] as const

const menu = [
  { id: 'diario', label: 'Meu Diário', icon: BookOpen },
  { id: 'biblioteca', label: 'Biblioteca de Frases', icon: BookOpen },
  { id: 'grupos', label: 'Grupos de Apoio', icon: Users },
  { id: 'profissionais', label: 'Profissionais de Confiança', icon: HeartHandshake },
  { id: 'clinicas', label: 'Clínicas de Reabilitação', icon: Building2 },
  { id: 'comunidade', label: 'Reels & Stories', icon: Clapperboard },
  { id: 'familia', label: 'Portal da Família', icon: Users },
  { id: 'portal-clinica', label: 'Portal da Clínica', icon: Building2 },
  { id: 'admin', label: 'Painel do Administrador', icon: ShieldCheck },
  { id: 'privacidade', label: 'Privacidade', icon: LockKeyhole },
] as const

const parents: Record<string, string> = {
  uso: 'registrar', grupos: 'apoio', profissionais: 'apoio', clinicas: 'apoio', clinica: 'clinicas',
  'estatisticas-clinica': 'clinicas', 'avaliar-clinica': 'clinicas', 'cadastro-clinica': 'clinicas',
  'portal-clinica': 'clinicas', familia: 'inicio', biblioteca: 'inicio',
}
const extensionMenu = [
  tabs[0], tabs[1], { ...menu[0], label: 'Diário' }, tabs[2], tabs[3], tabs[4],
  { ...menu[3], label: 'Profissionais' }, { ...menu[2], label: 'Grupos' }, { ...menu[4], label: 'Clínicas' },
]
const supported = new Set<string>([...tabs.map(({ id }) => id), ...menu.map(({ id }) => id), ...Object.keys(parents), 'perfil'])
type InstallPrompt = Event & { prompt(): Promise<unknown> }
type Add = { substance?: Substance; category?: Category; amount?: number }

function getRoute() {
  const [slug, ...parts] = location.hash.slice(1).split('/')
  const page = slug === 'progresso' ? 'historico' : supported.has(slug) ? slug : 'inicio'
  try { return { page, id: decodeURIComponent(parts[0] || ''), extra: decodeURIComponent(parts[1] || '') } }
  catch { return { page, id: '', extra: '' } }
}

function categoryForHash(hash: string): DashboardCategory {
  const slug = hash.slice(1).split('/')[0]
  const category = categoryRows.flat().find((item) => item === slug)
  if (category) return category
  if (slug === 'uso') return 'registrar'
  if (slug === 'biblioteca') return 'resumo'
  if (slug.includes('clinica')) return 'clinicas'
  return 'resumo'
}

const embedded = window.parent !== window
const dockStateKey = 'recomeco:estado-do-painel'
let initialExpanded = true
if (embedded) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(dockStateKey) || '{}')
    initialExpanded = saved.expanded !== false
    if (!location.hash && typeof saved.hash === 'string' && saved.hash.startsWith('#')) {
      history.replaceState(null, '', saved.hash)
    }
  } catch { /* The panel still works if the browser blocks session storage. */ }
}

export default function App() {
  const [expanded, setExpanded] = useState(initialExpanded)
  const [homeCardPadding, setHomeCardPadding] = useState(0)
  const [floating, setFloating] = useState<{ category: DashboardCategory; left: number } | null>(null)
  const [cardDetail, setCardDetail] = useState(false)
  const cardHistory = useRef<{ hashes: string[]; returnToCard: boolean } | null>(null)
  const closeTimer = useRef<number | undefined>(undefined)
  const header = useRef<HTMLElement>(null)
  const [route, setRoute] = useState(getRoute)
  const [data, setData] = useState(readData)
  const [localCommunity, setCommunity] = useState(readCommunity)
  const [directory, setDirectory] = useState<DirectorySnapshot | undefined>(cachedDirectory)
  const [publishing, setPublishing] = useState(false)
  const publishingRef = useRef(false)
  const community = directory?.directory ? {
    ...localCommunity,
    ...directory.directory,
    clinics: [...directory.directory.clinics, ...localCommunity.clinics.filter((item) => !item.approved && !directory.directory?.clinics.some((clinic) => clinic.id === item.id))],
  } : localCommunity

  useEffect(() => {
    if (!directoryEndpoint) return
    const stop = new AbortController()
    async function refresh() {
      try {
        const next = await readDirectory(AbortSignal.any([stop.signal, AbortSignal.timeout(10_000)]))
        if (!stop.signal.aborted) setDirectory((previous) => previous && previous.revision >= next.revision ? previous : next)
      } catch { /* Keep the current directory when the connection is unavailable. */ }
    }
    void refresh()
    const timer = window.setInterval(refresh, 15_000)
    window.addEventListener('focus', refresh)
    return () => { stop.abort(); window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])
  useEffect(() => { if (directory) cacheDirectory(directory) }, [directory])
  const [add, setAdd] = useState<Add | null>(null)
  const [clear, setClear] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [notifications, setNotifications] = useState(false)
  const [viewedPosts, setViewedPosts] = useState(readViewedPosts)
  const [, refreshPosts] = useState(0)
  const [notice, setNotice] = useState('')
  const [install, setInstall] = useState<InstallPrompt | null>(null)
  const main = useRef<HTMLElement>(null)
  const today = dateKey()
  const { page, id, extra } = route
  const showHome = page === 'inicio' || cardDetail
  const now = Date.now()
  const activePosts = community.posts.filter((post) => post.kind === 'Reels' || post.created + storyLifetime > now)
    .sort((a, b) => b.created - a.created)
  const nextStoryExpiry = activePosts.filter((post) => post.kind === 'Stories').at(-1)?.created
  const viewed = new Set(viewedPosts)
  const unread = activePosts.filter((post) => !viewed.has(post.id)).length
  const openedPost = page === 'comunidade' && activePosts.find((post) => post.id === id)
  const unreadPostId = openedPost && !viewed.has(openedPost.id) ? openedPost.id : ''
  const selectedClinic = community.clinics.find((item) => item.approved && item.id === id)
  const selectedTrack = data.tracks.find((item) => item.substance.id === id)
  const requested = page === 'registrar' && id && id !== 'outras' && community.catalog.find((item) => item.id === id)
  const amount = Number(extra) > 0 && Number(extra) <= 999 ? Math.trunc(Number(extra)) : undefined

  useEffect(() => {
    if (!embedded) return
    try { sessionStorage.setItem(dockStateKey, JSON.stringify({ expanded, hash: cardHistory.current?.hashes[0] ?? location.hash })) }
    catch { /* Keep the current state in memory. */ }
  }, [expanded, page, id, extra, cardDetail])

  useEffect(() => {
    if (!embedded) return
    function receiveSpace(event: MessageEvent) {
      if (event.source !== window.parent || event.data?.type !== 'recomeco:espaco-inicio' ||
          !Number.isInteger(event.data.padding) || event.data.padding < 0 || event.data.padding > 8) return
      setHomeCardPadding(event.data.padding)
    }
    window.addEventListener('message', receiveSpace)
    return () => window.removeEventListener('message', receiveSpace)
  }, [])

  useEffect(() => {
    if (window.parent === window || !header.current) return
    const bar = header.current
    const dashboard = showHome ? main.current?.querySelector('.dashboard') : null
    const preview = !expanded && floating ? main.current?.querySelector('.dashboard-float') : null
    const previewContent = preview?.querySelector('.dashboard-single')
    const report = () => {
      const bounds = preview?.getBoundingClientRect()
      const mainStyle = main.current ? getComputedStyle(main.current) : undefined
      const padding = mainStyle ? parseFloat(mainStyle.paddingTop) + parseFloat(mainStyle.paddingBottom) : 0
      const desktopHome = expanded && showHome && window.matchMedia('(min-width: 1151px)').matches
      // The two rows each gain the same extra padding at the top and bottom.
      const extraHeight = desktopHome ? homeCardPadding * 4 : 0
      window.parent.postMessage({
        type: 'recomeco:altura', header: bar.offsetHeight, expanded, desktopHome,
        content: dashboard ? Math.ceil(dashboard.getBoundingClientRect().height + padding - extraHeight) : undefined,
        preview: preview && bounds ? { left: bounds.left, right: bounds.right, height: Math.max(preview.scrollHeight, previewContent?.scrollHeight ?? 0) } : undefined,
      }, '*')
    }
    const observer = new ResizeObserver(report)
    observer.observe(bar)
    if (dashboard) observer.observe(dashboard)
    if (preview) observer.observe(preview)
    if (previewContent && previewContent !== dashboard) observer.observe(previewContent)
    report()
    return () => observer.disconnect()
  }, [expanded, showHome, floating, page, id, homeCardPadding])

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  function cancelClose() {
    window.clearTimeout(closeTimer.current)
  }

  function closeCard() {
    cancelClose()
    const origin = cardHistory.current?.hashes[0]
    cardHistory.current = null
    setCardDetail(false)
    setFloating(null)
    if (origin && origin !== location.hash) {
      location.replace(origin)
      setRoute(getRoute())
    }
  }

  function scheduleClose() {
    cancelClose()
    if (cardHistory.current) return
    closeTimer.current = window.setTimeout(() => setFloating(null), 180)
  }

  function openCardDetail(link: HTMLAnchorElement, insideCard: boolean) {
    const hash = link.hash
    if (cardHistory.current && hash === location.hash) return
    cancelClose()
    if (!cardHistory.current) cardHistory.current = { hashes: [], returnToCard: insideCard }
    cardHistory.current.hashes.push(location.hash || '#inicio')
    if (!insideCard) {
      const category = categoryForHash(hash)
      const row = link.closest('.dashboard-card') ?? link
      setFloating({ category, left: row.getBoundingClientRect().left })
    }
    setCardDetail(true)
    if (hash !== location.hash) location.replace(hash)
  }

  function backCard() {
    const history = cardHistory.current
    const previous = history?.hashes.pop()
    if (!history || !previous) return
    if (!history.hashes.length) {
      cardHistory.current = null
      setCardDetail(false)
      if (!history.returnToCard) setFloating(null)
    }
    if (previous !== location.hash) {
      location.replace(previous)
      setRoute(getRoute())
    }
  }

  function showCard(category: DashboardCategory, anchor: HTMLElement) {
    cancelClose()
    setFloating({ category, left: anchor.getBoundingClientRect().left })
  }

  useEffect(() => {
    function navigate() {
      const next = getRoute()
      setRoute(next)
      setDrawer(false)
      setNotifications(false)
      setAdd(null)
      main.current?.scrollTo(0, 0)
      if (!cardHistory.current) main.current?.focus({ preventScroll: true })
    }
    function sync() { setData(readData()); setCommunity(readCommunity()); setViewedPosts(readViewedPosts()) }
    function onInstall(event: Event) { event.preventDefault(); setInstall(event as InstallPrompt) }
    function onInstalled() { setInstall(null) }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('storage', sync)
    window.addEventListener('beforeinstallprompt', onInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('storage', sync)
      window.removeEventListener('beforeinstallprompt', onInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  useEffect(() => {
    if (nextStoryExpiry === undefined) return
    const delay = Math.max(1, nextStoryExpiry + storyLifetime - Date.now() + 1)
    const timeout = window.setTimeout(() => refreshPosts((value) => value + 1), delay)
    return () => window.clearTimeout(timeout)
  }, [nextStoryExpiry])

  useEffect(() => {
    if (!unreadPostId) return
    const updated = [...new Set([...readViewedPosts(), unreadPostId])]
    setViewedPosts((previous) => [...new Set([...previous, ...updated])])
    try { writeViewedPosts(updated) }
    catch { /* Keep the notification read for this session if storage is unavailable. */ }
  }, [unreadPostId])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 4800)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (page !== 'registrar' || !id) return
    if (id === 'nova') {
      setAdd({ category: categories.find((item) => item.id === extra)?.id })
      return
    }
    if (selectedTrack) {
      location.replace(`#uso/${encodeURIComponent(id)}${amount ? `/q-${amount}` : ''}`)
      return
    }
    setAdd(requested ? { substance: requested, amount } : {})
  }, [page, id, extra, amount, requested, selectedTrack])

  const save: SaveData = (next, message) => {
    try {
      const current = readData()
      const updated = {
        tracks: next.tracks === data.tracks ? current.tracks : next.tracks,
        entries: next.entries === data.entries ? current.entries : next.entries,
        notes: next.notes === data.notes ? current.notes : next.notes,
        favorites: next.favorites === data.favorites ? current.favorites : next.favorites,
        cleanClock: next.cleanClock === data.cleanClock ? current.cleanClock : next.cleanClock,
      }
      persist(updated); setData(updated); setNotice(message); return true
    }
    catch { setNotice('O navegador não conseguiu salvar os dados.'); return false }
  }

  async function saveRecord(entry: Entry, substance: Substance) {
    function write() {
      const latest = readData()
      const tracks = latest.tracks.some((track) => track.substance.id === substance.id)
        ? latest.tracks : [...latest.tracks, { substance, start: entry.date, dailyCost: 0 }]
      const matches = (item: Entry) => item.substanceId === entry.substanceId && item.date === entry.date
      const previous = latest.entries.find(matches)
      const now = Date.now()
      const usedAt = entry.used ? previous?.usedAt ?? (!previous?.used && entry.date === dateKey() ? now : undefined) : undefined
      const reportedAt = entry.used ? previous?.used ? previous.reportedAt : now : undefined
      const updated = { ...latest, tracks, entries: [...latest.entries.filter((item) => !matches(item)), { ...entry, usedAt, reportedAt }] }
      persist(updated)
      setData(updated)
      setNotice('Registro salvo.')
      return true
    }
    try { return navigator.locks ? await navigator.locks.request('recomeco:registro', write) : write() }
    catch { setNotice('O navegador não conseguiu salvar o registro.'); return false }
  }
  const saveCommunity: SaveCommunity = (next, message) => {
    try { writeCommunity(next); setCommunity(next); setNotice(message); return true }
    catch { setNotice('O navegador não conseguiu salvar os dados.'); return false }
  }

  async function saveDirectory(next: typeof community, message: string) {
    if (!directoryEndpoint) return saveCommunity(next, message)
    if (publishingRef.current) return false
    if (!directory) { setNotice('Aguarde o catálogo compartilhado ficar disponível.'); return false }
    const token = sessionStorage.getItem(directoryTokenKey)
    if (!token) { setNotice('Informe a chave de publicação no painel administrativo.'); return false }
    publishingRef.current = true
    setPublishing(true)
    try {
      const published = await publishDirectory(publicDirectory(next), directory.revision, token)
      setDirectory(published)
      const current = readCommunity()
      saveCommunity({ ...current, clinics: next.clinics, requests: next.requests }, `${message} Catálogo compartilhado atualizado.`)
      return true
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível publicar o catálogo.')
      return false
    } finally {
      publishingRef.current = false
      setPublishing(false)
    }
  }

  function select(item: Substance) {
    if (data.tracks.some((track) => track.substance.id === item.id)) location.hash = `uso/${encodeURIComponent(item.id)}`
    else setAdd({ substance: item })
  }
  function closeAdd() {
    setAdd(null)
    if (page === 'registrar' && id) location.replace('#registrar')
  }
  function goBack() {
    if (page === 'admin' && id) { location.hash = 'admin'; return }
    if (page === 'comunidade' && id) { location.hash = 'comunidade'; return }
    if (selectedClinic && ['estatisticas-clinica', 'avaliar-clinica'].includes(page)) { location.hash = `clinica/${selectedClinic.id}`; return }
    location.hash = parents[page] || 'inicio'
  }
  function primaryPage(value: string): string {
    if (tabs.some((tab) => tab.id === value)) return value
    return parents[value] ? primaryPage(parents[value]) : ''
  }
  const active = primaryPage(page)
  const installButton = install && <button className="button primary full" onClick={async () => { await install.prompt(); setInstall(null); setDrawer(false) }}><ArrowDownToLine size={18} /> Instalar aplicativo</button>
  const appMenu = menu.map(({ id, label, icon: Icon }) => <a key={id} href={`#${id}`} onClick={() => setDrawer(false)} aria-current={page === id ? 'page' : undefined}><Icon size={20} /> {label}</a>)

  const detailContent = <>
    {page === 'registrar' && <RegisterCatalog catalog={community.catalog} data={data} select={select} add={(category) => setAdd({ category })} request={(name) => {
      if (!name) return
      if (community.requests.some((item) => normalize(item) === normalize(name))) { setNotice('Este nome já está na lista de solicitações.'); return }
      saveCommunity({ ...community, requests: [...community.requests, name] }, 'Solicitação registrada neste navegador.')
    }} />}
    {page === 'uso' && (selectedTrack ? <Record key={id + extra} track={selectedTrack} today={today} data={data}
      initialDate={/^\d{4}-\d{2}-\d{2}$/.test(extra) && extra >= selectedTrack.start && extra <= today ? extra : undefined}
        amount={/^q-\d+$/.test(extra) && Number(extra.slice(2)) <= 999 ? Number(extra.slice(2)) : undefined} submit={async (entry) => {
          if (await saveRecord(entry, selectedTrack.substance)) location.replace(`#historico/grafico/${entry.date}`)
      }} /> : <><Heading title="Registrar uso">Selecione uma substância para cadastrar ou registrar.</Heading><a className="button primary full" href="#registrar">Buscar substância</a></>)}
    {page === 'historico' && <HistoryPage key={id + extra} data={data} today={today}
      initialTab={id === 'registros' ? 'Registros' : 'Gráfico'} initialDate={extra} />}
    {page === 'conquistas' && <Achievements data={data} today={today} />}
    {page === 'diario' && <Diary data={data} today={today} save={save} />}
    {page === 'apoio' && <Support />}
    {page === 'biblioteca' && <Library data={data} save={save} />}
    {page === 'grupos' && <Groups key={id} data={community} initialNetwork={id === 'facebook' ? 'Facebook' : 'WhatsApp'} />}
    {page === 'profissionais' && <Professionals data={community} id={id} />}
    {page === 'clinicas' && <Clinics key={id + extra} data={community} search={id === 'busca' ? extra : undefined} />}
    {page === 'clinica' && selectedClinic && <ClinicProfile key={id} clinic={selectedClinic} data={community} save={saveCommunity} notify={setNotice} />}
    {page === 'avaliar-clinica' && selectedClinic && <ClinicReview key={id} clinic={selectedClinic} data={community} save={saveCommunity} />}
    {page === 'estatisticas-clinica' && selectedClinic && <ClinicStatistics clinic={selectedClinic} />}
    {['clinica', 'avaliar-clinica', 'estatisticas-clinica'].includes(page) && !selectedClinic && <><Heading title="Clínica indisponível" /><a className="button primary full" href="#clinicas">Buscar clínicas</a></>}
    {page === 'cadastro-clinica' && <ClinicRegistration data={community} save={saveCommunity} />}
    {page === 'portal-clinica' && <ClinicPortal data={community} save={saveCommunity} />}
    {page === 'familia' && <FamilyPortal data={community} save={saveCommunity} />}
    {page === 'comunidade' && <Social data={community} activePosts={activePosts} postId={id} save={saveCommunity} notify={setNotice} />}
    {page === 'admin' && <Admin section={id} data={community} personal={data} save={saveDirectory} publishing={publishing} />}
    {page === 'perfil' && <><Heading title="Meu Perfil" /><Callout>Perfil de demonstração. Use um nome fictício.</Callout><form className="panel surface form" onSubmit={(event) => {
      event.preventDefault()
      const fields = new FormData(event.currentTarget)
      saveCommunity({ ...community, name: String(fields.get('name') || '').trim() }, 'Perfil salvo neste navegador.')
    }}><label>Nome<input name="name" defaultValue={community.name} maxLength={80} /></label><div className="panel surface"><h2>Visualizações de perfil</h2><p>Disponível quando a comunidade estiver conectada.</p></div><button className="button primary full">Salvar perfil</button></form><a className="button soft full" href="#privacidade"><LockKeyhole size={17} /> Privacidade</a></>}
    {page === 'privacidade' && <><Heading title="Privacidade" /><section className="panel surface stack"><h2>Dados neste navegador</h2><p>Esta versão usa dados locais. Use apenas informações fictícias. Pessoas com acesso ao mesmo perfil do navegador podem ver os dados armazenados.</p><button className="button danger full" onClick={() => setClear(true)}>Limpar dados deste navegador</button></section>{installButton}</>}
  </>

  return <>
    <div className="app-layout extension-layout" onClickCapture={(event) => {
      const link = (event.target as Element).closest?.('a[href]') as HTMLAnchorElement | null
      if (link?.getAttribute('href')?.startsWith('#') && !link.hasAttribute('data-dashboard-nav')) {
        const insideCard = Boolean(link.closest('.dashboard-float'))
        if (insideCard || link.closest('.dashboard-card')) {
          event.preventDefault()
          openCardDetail(link, insideCard)
          return
        }
        if (floating) closeCard()
        if (!embedded) return
        event.preventDefault()
        if (link.hash !== location.hash) location.replace(link.hash)
      }
      if (link && ['https:', 'http:'].includes(link.protocol)) {
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
      }
    }}>
      <header className="extension-bar" ref={header}>
        <a href="#inicio" className="extension-brand" onClick={() => { setExpanded(true); closeCard() }}><img src={art('marca')} alt="" />Recomeço</a>
        <span className="extension-badge">Extensão</span>
        <CleanClock since={cleanSince(data)} />
        <nav aria-label="Menu principal" onKeyDown={(event) => { if (event.key === 'Escape') closeCard() }}>
          {extensionMenu.map(({ id, label }) => <a key={id} href={`#${id}`} data-dashboard-nav
            onClick={(event) => {
              event.preventDefault()
              if (id !== 'inicio') {
                if (cardHistory.current) closeCard()
                showCard(id, event.currentTarget)
                return
              }
              setExpanded(true)
              closeCard()
              if (page !== 'inicio') location.replace('#inicio')
            }}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'mouse' || cardHistory.current) return
              if (id === 'inicio') closeCard()
              else showCard(id, event.currentTarget)
            }}
            onPointerLeave={id === 'inicio' ? undefined : scheduleClose}
            aria-haspopup={id === 'inicio' ? undefined : 'dialog'}
            aria-expanded={id === 'inicio' ? undefined : floating?.category === id}
            aria-current={(floating ? floating.category === id : page === id || (page === 'uso' && id === 'registrar')) ? 'page' : undefined}>
            <ToyIcon name={id} />{label}
          </a>)}
          <button type="button" aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={floating?.category === 'menu'} onClick={(event) => {
            const isOpen = floating?.category === 'menu'
            closeCard()
            if (!isOpen) showCard('menu', event.currentTarget)
          }}><Menu size={19} /></button>
        </nav>
        <button type="button" className="extension-toggle" aria-controls="conteudo" aria-expanded={expanded}
          onClick={() => { setExpanded(!expanded); closeCard(); setDrawer(false); setAdd(null); setClear(false); setNotifications(false) }}>
          {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          {expanded ? 'Recolher painel' : 'Exibir painel'}
        </button>
      </header>
      <aside className="desktop-menu panel"><a href="#inicio" className="brand"><img src={art('marca')} alt="" /><span>Recomeço</span></a><nav aria-label="Mais opções">{appMenu}</nav>{installButton}</aside>
      <div className={expanded ? 'app-surface' : 'app-surface preview-surface'} hidden={!expanded && !floating}>
        <header className={`app-header${page === 'inicio' ? ' home-header' : ''}`}>
          <button className="bare-icon" aria-label={page === 'inicio' ? 'Abrir menu' : 'Voltar'} onClick={() => page === 'inicio' ? setDrawer(true) : goBack()}>{page === 'inicio' ? <Menu size={24} /> : <ChevronLeft size={26} />}</button>
          <a href="#inicio" className="brand"><img src={art('marca')} alt="" /><span>Recomeço</span></a>
          {page === 'inicio' ? <div className="header-actions">
            <button type="button" className="bare-icon notification-button" aria-haspopup="dialog"
              aria-label={unread ? `Notificações, ${unread} ${unread === 1 ? 'nova' : 'novas'}` : 'Notificações'}
              onClick={() => setNotifications(true)}>
              <Bell size={22} />
              {unread > 0 && <span className="notification-count" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
            </button>
            <a className="bare-icon profile-button" aria-label="Meu perfil" href="#perfil"><CircleUserRound size={25} /></a>
          </div> : <button className="bare-icon" aria-label="Abrir menu" onClick={() => setDrawer(true)}><Menu size={22} /></button>}
        </header>
        <main ref={main} id="conteudo" tabIndex={-1} className={showHome ? 'extension-home' : undefined}
          style={{ '--recomeco-home-card-padding': `${homeCardPadding}px` } as CSSProperties}>
          {(showHome || floating) && <Dashboard data={data} community={community} today={today}
            extraMenu={<><nav className="drawer-nav" aria-label="Mais opções">{appMenu}</nav>{installButton}</>}
            save={save} saveRecord={saveRecord} saveCommunity={saveCommunity} floating={floating} hideGrid={!showHome || !expanded} detail={cardDetail ? detailContent : undefined} detailKey={page + '/' + id + '/' + extra} back={backCard}
            close={closeCard} onPointerEnter={cancelClose} onPointerLeave={scheduleClose} />}
          {!cardDetail && detailContent}
          {!showHome && <footer className="app-footer"><a href="#privacidade">Versão de desenvolvimento · Use dados fictícios</a></footer>}
        </main>
        <nav className="tab-bar" aria-label="Menu principal">{tabs.map(({ id, label, icon: Icon }) => <a key={id} href={`#${id}`} aria-current={active === id ? 'page' : undefined}><Icon size={23} /><span>{label}</span></a>)}</nav>
      </div>
    </div>
    {notifications && <Modal title="Notificações" close={() => setNotifications(false)}>
      {activePosts.length ? <ul className="stack notification-list">{activePosts.map((post) => {
        const isNew = !viewed.has(post.id)
        const kind = post.kind === 'Reels' ? 'Reel' : 'Story'
        return <li key={post.id}>
          <LinkRow href={`#comunidade/${encodeURIComponent(post.id)}`} icon={kind === 'Reel' ? <CirclePlay size={23} /> : <span className="story-ring" />}>
            <small>{isNew ? 'Novo ' : ''}{kind}</small>
            <strong>{post.title}</strong>
          </LinkRow>
        </li>
      })}</ul> : <p className="panel surface">Você ainda não tem notificações de Reels ou Stories.</p>}
    </Modal>}
    {drawer && <Modal title="Menu do Recomeço" close={() => setDrawer(false)}><nav className="drawer-nav" aria-label="Mais opções">{appMenu}</nav>{installButton}</Modal>}
    {add && <Modal title="Adicionar substância" close={closeAdd}><TrackForm choices={community.catalog} substance={add.substance} category={add.category} today={today} submit={(track) => {
      if (data.tracks.some((item) => item.substance.id === track.substance.id || normalize(item.substance.name) === normalize(track.substance.name))) return 'Você já acompanha esta substância.'
      if (save({ ...data, tracks: [...data.tracks, track] }, 'Substância adicionada.')) { setAdd(null); location.hash = `uso/${encodeURIComponent(track.substance.id)}${add.amount ? `/q-${add.amount}` : ''}` }
    }} /></Modal>}
    {clear && <Modal title="Limpar os dados?" close={() => setClear(false)}><p>Registros, anotações, mídias e cadastros de demonstração serão apagados deste navegador.</p><div className="actions">
      <button className="button soft" onClick={() => setClear(false)}>Cancelar</button><button className="button danger" onClick={async () => {
        try {
          await clearMedia(); clearData(); resetCommunity(); sessionStorage.removeItem('recomeco:admin-demo')
          setData(empty); setCommunity(initialCommunity); setViewedPosts([]); setClear(false); setNotice('Dados apagados deste navegador.')
        } catch { setNotice('Não foi possível limpar os dados deste navegador.') }
      }}><X size={17} /> Apagar dados</button></div></Modal>}
    <div className="notice" role="status">{notice && <span>{notice}</span>}</div>
  </>
}
