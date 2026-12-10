import React from 'react'
import Link from '@docusaurus/Link'
import {
  ArrowRight,
  AppWindow,
  Blocks,
  BookOpen,
  Braces,
  Code2,
  Coins,
  Cpu,
  FileCode2,
  Gavel,
  Link2,
  ListTree,
  Network,
  PenLine,
  ShieldCheck,
  Terminal,
  TriangleAlert,
  Vault,
  type LucideIcon,
} from 'lucide-react'
import {useDocsData} from '@docusaurus/plugin-content-docs/client'

// Building blocks for the hand-written landing pages.
// Pages are addressed by doc id (`doc`), so a link keeps working when a URL changes.

const icons: Record<string, LucideIcon> = {
  api: Terminal,
  blocks: Blocks,
  book: BookOpen,
  braces: Braces,
  code: Code2,
  coins: Coins,
  contract: FileCode2,
  errors: TriangleAlert,
  gavel: Gavel,
  glossary: ListTree,
  link: Link2,
  network: Network,
  safe: Vault,
  shield: ShieldCheck,
  sign: PenLine,
  solver: Cpu,
  widget: AppWindow,
}

// Each icon has a tone. The default palette ignores it; the brand palette maps the
// tones to its colour pairs, so an integration keeps its colour on every page.
const tones: Record<string, 'purple' | 'blue' | 'orange' | 'lime' | 'yellow'> = {
  api: 'blue',
  book: 'purple',
  braces: 'blue',
  code: 'lime',
  coins: 'lime',
  contract: 'purple',
  errors: 'orange',
  glossary: 'purple',
  link: 'yellow',
  network: 'lime',
  safe: 'orange',
  solver: 'yellow',
  widget: 'purple',
}

function SolanaMark({size = 20}: {size?: number}): React.ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M5.6 15.8a.9.9 0 0 1 .64-.26h13.55a.45.45 0 0 1 .32.77l-2.71 2.71a.9.9 0 0 1-.64.26H3.21a.45.45 0 0 1-.32-.77l2.71-2.71Zm0-10.82a.9.9 0 0 1 .64-.26h13.55a.45.45 0 0 1 .32.77L17.4 8.2a.9.9 0 0 1-.64.26H3.21a.45.45 0 0 1-.32-.77L5.6 4.98Zm11.8 5.38a.9.9 0 0 0-.64-.26H3.21a.45.45 0 0 0-.32.77l2.71 2.71a.9.9 0 0 0 .64.26h13.55a.45.45 0 0 0 .32-.77l-2.71-2.71Z" />
    </svg>
  )
}

function Icon({name, size = 20}: {name: string; size?: number}): React.ReactNode {
  if (name === 'solana') return <SolanaMark size={size} />
  const Component = icons[name]
  if (!Component) throw new Error(`Unknown card icon "${name}"`)
  return <Component size={size} strokeWidth={1.75} aria-hidden="true" />
}

function useTarget(doc?: string, to?: string): string {
  const {versions} = useDocsData(undefined)
  if (to) return to
  const target = versions[0]?.docs.find(({id}) => id === doc)
  if (!target) throw new Error(`Unknown documentation link target: ${doc}`)
  return target.path
}

export function Hero({
  eyebrow,
  title,
  lead,
  actions,
  children,
}: {
  eyebrow?: string
  title: string
  lead: string
  actions?: React.ReactNode
  children?: React.ReactNode
}): React.ReactNode {
  return (
    <section className="cow-hero">
      <div>
        {eyebrow && <div className="cow-hero__eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p className="cow-hero__lead">{lead}</p>
        {actions && <div className="cow-hero__actions">{actions}</div>}
      </div>
      {children && <div>{children}</div>}
    </section>
  )
}

export function Action({
  doc,
  to,
  label,
  primary,
}: {
  doc?: string
  to?: string
  label: string
  primary?: boolean
}): React.ReactNode {
  return (
    <Link className={`cow-btn ${primary ? 'cow-btn--solid' : 'cow-btn--ghost'}`} to={useTarget(doc, to)}>
      {label}
      {primary && <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />}
    </Link>
  )
}

export function Flow({children}: {children: React.ReactNode}): React.ReactNode {
  return <ol className="cow-flow">{children}</ol>
}

export function FlowStep({icon, title, desc}: {icon: string; title: string; desc: string}): React.ReactNode {
  return (
    <li>
      <span className="cow-flow__icon">
        <Icon name={icon} />
      </span>
      <span>
        <span className="cow-flow__title">{title}</span>
        <span className="cow-flow__desc">{desc}</span>
      </span>
    </li>
  )
}

export function Cards({children, cols}: {children: React.ReactNode; cols?: 2 | 3 | 4}): React.ReactNode {
  return <div className={`cow-cards ${cols && cols !== 3 ? `cow-cards--${cols}` : ''}`}>{children}</div>
}

export function Card({
  title,
  desc,
  tag,
  icon,
  compact,
  doc,
  to,
}: {
  title: string
  desc?: string
  tag?: string
  icon?: string
  compact?: boolean
  doc?: string
  to?: string
}): React.ReactNode {
  return (
    <Link className={`cow-card ${compact ? 'cow-card--compact' : ''}`} to={useTarget(doc, to)}>
      {icon && (
        <span className={`cow-card__icon cow-card__icon--${tones[icon] ?? 'purple'}`}>
          <Icon name={icon} size={compact ? 18 : 20} />
        </span>
      )}
      {tag && <span className="cow-card__tag">{tag}</span>}
      <span className="cow-card__title">{title}</span>
      {desc && <span className="cow-card__desc">{desc}</span>}
      <ArrowRight className="cow-card__arrow" size={18} strokeWidth={1.75} aria-hidden="true" />
    </Link>
  )
}

export function Steps({children}: {children: React.ReactNode}): React.ReactNode {
  return <ol className="cow-steps">{children}</ol>
}

export function Step({title, children}: {title: string; children: React.ReactNode}): React.ReactNode {
  return (
    <li>
      <span className="cow-step__title">{title}</span>
      <span className="cow-step__body">{children}</span>
    </li>
  )
}

export function TrackBanner({
  icon,
  title,
  desc,
  label,
  doc,
  to,
}: {
  icon?: string
  title: string
  desc: string
  label: string
  doc?: string
  to?: string
}): React.ReactNode {
  return (
    <aside className="cow-track-banner" aria-label={title}>
      <div className="cow-track-banner__lead">
        {icon && (
          <span className="cow-track-banner__icon">
            <Icon name={icon} />
          </span>
        )}
        <div className="cow-track-banner__copy">
          <span className="cow-track-banner__title">{title}</span>
          <span className="cow-track-banner__desc">{desc}</span>
        </div>
      </div>
      <Link className="cow-btn cow-btn--solid cow-track-banner__cta" to={useTarget(doc, to)}>
        {label}
        <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
      </Link>
    </aside>
  )
}

export function DocLink({doc, children}: {doc: string; children: React.ReactNode}): React.ReactNode {
  return <Link to={useTarget(doc)}>{children}</Link>
}
