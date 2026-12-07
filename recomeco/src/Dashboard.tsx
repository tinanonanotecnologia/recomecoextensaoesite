import { Fragment, useEffect, useId, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { Diary, longest } from './Personal'
import { Support } from './Support'
import { CleanTunnelCard } from './CleanTunnelCard'
import type { SaveData } from './Personal'
import { categories, cleanSince, formatDate, inCategory, milestones, money, normalize, recordBucket, recordedQuantity, streak } from './model'
import { reflections } from './reflections'
import type { Category, Data, Entry, Substance } from './model'
import { admissionCategories, clinicTypes, regions, states } from './community'
import type { Community, SaveCommunity } from './community'
import { ClinicReview } from './Clinics'
import { art, GrowingTextarea, ProfessionalAvatar, SubstanceIcon, SubstanceOption, ToyIcon } from './ui'

export const categoryRows = [
  ['resumo', 'registrar', 'apoio', 'grupos', 'profissionais'],
  ['diario', 'historico', 'conquistas', 'clinicas'],
] as const
export type DashboardCategory = typeof categoryRows[number][number] | 'menu'
const categoryNames: Record<DashboardCategory, string> = {
  resumo: 'Meus dias limpos', registrar: 'Registrar', apoio: 'Apoio', grupos: 'Grupos',
  profissionais: 'Profissionais', diario: 'Diário', historico: 'Histórico',
  conquistas: 'Conquistas', clinicas: 'Clínicas', menu: 'Mais opções',
}
const categoryWidths: Record<DashboardCategory, number> = {
  resumo: 360, registrar: 490, apoio: 380, grupos: 360, profissionais: 380,
  diario: 400, historico: 420, conquistas: 370, clinicas: 860, menu: 390,
}

function DailyMessage({ community, today }: { community: Community; today: string }) {
  const [index, setIndex] = useState(0)
  const custom = [...new Set([
    ...(community.message && (!community.messageDate || community.messageDate <= today) ? [community.message] : []),
    ...community.messages.filter((item) => !item.date || item.date <= today).map((item) => item.text),
  ])]
  const position = index % (custom.length + reflections.length)
  const text = position < custom.length ? custom[position] : reflections[position - custom.length].text

  useEffect(() => {
    const timer = window.setInterval(() => setIndex((value) => value + 1), 10_000)
    return () => window.clearInterval(timer)
  }, [])

  return <a className="message-panel dashboard-daily-message" href="#biblioteca"><ToyIcon name="biblioteca" /><span><strong>Mensagem do dia</strong>{text}</span></a>
}

export function Dashboard({ data, community, today, save, saveRecord, saveCommunity, floating, hideGrid, extraMenu, detail, detailKey, back, close, onPointerEnter, onPointerLeave }: {
  data: Data; community: Community; today: string; save: SaveData; saveCommunity: SaveCommunity
  extraMenu: ReactNode
  saveRecord: (entry: Entry, substance: Substance) => Promise<boolean>
  floating: { category: DashboardCategory; left: number } | null; hideGrid: boolean
  detail?: ReactNode; detailKey: string; back: () => void
  close: () => void; onPointerEnter: () => void; onPointerLeave: () => void
}) {
  const dialog = useRef<HTMLDivElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  const inDetail = Boolean(detail)

  useLayoutEffect(() => {
    if (dialog.current) dialog.current.scrollTop = 0
    if (inDetail) backButton.current?.focus({ preventScroll: true })
  }, [detailKey, inDetail])

  useLayoutEffect(() => {
    const panel = dialog.current
    if (!floating || !panel) return
    const bar = panel.closest('.extension-layout')?.querySelector('.extension-bar')
    const fit = () => {
      const width = Math.min(categoryWidths[floating.category], window.innerWidth - 10)
      panel.style.width = width + 'px'
      panel.style.left = Math.max(5, Math.min(floating.left, window.innerWidth - width - 5)) + 'px'
      panel.style.setProperty('--menu-bottom', (bar?.getBoundingClientRect().bottom ?? 48) + 'px')
    }
    fit()
    const observer = new ResizeObserver(fit)
    if (bar) observer.observe(bar)
    window.addEventListener('resize', fit)
    return () => { observer.disconnect(); window.removeEventListener('resize', fit) }
  }, [floating])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | ''>('')
  const [openCategoryIn, setOpenCategoryIn] = useState<'home' | 'floating' | null>(null)
  const registrationId = useId()
  const [selected, setSelected] = useState('')
  const [used, setUsed] = useState(false)
  const [savedSubstance, setSavedSubstance] = useState('')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [state, setState] = useState('')
  const [region, setRegion] = useState('')
  const [city, setCity] = useState('')
  const [kind, setKind] = useState('')
  const [clinicId, setClinicId] = useState('')
  const catalog = community.catalog
  const reportSubstances: Substance[] = [
    { id: 'alcool', name: 'Álcool', category: 'bebidas' },
    { id: 'cigarro', name: 'Tabaco', category: 'tabaco' },
    { id: 'maconha', name: 'Cannabis', category: 'cannabis' },
    { id: 'outras', name: 'Outras', category: 'outras' },
  ]
  const tracks = new Map(data.tracks.map((track) => [track.substance.id, track]))
  const catalogById = new Map(catalog.map((item) => [item.id, item]))
  const registrationChoices = [...catalog, ...data.tracks.filter((track) => !catalogById.has(track.substance.id)).map((track) => track.substance)]
  const counters = [
    ...reportSubstances.filter((item) => !tracks.has(item.id)).map((item) => ({ item, track: undefined })),
    ...data.tracks.map((track) => ({ item: track.substance, track })),
  ]
  const matches = registrationChoices.filter((item) => normalize(item.name + ' ' + (item.aliases ?? '')).includes(normalize(query)) &&
    (!category || inCategory(item, category)))
  const substance = matches.find((item) => item.id === selected) ?? matches[0]
  const monthEntries = data.entries.filter((entry) => entry.date.startsWith(month + '-'))
  const counts = reportSubstances.map((_, bucket) => recordedQuantity(monthEntries.filter((entry) => {
    const item = tracks.get(entry.substanceId)?.substance ?? catalogById.get(entry.substanceId)
    return (item ? recordBucket(item.category) : 3) === bucket
  })))
  const usedThisMonth = monthEntries.filter((entry) => entry.used).length
  const activeDays = data.tracks.map((track) => streak(track, data.entries, today))
  const best = longest(data, today)
  const next = [...milestones, 180, 365].find((goal) => goal > best)
  const recent = data.entries.filter((entry) => entry.used).map((entry) => entry.date).sort().at(-1)
  const clinics = community.clinics.filter((item) => item.approved)
  const candidates = clinics.filter((item) => (!state || item.state === state) &&
    (!region || regions[region]?.includes(item.state)) && (!kind || item.type === kind) && normalize(item.city).includes(normalize(city)))
  const clinic = candidates.find((item) => item.id === clinicId) ?? candidates[0]
  const stats = clinic?.stats

  const professionalCard = (limit: number, directory = false) => <section className="dashboard-card dashboard-professionals"><h2><ToyIcon name="profissionais" />Profissionais de confiança</h2>
    {community.professionals.slice(0, limit).map((item) => <a key={item.id} className="dashboard-tile dashboard-support professional-row" href={`#profissionais/${encodeURIComponent(item.id)}`}>
      <ProfessionalAvatar professional={item} />
      <span><strong>{item.name}</strong><small>{item.specialty}</small><small>{item.registry}{item.sample && ' · Perfil fictício'}</small></span>
      <ChevronRight className="professional-chevron" size={16} />
    </a>)}
    {community.professionals.length === 0 && <p>Nenhum profissional cadastrado.</p>}
    {directory && <a className="button soft" href="#profissionais">Ver profissionais</a>}
  </section>

  const registrationCard = (surface: 'home' | 'floating') => <section className="dashboard-card">
        <h2>Registrar consumo / Registrar uso</h2>
        <div className="dashboard-register">
          <div className="dashboard-stack">
            <input aria-label="Buscar substância" placeholder="Buscar substância…" value={query}
              onChange={(event) => { setQuery(event.target.value); setCategory(''); setOpenCategoryIn(null) }} />
            {categories.slice(0, 6).map((item) => {
              const isOpen = category === item.id && openCategoryIn === surface
              const listId = `${registrationId}-${surface}-${item.id}`
              return <div className="registration-category" key={item.id}>
                <button type="button" className="dashboard-tile registration-category-toggle" aria-expanded={isOpen}
                  aria-controls={isOpen ? listId : undefined} onClick={() => {
                    setCategory(item.id)
                    setQuery('')
                    setOpenCategoryIn(isOpen ? null : surface)
                  }}>
                  <SubstanceIcon item={item.id} /><span>{item.name}</span><ChevronRight size={13} />
                </button>
                {isOpen && <div id={listId} className="registration-category-list" role="group" aria-label={item.name}>
                  {matches.map((choice) => <button type="button" className="dashboard-tile" key={choice.id}
                    aria-pressed={substance?.id === choice.id} onClick={(event) => {
                      event.currentTarget.closest('.registration-category')?.querySelector('button')?.focus({ preventScroll: true })
                      setSelected(choice.id)
                      setOpenCategoryIn(null)
                    }}><SubstanceIcon item={choice} />{choice.name}</button>)}
                  <a className="dashboard-tile" href={`#registrar/nova/${item.id}`}><ToyIcon name="adicionar" />Adicionar substância</a>
                </div>}
              </div>
            })}
          </div>
          <form key={substance?.id} className="dashboard-stack" onSubmit={async (event) => {
            event.preventDefault()
            if (!substance) return
            const fields = new FormData(event.currentTarget)
            const quantity = Number(fields.get('quantity'))
            const entry = { substanceId: substance.id, date: today, used: used || quantity > 0, quantity: quantity > 0 ? quantity : undefined, observation: String(fields.get('observation') || '').trim() }
            if (await saveRecord(entry, substance)) {
              setSavedSubstance(substance.id)
              setMonth(today.slice(0, 7))
            }
          }}>
            <label>Substância<select value={substance?.id ?? ''} onChange={(event) => setSelected(event.target.value)}>{matches.length ? matches.map((item) => <SubstanceOption value={item.id} key={item.id} item={item}>{item.name}</SubstanceOption>) : <option value="">Sem resultados</option>}</select></label>
            <strong>Como foi hoje?</strong>
            <div className="dashboard-actions"><button type="button" className={used ? 'soft button' : 'primary button'} aria-pressed={!used} onClick={(event) => {
              const field = event.currentTarget.form?.elements.namedItem('quantity')
              if (field instanceof HTMLInputElement) field.value = ''
              setUsed(false)
            }}>Não usei</button><button type="button" className={used ? 'primary button' : 'soft button'} aria-pressed={used} onClick={() => setUsed(true)}>Usei</button></div>
            <label>Quantidade (opcional)<input name="quantity" type="number" inputMode="numeric" min="0" max="999" step="1"
              onChange={(event) => { if (event.currentTarget.valueAsNumber > 0) setUsed(true) }} /></label>
            <label>Observação (opcional)<GrowingTextarea rows={1} name="observation" maxLength={400} placeholder="Vontade, gatilho, situação…" /></label>
            <button className="button primary" disabled={!substance}>Salvar registro</button>
            {substance && savedSubstance === substance.id && <a className="text-link" href={`#historico/grafico/${today}`}>Ver quantidade no gráfico</a>}
          </form>
        </div>
      </section>

  const cards: Record<DashboardCategory, ReactNode> = {
    menu: <section className="dashboard-card dashboard-extra-menu"><h2>Mais opções</h2>{extraMenu}</section>,
    resumo: <section className="dashboard-card dashboard-welcome">
        <div className="dashboard-hero">
          <span className="dashboard-sunlight" aria-hidden="true" />
          <span className="dashboard-toys" aria-hidden="true"><span /><span /></span>
          <h1>Olá, Guerreiro!</h1><p>Cada dia limpo é uma nova vitória!</p>
        </div>
        <CleanTunnelCard since={cleanSince(data)} saveStart={(since) => save({ ...data, cleanClock: { since, definedAt: Date.now() } }, 'Tempo limpo atualizado.')} />
        <h2>Meus dias limpos</h2>
        <div className="dashboard-counters">{counters.map(({ item, track }) => {
          return <a className="dashboard-tile" key={item.id} href={track ? `#uso/${encodeURIComponent(item.id)}` : item.id === 'outras' ? '#registrar/nova/outras' : `#registrar/${item.id}`}>
            <SubstanceIcon item={item} /><span>{item.name}<strong>{track ? `${streak(track, data.entries, today)} dias` : 'Começar'}</strong></span>
          </a>
        })}</div>
        <DailyMessage community={community} today={today} />
      </section>,
    registrar: registrationCard('home'),
    apoio: <section className="dashboard-card"><h2><ToyIcon name="apoio" />Apoio e Acolhimento</h2>
        <p><strong>Você não está sozinho!</strong><br />Conte com redes de apoio confiáveis.</p>
        <a className="dashboard-tile dashboard-support" href="https://www.na.org.br/linha-de-ajuda/"><span className="support-logo na">NA</span><span><strong>Narcóticos Anônimos</strong><small>Acolhimento e informações sobre reuniões.</small></span></a>
        <a className="dashboard-tile dashboard-support" href="#apoio"><ToyIcon name="apoio" /><span><strong>CVV – Centro de Valorização da Vida</strong><small>Apoio emocional gratuito e sigiloso.</small></span></a>
      </section>,
    grupos: <section className="dashboard-card"><h2><ToyIcon name="grupos" />Grupos de Apoio</h2>
        <a className="dashboard-tile dashboard-support" href="#grupos"><ToyIcon name="whatsapp" /><span><strong>Grupos no WhatsApp</strong><small>Grupos de apoio, partilha e recuperação.</small></span></a>
        <a className="dashboard-tile dashboard-support" href="#grupos/facebook"><ToyIcon name="facebook" /><span><strong>Grupos no Facebook</strong><small>Comunidades de apoio e orientação.</small></span></a>
      </section>,
    profissionais: professionalCard(3),

    diario: <section className="dashboard-card dashboard-diary"><Diary data={data} today={today} save={save} compact /></section>,
    historico: <section className="dashboard-card"><div className="dashboard-heading"><h2><ToyIcon name="historico" />Meu Histórico</h2><input aria-label="Mês do histórico" type="month" value={month} max={today.slice(0, 7)} onChange={(event) => setMonth(event.target.value || today.slice(0, 7))} /></div>
        <strong>Quantidades informadas no mês</strong>
        <div className="dashboard-chart">{reportSubstances.map((item, index) => <div key={item.id}><strong>{counts[index]}</strong><i style={{ height: 3 + counts[index] / Math.max(1, ...counts) * 66 }} /><SubstanceIcon item={item} /><small>{item.name}</small></div>)}</div>
        <div className="dashboard-actions"><a className="dashboard-tile" href={`#historico/grafico/${month}-01`}><ToyIcon name="diario" /><span>Maior período<strong>{best} dias</strong></span></a><a className="dashboard-tile" href={`#historico/registros/${recent || month + '-01'}`}><span>Última recaída<strong>{recent ? formatDate(recent) : 'Sem registro'}</strong></span></a></div>
        {monthEntries.length > 0 && <a className="text-link" href={`#historico/registros/${month}-01`}>{monthEntries.length} {monthEntries.length === 1 ? 'registro' : 'registros'} · {usedThisMonth} com uso</a>}
      </section>,
    conquistas: <section className="dashboard-card"><h2><ToyIcon name="conquistas" />Minhas Conquistas</h2><p>Cada marco registra uma etapa da sua jornada.</p>
        <div className="dashboard-medals">{milestones.map((goal) => <img key={goal} src={art(`medalha-${goal}-3d`)} alt={`${goal} dias`} />)}</div>
        <a className="message-panel green" href="#conquistas"><ToyIcon name="economia" /><span>Economia conquistada<strong>{money.format(data.tracks.reduce((total, track, index) => total + track.dailyCost * activeDays[index], 0))}</strong></span></a>
        <a className="message-panel lavender" href="#conquistas"><ToyIcon name="meta" /><span>Próxima meta<strong>{next ? `Rumo aos ${next} dias!` : 'Marcos conquistados'}</strong></span></a>
      </section>,
    clinicas: <section className="dashboard-card dashboard-clinics"><h2><ToyIcon name="clinicas" />Clínicas de Reabilitação</h2>
        <div className="dashboard-clinic-grid">
          <div className="dashboard-stack"><strong>Encontre clínicas e comunidades terapêuticas</strong>
            <label>Estado<select value={state} onChange={(event) => setState(event.target.value)}><option value="">Selecione o estado</option>{(region ? regions[region] : states).map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Região<select value={region} onChange={(event) => { setRegion(event.target.value); setState('') }}><option value="">Selecione a região</option>{Object.keys(regions).map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Cidade<input placeholder="Selecione a cidade" value={city} onChange={(event) => setCity(event.target.value)} /></label>
            <label>Tipo<select value={kind} onChange={(event) => setKind(event.target.value)}><option value="">Todos os tipos</option>{clinicTypes.map((item) => <option key={item}>{item}</option>)}</select></label>
            <a className="button primary" href={`#clinicas/busca/${encodeURIComponent(new URLSearchParams({ state, region, city, type: kind }).toString())}`}>Buscar clínicas</a>
          </div>
          {clinic ? <><div className="dashboard-stack">
            {(clinic.sample || clinic.photo) && <img className="dashboard-clinic-photo" src={clinic.sample ? art('clinica-frente') : clinic.photo} alt="" />}
            <strong>{clinic.name}</strong>{clinic.sample && <small>Perfil demonstrativo</small>}<small>{clinic.type}</small><small>{clinic.address}</small>
            {candidates.length > 1 && <select aria-label="Clínica em destaque" value={clinic.id} onChange={(event) => setClinicId(event.target.value)}>{candidates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}
            <a className="button primary" href={`#clinica/${clinic.id}`}>Ver clínica</a>
          </div><div className="dashboard-stack dashboard-review"><ClinicReview key={clinic.id} clinic={clinic} data={community} save={saveCommunity} compact /></div>
          <div className="dashboard-stack"><h3><ToyIcon name="historico" />Estatísticas da Clínica</h3>
            {stats ? <><div className="dashboard-actions"><span className="dashboard-tile">Voluntárias <strong>{stats.voluntary}</strong></span><span className="dashboard-tile">Involuntárias <strong>{stats.involuntary}</strong></span></div>
            <div className="dashboard-stats"><span className="dashboard-donut"><strong>{stats.voluntary + stats.involuntary}</strong></span><div>{admissionCategories.map((item, index) => <small key={item}>{item} · {stats.shares[index]}%</small>)}</div></div></> : <p>Sem estatísticas.</p>}
            <a href={`#estatisticas-clinica/${clinic.id}`}>Ver estatísticas</a>
          </div></> : <p>Nenhuma clínica encontrada.</p>}
        </div>
      </section>,
  }

  return <>
    {!hideGrid && <div className="dashboard">
    {categoryRows.map((row, index) => <div className={'dashboard-row ' + (index === 0 ? 'dashboard-top' : 'dashboard-bottom')} key={row[0]}>
      {row.map((category) => <Fragment key={category}>{cards[category]}</Fragment>)}
    </div>)}
    </div>}
    {floating && <div ref={dialog} role="dialog" className="dashboard-float" data-category={floating.category} aria-label={categoryNames[floating.category]}
      onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}
      onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); close() } }}>
      <button className="dashboard-close" type="button" onClick={close} aria-label="Fechar cartão">×</button>
      <div className="dashboard dashboard-single" key={floating.category}>
        {detail ? <section className="dashboard-card dashboard-detail">
          <button ref={backButton} type="button" className="button soft dashboard-back" onClick={back}><ArrowLeft size={16} /> Voltar</button>
          <div className="dashboard-detail-content" key={detailKey}>{detail}</div>
        </section> : floating.category === 'profissionais' ? professionalCard(community.professionals.length, true)
          : floating.category === 'registrar' ? registrationCard('floating')
          : floating.category === 'apoio' ? <section className="dashboard-card dashboard-detail-content"><Support /></section>
          : cards[floating.category]}
      </div>
    </div>}
  </>
}
