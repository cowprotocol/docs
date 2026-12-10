import React, { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import Link from '@docusaurus/Link'
import useDocusaurusContext from '@docusaurus/useDocusaurusContext'
import ArrowIcon from '@site/static/img/cowfi/arrow-right-circular.svg'
import CowDaoLogo from '@site/static/img/cowfi/logo-cowdao.svg'

import FooterAnimation from './FooterAnimation'
import { FOOTER_DESCRIPTION, FOOTER_NAV_COLUMNS, PRODUCT_LOGO_LINKS, SOCIAL_LINKS } from './footer.constants'
import styles from './styles.module.css'

export default function Footer() {
  const { siteConfig } = useDocusaurusContext()
  const buildYear =
    typeof siteConfig.customFields?.buildYear === 'number' ? siteConfig.customFields.buildYear : 2026
  const [isExpanded, setIsExpanded] = useState(true)
  const footerRef = useRef<HTMLElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const expandAction = useRef<'scroll' | 'focus' | null>(null)
  const contentId = useId()

  useEffect(() => {
    if (!isExpanded || !expandAction.current) {
      return
    }
    const action = expandAction.current
    expandAction.current = null
    if (action === 'focus') {
      contentRef.current?.querySelector<HTMLAnchorElement>('a[href]')?.focus()
      return
    }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    contentRef.current?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' })
  }, [isExpanded])

  function toggleFooter(event: MouseEvent<HTMLButtonElement>) {
    expandAction.current = !isExpanded ? (event.detail === 0 ? 'focus' : 'scroll') : null
    setIsExpanded(!isExpanded)
  }

  return (
    <footer className={styles.footer} data-expanded={isExpanded} ref={footerRef}>
      <div id={contentId} ref={contentRef} className={styles.contentWrapper} hidden={!isExpanded}>
        <div className={styles.content}>
          <div className={styles.descriptionSection}>
            <CowDaoLogo className={styles.daoLogo} role="img" aria-label="CoW DAO" focusable="false" />
            <p className={styles.description}>{FOOTER_DESCRIPTION}</p>
            <div className={styles.socialLinks}>
              {SOCIAL_LINKS.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  className={styles.socialLink}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                >
                  <Icon aria-hidden="true" focusable="false" />
                </a>
              ))}
            </div>
          </div>

          <nav className={styles.navColumns} aria-label="Footer">
            {FOOTER_NAV_COLUMNS.map((column) => (
              <div className={styles.navColumn} key={column[0].title}>
                {column.map(({ title, links }) => (
                  <div className={styles.linkGroup} key={title}>
                    <h2 className={styles.sectionTitle}>{title}</h2>
                    <ul className={styles.linkList}>
                      {links.map(({ label, href }) => (
                        <li key={label}>
                          <Link to={href} className={styles.navLink}>
                            {label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
          </nav>
        </div>

        <FooterAnimation />
      </div>

      <div className={styles.bottom}>
        <p className={styles.copyright}>© CoW DAO - {buildYear}</p>
        <div className={styles.productLogos}>
          {PRODUCT_LOGO_LINKS.map(({ label, href, Logo }) => (
            <a
              key={label}
              className={styles.productLink}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Visit the ${label} website`}
            >
              <Logo aria-hidden="true" focusable="false" />
            </a>
          ))}
        </div>
        <button
          type="button"
          className={styles.toggle}
          onClick={toggleFooter}
          aria-controls={contentId}
          aria-expanded={isExpanded}
          aria-label={isExpanded ? 'Collapse footer' : 'Expand footer'}
        >
          <ArrowIcon aria-hidden="true" focusable="false" />
        </button>
      </div>
    </footer>
  )
}
