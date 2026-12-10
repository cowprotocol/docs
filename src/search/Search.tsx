import React, {useEffect, useMemo, useRef, useState} from 'react'
import Link from '@docusaurus/Link'
import useBaseUrl from '@docusaurus/useBaseUrl'
import {Search as SearchIcon} from 'lucide-react'
import {searchDocuments} from './rank.mjs'
import styles from './styles.module.css'

type Document = typeof import('@generated/local-docs-search/default/index.json').default[number]

type Props = {
  query: string
  onQuery: (value: string) => void
  compact?: boolean
  readOnly?: boolean
  onNavigate?: () => void
}

export default function Search({query, onQuery, compact, readOnly, onNavigate}: Props) {
  const [index, setIndex] = useState<Document[]>()
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const searchUrl = useBaseUrl('/search')
  useEffect(() => {
    let active = true
    import('@generated/local-docs-search/default/index.json')
      .then(data => { if (active) setIndex(data.default) })
      .catch(() => { if (active) setLoadError(true) })
    return () => { active = false }
  }, [attempt])
  const results = useMemo(() => searchDocuments(index ?? [], query, compact ? 7 : undefined), [index, query, compact])

  function navigateResults(event: React.KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return
    const links = Array.from(list.current?.querySelectorAll('a') ?? [])
    if (!links.length) return
    const position = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (document.activeElement !== input.current && position === -1) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = event.key === 'ArrowDown' ? position + 1 : position === -1 ? links.length - 1 : position - 1
      if (next < 0 || next >= links.length) input.current?.focus()
      else links[next].focus()
    } else if (compact && event.key === 'Enter' && document.activeElement === input.current) {
      event.preventDefault()
      links[0].click()
    }
  }

  let status = ''
  if (loadError) status = 'The search index could not be loaded.'
  else if (query.trim() && !index) status = 'Loading search index…'
  else if (query.trim() && !results.length) status = 'No matching pages.'
  else if (results.length) status = `${results.length} matching ${results.length === 1 ? 'page' : 'pages'} shown.`

  return (
    <div className={compact ? styles.compactRoot : undefined} onKeyDown={navigateResults}>
      <label className={styles.field}>
        <SearchIcon size={18} aria-hidden="true" />
        <input ref={input} type="search" aria-label="Search documentation" placeholder="Search documentation"
          value={query} readOnly={readOnly} onChange={event => onQuery(event.target.value)} autoFocus={compact} />
      </label>
      <div role="status" className={compact && results.length ? styles.visuallyHidden : styles.status}>{status}</div>
      {loadError && <button type="button" onClick={() => { setLoadError(false); setAttempt(attempt + 1) }}>Retry search</button>}
      {results.length > 0 && (
        <ul className={styles.results} ref={list}>
          {results.map(hit => (
            <li key={hit.href}><Link to={hit.href} onClick={onNavigate}>
              <small>{hit.sectionPath}</small>
              <strong>{hit.title}{hit.heading && <> › {hit.heading}</>}</strong>
              {hit.snippet && <span>{hit.snippet}</span>}
            </Link></li>
          ))}
        </ul>
      )}
      {compact && results.length > 0 && (
        <Link className={styles.more} to={searchUrl + '?q=' + encodeURIComponent(query)} onClick={onNavigate}>
          See all results
        </Link>
      )}
    </div>
  )
}
