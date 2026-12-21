import React, { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import clsx from 'clsx'
import Link from '@docusaurus/Link'
import { useLocation } from '@docusaurus/router'
import { useActiveDocContext, useLayoutDocsSidebar } from '@docusaurus/plugin-content-docs/client'
import { ThemeClassNames, useThemeConfig } from '@docusaurus/theme-common'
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

type DocSidebarItem = {
  type: 'docSidebar'
  sidebarId: string
  label?: string
  docsPluginId?: string
}

function isDocSidebarItem(item: unknown): item is DocSidebarItem {
  return (
    typeof item === 'object' &&
    item !== null &&
    'type' in item &&
    item.type === 'docSidebar' &&
    'sidebarId' in item &&
    typeof item.sidebarId === 'string'
  )
}

function DocSidebarNavLink({
  sidebarId,
  label,
  docsPluginId,
  pathname,
  onNavigate,
}: {
  sidebarId: string
  label?: string
  docsPluginId?: string
  pathname: string
  onNavigate?: () => void
}) {
  const { activeDoc } = useActiveDocContext(docsPluginId)
  const sidebarLink = useLayoutDocsSidebar(sidebarId, docsPluginId).link

  if (!sidebarLink) {
    throw new Error(`Sidebar "${sidebarId}" has no landing page`)
  }

  const active =
    activeDoc?.sidebar === sidebarId ||
    (sidebarId === 'build' && activeDoc?.sidebar === 'buildSolana')
  const currentPath = pathname.replace(/\/$/, '')
  const linkPath = sidebarLink.path.replace(/\/$/, '')

  return (
    <Link
      className={styles.navLink}
      to={sidebarLink.path}
      onClick={onNavigate}
      aria-current={active ? (currentPath === linkPath ? 'page' : 'location') : undefined}
    >
      {label ?? sidebarLink.label}
    </Link>
  )
}

function NavigationLinks({
  pathname,
  onNavigate,
}: {
  pathname: string
  onNavigate?: () => void
}) {
  const { items } = useThemeConfig().navbar
  const sidebarItems = items.filter(isDocSidebarItem)

  return (
    <>
      {sidebarItems.map(({ sidebarId, label, docsPluginId }) => (
        <DocSidebarNavLink
          key={sidebarId}
          sidebarId={sidebarId}
          label={label}
          docsPluginId={docsPluginId}
          pathname={pathname}
          onNavigate={onNavigate}
        />
      ))}
    </>
  )
}

function isSearchShortcut(event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>) {
  if (event.altKey) {
    return false
  }
  return (
    (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) ||
    (event.key === '/' && !event.ctrlKey && !event.metaKey)
  )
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
    if (event.key === 'Escape' || event.key === 'Tab' || isSearchShortcut(event)) {
      if (event.key === 'Escape' || (event.key === 'Tab' && event.shiftKey)) {
        event.preventDefault()
        event.stopPropagation()
      }
      closeMenu()
      return
    }

    const items = Array.from(menu.current?.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]') ?? [])
    const current = items.findIndex((item) => item === document.activeElement)
    if (event.key === ' ' && current >= 0) {
      event.preventDefault()
      items[current]?.click()
      return
    }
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
      <div
        id={menuId}
        className={styles.appsMenu}
        ref={menu}
        role="menu"
        aria-label="CoW apps"
        hidden={!open}
        onMouseDown={(event) => {
          // Clicking inner popup padding should not move focus out of the active menu item to body.
          if (event.target === menu.current) {
            event.preventDefault()
          }
        }}
      >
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
    <Link className={styles.brand} to="/" aria-label="CoW Protocol Docs home" onClick={onNavigate}>
      <CowProtocolLogo className={styles.brandWordmark} aria-hidden="true" focusable="false" />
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
  shown,
  close,
}: {
  id: string
  pathname: string
  shown: boolean
  close: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const drawerContentRef = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const backdropPointerDown = useRef(false)
  const pendingRevealCleanup = useRef<(() => void) | null>(null)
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
      pendingRevealCleanup.current?.()
      pendingRevealCleanup.current = null
      dialog.close()
      style.overflow = previousOverflow
    }
  }, [shown])

  function handleDrawerContentClick(event: React.MouseEvent<HTMLDivElement>) {
    const target = event.target instanceof Element ? event.target : null
    const trigger = target?.closest('.menu__list-item-collapsible, .menu__link--sublist')
    const item = trigger?.closest('li.menu__list-item')
    const container = drawerContentRef.current
    if (!item || !container || !item.classList.contains('menu__list-item--collapsed')) {
      return
    }

    pendingRevealCleanup.current?.()

    const reveal = () => {
      if (!container.isConnected || !item.isConnected || item.classList.contains('menu__list-item--collapsed')) {
        return
      }
      const containerRect = container.getBoundingClientRect()
      const itemRect = item.getBoundingClientRect()
      if (itemRect.bottom <= containerRect.bottom) {
        return
      }
      const overflow = itemRect.bottom - containerRect.bottom + 16
      const maxShift = Math.max(0, itemRect.top - containerRect.top - 12)
      const delta = Math.min(overflow, maxShift)
      if (delta > 0) {
        container.scrollTop += delta
      }
    }

    let cleanedUp = false
    let timerId = 0
    let observer: ResizeObserver | null = null

    const stopOnUserScroll = () => cleanup()

    const cleanup = () => {
      if (cleanedUp) return
      cleanedUp = true
      if (timerId) window.clearTimeout(timerId)
      observer?.disconnect()
      container.removeEventListener('wheel', stopOnUserScroll)
      container.removeEventListener('touchstart', stopOnUserScroll)
      pendingRevealCleanup.current = null
    }

    pendingRevealCleanup.current = cleanup

    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(reveal)
      observer.observe(item)
    }
    container.addEventListener('wheel', stopOnUserScroll, { passive: true, once: true })
    container.addEventListener('touchstart', stopOnUserScroll, { passive: true, once: true })
    timerId = window.setTimeout(() => {
      reveal()
      cleanup()
    }, 550)
  }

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
      onPointerDown={(event) => {
        backdropPointerDown.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (backdropPointerDown.current && event.target === event.currentTarget) {
          close()
        }
        backdropPointerDown.current = false
      }}
      onKeyDown={(event) => {
        // Close the drawer before the search dialog enters the top layer.
        if (isSearchShortcut(event)) {
          close()
        }
      }}
    >
      <div className={styles.drawerPanel}>
        <div className={styles.drawerHeader}>
          <Brand onNavigate={close} />
          <div className={styles.drawerActions}>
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
        <div
          ref={drawerContentRef}
          className={styles.drawerContent}
          onClickCapture={handleDrawerContentClick}
        >
          <nav className={styles.drawerLinks} aria-label="Documentation sections">
            <NavigationLinks pathname={pathname} onNavigate={close} />
          </nav>
          {docsMenu && (
            <nav className={clsx('menu', styles.docsMenu)} aria-label="Documentation pages">
              {docsMenu}
            </nav>
          )}
        </div>
        <div className={styles.drawerFooter}>
          <TradeLink />
        </div>
      </div>
    </dialog>
  )
}

export default function Navbar() {
  const location = useLocation()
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
            <NavigationLinks pathname={location.pathname} />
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
        shown={shown}
        close={toggle}
      />
    </>
  )
}
