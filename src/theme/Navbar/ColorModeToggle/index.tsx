import React from 'react'
import { translate } from '@docusaurus/Translate'
import { useColorMode, useThemeConfig } from '@docusaurus/theme-common'
import useIsBrowser from '@docusaurus/useIsBrowser'
import type { Props } from '@theme/Navbar/ColorModeToggle'
import styles from './styles.module.css'

export default function NavbarColorModeToggle({ className }: Props) {
  const { disableSwitch } = useThemeConfig().colorMode
  const { colorMode, setColorMode } = useColorMode()
  const isBrowser = useIsBrowser()

  if (disableSwitch) {
    return null
  }

  const nextMode = colorMode === 'dark' ? 'light' : 'dark'
  let label = translate({ id: 'theme.navbar.colorModeToggle.label', message: 'Switch color mode' })

  if (isBrowser) {
    label =
      nextMode === 'light'
        ? translate({ id: 'theme.navbar.colorModeToggle.light', message: 'Switch to light mode' })
        : translate({ id: 'theme.navbar.colorModeToggle.dark', message: 'Switch to dark mode' })
  }

  return (
    <div className={className}>
      <button
        className={styles.toggle}
        type="button"
        disabled={!isBrowser}
        aria-label={label}
        onClick={() => setColorMode(nextMode)}
      >
        <svg className={styles.sun} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
        </svg>
        <svg className={styles.moon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M21 13.35A9 9 0 0 1 10.65 3 9 9 0 1 0 21 13.35Z" />
        </svg>
      </button>
    </div>
  )
}
