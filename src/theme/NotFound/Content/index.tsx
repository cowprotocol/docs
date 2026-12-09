import React from 'react'
import clsx from 'clsx'
import Link from '@docusaurus/Link'
import Heading from '@theme/Heading'
import type {Props} from '@theme/NotFound/Content'
import styles from './styles.module.css'

export default function NotFoundContent({className}: Props) {
  return (
    <main className={clsx(styles.page, className)}>
      <Heading as="h1">Page not found</Heading>
      <p>Check the address or find the page in the docs.</p>
      <div className={styles.actions}>
        <Link className="cow-btn cow-btn--solid" to="/">Docs home</Link>
        <Link className="cow-btn cow-btn--ghost" to="/search">Search docs</Link>
      </div>
      <p className={styles.shortcut}>
        Open search with <kbd>⌘K</kbd> or <kbd>Ctrl+K</kbd>.
      </p>
      <nav className={styles.sections} aria-label="Documentation sections">
        <ul>
          <li><Link to="/cow-protocol">Protocol</Link></li>
          <li><Link to="/build">Build</Link></li>
          <li><Link to="/solvers">Solvers</Link></li>
          <li><Link to="/reference">Reference</Link></li>
          <li><Link to="/governance">Governance</Link></li>
        </ul>
      </nav>
    </main>
  )
}
