import React, { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import clsx from 'clsx'
import Link from '@docusaurus/Link'
import { useLocation } from '@docusaurus/router'
import useRouteContext from '@docusaurus/useRouteContext'
import { ThemeClassNames } from '@docusaurus/theme-common'
import { useNavbarMobileSidebar, useNavbarSecondaryMenu } from '@docusaurus/theme-common/internal'
import SearchBar from '@theme/SearchBar'
import AppsIcon from '@site/static/img/cowfi/menu-grid-dots.svg'
import CowDaoLogo from '@site/static/img/cowfi/logo-cowdao.svg'
import CowSwapLogo from '@site/static/img/cowfi/logo-cowswap.svg'
import CowProtocolLogo from '@site/static/img/cowfi/logo-cowprotocol.svg'
import CowIcon from '@site/static/img/cowfi/logo-icon-cow.svg'
import ArrowIcon from '@site/static/img/cowfi/arrow-right.svg'
import GitHubIcon from '@site/static/img/cowfi/icon-social-github.svg'
import HamburgerIcon from '@site/static/img/cowfi/menu-hamburger.svg'
import CloseIcon from '@site/static/img/cowfi/x.svg'
import ColorModeToggle from './ColorModeToggle'
import styles from './styles.module.css'

const cowSwapUrl = 'https://swap.cow.fi/'

const apps = [
  { name: 'CoW DAO', href: 'https://cow.fi/', Logo: CowDaoLogo },
  { name: 'CoW Swap', href: cowSwapUrl, Logo: CowSwapLogo, external: true, className: styles.swapApp },
  {
    name: 'CoW Protocol',
    href: 'https://cow.fi/cow-protocol',
    Logo: CowProtocolLogo,
    external: true,
    className: styles.protocolApp,
  },
]

const navigationItems = [
  {
    label: 'Protocol',
    to: '/cow-protocol',
    section: '/cow-protocol',
    categories: ['/category/integrate'],
  },
  {
    label: 'Concepts',
    to: '/category/concepts',
    section: '/cow-protocol/concepts',
    categories: [
      '/category/benefits',
      '/category/flash-loans',
      '/category/how-it-works',
      '/category/introduction',
      '/category/order-types',
    ],
  },
  {
    label: 'Tutorials',
    to: '/category/tutorials',
    section: '/cow-protocol/tutorials',
    categories: ['/category/solver'],
  },
  {
    label: 'Reference',
    to: '/category/technical-reference',
    section: '/cow-protocol/reference',
    categories: [
      '/category/apis',
      '/category/contracts',
      '/category/core',
      '/category/programmatic',
      '/category/sdks',
    ],
  },
  {
    label: 'Governance',
    to: '/governance',
    section: '/governance',
    categories: [],
  },
]

function matchesSection(pathname: string, section: string) {
  return pathname === section || pathname.startsWith(`${section}/`)
}

function NavigationLinks({
  pathname,
  isDocsRoute,
  onNavigate,
}: {
  pathname: string
  isDocsRoute: boolean
  onNavigate?: () => void
}) {
  const path = pathname.replace(/\/$/, '')
  // Only match docs routes so 404s under a section stay consistent with static /404.html SSR.
  const activeItem = isDocsRoute
    ? navigationItems.reduce<string | undefined>(
        (active, { to, section, categories }) =>
          path === to || matchesSection(path, section) || categories.includes(path) ? to : active,
        undefined,
      )
    : undefined

  return navigationItems.map(({ label, to }) => (
    <Link
      key={to}
      className={styles.navLink}
      to={to}
      onClick={onNavigate}
      aria-current={activeItem === to ? (path === to ? 'page' : 'location') : undefined}
    >
      {label}
    </Link>
  ))
}

function AppsSwitcher() {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const focusLastItem = useRef(false)

  function showMenu(lastItem = false) {
    focusLastItem.current = lastItem
    setOpen(true)
  }

  function closeMenu() {
    setOpen(false)
    trigger.current?.focus()
  }

  useEffect(() => {
    if (!open) {
      return
    }

    const items = menu.current?.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]')
    if (items) {
      items[focusLastItem.current ? items.length - 1 : 0]?.focus()
    }

    function handleOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('pointerdown', handleOutsideClick)
    return () => document.removeEventListener('pointerdown', handleOutsideClick)
  }, [open])

  function handleMenuKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (!open) {
      return
    }
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
      }
      closeMenu()
      return
    }

    const items = Array.from(menu.current?.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]') ?? [])
    const current = items.findIndex((item) => item === document.activeElement)
    let next: number

    switch (event.key) {
      case 'ArrowDown':
        next = (current + 1) % items.length
        break
      case 'ArrowUp':
        next = current < 0 ? items.length - 1 : (current - 1 + items.length) % items.length
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = items.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    items[next]?.focus()
  }

  return (
    <div
      className={styles.apps}
      ref={container}
      onKeyDown={handleMenuKeys}
      onBlur={(event) => {
        // Ignore null relatedTarget (WebKit button clicks); pointerdown handles outside clicks.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false)
        }
      }}
    >
      <button
        type="button"
        tabIndex={0}
        className={clsx(styles.iconButton, styles.appsButton)}
        ref={trigger}
        aria-label="CoW apps"
        aria-controls={menuId}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : showMenu())}
        onKeyDown={(event) => {
          if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault()
            showMenu(event.key === 'ArrowUp')
          }
        }}
      >
        <AppsIcon aria-hidden="true" focusable="false" />
      </button>
      <div id={menuId} className={styles.appsMenu} ref={menu} role="menu" aria-label="CoW apps" hidden={!open}>
        {apps.map(({ name, href, Logo, external, className }) => (
          <a
            key={name}
            className={clsx(styles.appItem, className)}
            role="menuitem"
            tabIndex={-1}
            aria-label={name}
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            onClick={closeMenu}
          >
            <Logo className={styles.appLogo} aria-hidden="true" focusable="false" />
            {external && <ArrowIcon className={styles.externalArrow} aria-hidden="true" focusable="false" />}
          </a>
        ))}
      </div>
    </div>
  )
}

function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link className={styles.brand} to="/" aria-label="CoW DAO Docs home" onClick={onNavigate}>
      <CowDaoLogo className={styles.brandWordmark} aria-hidden="true" focusable="false" />
      <CowIcon className={styles.brandIcon} aria-hidden="true" focusable="false" />
      <span className={styles.docsPill}>Docs</span>
    </Link>
  )
}

function TradeLink() {
  return (
    <a className={styles.tradeLink} href={cowSwapUrl} target="_blank" rel="noopener noreferrer">
      Trade on CoW Swap
      <ArrowIcon className={styles.externalArrow} aria-hidden="true" focusable="false" />
    </a>
  )
}

function MobileDrawer({
  id,
  pathname,
  isDocsRoute,
  shown,
  close,
}: {
  id: string
  pathname: string
  isDocsRoute: boolean
  shown: boolean
  close: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const { content: docsMenu } = useNavbarSecondaryMenu()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!shown || !dialog) {
      return
    }

    dialog.showModal()
    closeButton.current?.focus()

    const { style } = document.body
    const previousOverflow = style.overflow
    style.overflow = 'hidden'

    return () => {
      dialog.close()
      style.overflow = previousOverflow
    }
  }, [shown])

  return (
    <dialog
      id={id}
      ref={dialogRef}
      className={styles.drawer}
      aria-label="Navigation menu"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          close()
        }
      }}
      onKeyDown={({ key, ctrlKey, metaKey }) => {
        // Let DocSearch open above the page after the drawer leaves the top layer.
        if (key === '/' || ((ctrlKey || metaKey) && key.toLowerCase() === 'k')) {
          close()
        }
      }}
    >
      <div className={styles.drawerPanel}>
        <div className={styles.drawerHeader}>
          <Brand onNavigate={close} />
          <div className={styles.drawerActions}>
            <ColorModeToggle />
            <button
              type="button"
              ref={closeButton}
              className={styles.iconButton}
              aria-label="Close navigation menu"
              onClick={close}
            >
              <CloseIcon aria-hidden="true" focusable="false" />
            </button>
          </div>
        </div>
        {shown && (
          <div className={styles.drawerContent}>
            <nav className={styles.drawerLinks} aria-label="Documentation sections">
              <NavigationLinks pathname={pathname} isDocsRoute={isDocsRoute} onNavigate={close} />
            </nav>
            {docsMenu && (
              <nav className={clsx('menu', styles.docsMenu)} aria-label="Documentation pages">
                {docsMenu}
              </nav>
            )}
          </div>
        )}
        <div className={styles.drawerFooter}>
          <TradeLink />
        </div>
      </div>
    </dialog>
  )
}

export default function Navbar() {
  const location = useLocation()
  const routeContext = useRouteContext()
  const isDocsRoute = routeContext.plugin.name === 'docusaurus-plugin-content-docs'
  const previousLocation = useRef(location)
  const mobileToggleRef = useRef<HTMLButtonElement>(null)
  const { shown, toggle } = useNavbarMobileSidebar()
  const drawerId = useId()

  useEffect(() => {
    if (previousLocation.current !== location) {
      previousLocation.current = location
      if (shown) {
        toggle()
      }
    }
  }, [location, shown, toggle])

  return (
    <>
      <nav
        className={clsx(ThemeClassNames.layout.navbar.container, 'navbar navbar--fixed-top', styles.navbar)}
        aria-label="Main navigation"
      >
        <div className={styles.bar}>
          <AppsSwitcher key={location.pathname} />
          <Brand />
          <div className={styles.desktopLinks}>
            <NavigationLinks pathname={location.pathname} isDocsRoute={isDocsRoute} />
          </div>
          <div className={styles.utilities}>
            <div className={styles.search}>
              <SearchBar />
            </div>
            <div className={styles.desktopUtilities}>
              <a
                className={styles.iconButton}
                href="https://github.com/cowprotocol"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
              >
                <GitHubIcon aria-hidden="true" focusable="false" />
              </a>
              <ColorModeToggle />
              <TradeLink />
            </div>
            <button
              type="button"
              ref={mobileToggleRef}
              className={clsx(styles.iconButton, styles.mobileToggle)}
              aria-label="Toggle navigation menu"
              aria-haspopup="dialog"
              aria-controls={drawerId}
              aria-expanded={shown}
              onClick={() => {
                if (!shown) {
                  // WebKit does not focus buttons on click; establish a return target for dialog close.
                  mobileToggleRef.current?.focus({ preventScroll: true })
                }
                toggle()
              }}
            >
              {shown ? (
                <CloseIcon aria-hidden="true" focusable="false" />
              ) : (
                <HamburgerIcon aria-hidden="true" focusable="false" />
              )}
            </button>
          </div>
        </div>
      </nav>
      <MobileDrawer
        id={drawerId}
        pathname={location.pathname}
        isDocsRoute={isDocsRoute}
        shown={shown}
        close={toggle}
      />
    </>
  )
}
