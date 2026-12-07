import { useEffect, useLayoutEffect, useRef } from 'react'
import type { CSSProperties, ReactNode, TextareaHTMLAttributes } from 'react'
import { ChevronRight, CircleUserRound, Info, X } from 'lucide-react'
import { catalog, categories } from './model'
import type { Category, Substance } from './model'
import type { Professional } from './community'

export const art = (name: string) => `./arte/${name}.png`

const toySubstances = new Set([
  'alucinogenos', 'bebidas', 'cachaca', 'cannabis', 'cocaina', 'crack', 'depressores', 'drinks',
  'ecstasy', 'espumante', 'gin', 'inalantes', 'licor', 'medicamentos', 'narguile', 'opioides',
  'outras', 'rum', 'sinteticas', 'tabaco', 'tequila', 'vinho-branco', 'vinho-tinto', 'vodka', 'whisky',
])

export function ToyIcon({ name, className = '' }: { name: string; className?: string }) {
  return <span className={`toy-icon ${className}`} aria-hidden="true"><img src={art(`icones-3d/${name}`)} alt="" /></span>
}

const examplePortraits: Record<string, string> = {
  'demo-carlos-mendes': 'carlos-mendes',
  'demo-ana-ribeiro': 'ana-ribeiro',
  'demo-paulo-almeida': 'paulo-almeida',
  'demo-luciana-torres': 'luciana-torres',
  'demo-renato-duarte': 'renato-duarte',
}

export function ProfessionalAvatar({ professional }: { professional: Professional }) {
  const portrait = professional.sample ? examplePortraits[professional.id] : undefined
  return <span className="professional-avatar" aria-hidden="true">
    {portrait ? <img alt="" src={art(`profissionais/${portrait}`)} /> : <CircleUserRound />}
  </span>
}

function fitTextarea(field: HTMLTextAreaElement) {
  if (!field.clientWidth) return
  field.style.height = 'auto'
  const style = getComputedStyle(field)
  const borders = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)
  field.style.height = Math.ceil(field.scrollHeight + borders) + 'px'
}

export function GrowingTextarea({ className, onInput, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    const field = ref.current
    if (field) fitTextarea(field)
  }, [props.value, props.defaultValue])

  useEffect(() => {
    const field = ref.current
    if (!field) return
    let width = field.clientWidth
    const observer = new ResizeObserver(() => {
      if (width === field.clientWidth) return
      width = field.clientWidth
      fitTextarea(field)
    })
    observer.observe(field)
    return () => observer.disconnect()
  }, [])

  return <textarea {...props} ref={ref} className={className ? `growing-textarea ${className}` : 'growing-textarea'}
    onInput={(event) => {
      const field = event.currentTarget
      fitTextarea(field)
      if (field.selectionEnd === field.value.length) {
        const scroller = field.closest<HTMLElement>('.dashboard-float, main')
        if (scroller) {
          const overflow = field.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom
          if (overflow > 0) scroller.scrollTop += overflow + 4
        }
      }
      onInput?.(event)
    }} />
}

function substanceIconPath(item: Category | Substance) {
  const category = typeof item === 'string' ? item : item.category
  const icon = typeof item === 'string' ? undefined : item.icon || catalog.find((entry) => entry.id === item.id)?.icon
  const source = icon || categories.find((entry) => entry.id === category)?.icon || 'outras'
  return art(toySubstances.has(source) ? `icones-3d/${source}` : source)
}

export function SubstanceIcon({ item }: { item: Category | Substance }) {
  return <span className="substance-icon"><img src={substanceIconPath(item)} alt="" width="39" height="39" /></span>
}

export function SubstanceOption({ item, value, children }: { item: Category | Substance; value: string; children: string }) {
  const iconUrl = new URL(substanceIconPath(item), document.baseURI).href
  return <option className="substance-option" value={value}
    style={{ '--select-option-icon': `url(${JSON.stringify(iconUrl)})` } as CSSProperties}>{children}</option>
}

export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="page-heading"><h1>{title}</h1>{children && <p>{children}</p>}</header>
}

export function Callout({ children, green = false }: { children: ReactNode; green?: boolean }) {
  return <div className={`callout ${green ? 'green' : ''}`}><Info size={20} /><div>{children}</div></div>
}

export function LinkRow({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return <a className="panel link-row" href={href}>{icon}<div>{children}</div><ChevronRight size={19} /></a>
}

export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="dialog" aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); close() }}>
    <header className="dialog-heading"><h2 id="dialog-title">{title}</h2><button className="icon-button" aria-label="Fechar" onClick={close}><X size={21} /></button></header>
    {children}
  </dialog>
}
