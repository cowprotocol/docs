import React from 'react'
import {useThemeConfig, ErrorCauseBoundary} from '@docusaurus/theme-common'
import {splitNavbarItems, useNavbarMobileSidebar} from '@docusaurus/theme-common/internal'
import NavbarItem, {type Props as NavbarItemConfig} from '@theme/NavbarItem'
import NavbarColorModeToggle from '@theme/Navbar/ColorModeToggle'
import SearchBar from '@theme/SearchBar'
import NavbarMobileSidebarToggle from '@theme/Navbar/MobileSidebar/Toggle'
import NavbarLogo from '@theme/Navbar/Logo'
import NavbarSearch from '@theme/Navbar/Search'

// Two-row header.
//   Row 1: logo · search aligned with the docs column · links and theme toggle
//   Row 2: one tab per audience (the navbar items with position: 'left')
// On small screens row 2 is hidden; the same items live in the mobile drawer.
//
// Based on the stock Navbar/Content of Docusaurus 3.9. It imports from
// @docusaurus/theme-common/internal, so re-check it when upgrading Docusaurus.

function NavbarItems({items}: {items: NavbarItemConfig[]}): React.ReactNode {
  return (
    <>
      {items.map((item, i) => (
        <ErrorCauseBoundary
          key={i}
          onError={(error) =>
            new Error(
              `A theme navbar item failed to render.
Please double-check the following navbar item (themeConfig.navbar.items) of your Docusaurus config:
${JSON.stringify(item, null, 2)}`,
              {cause: error},
            )
          }>
          <NavbarItem {...item} />
        </ErrorCauseBoundary>
      ))}
    </>
  )
}

export default function NavbarContent(): React.ReactNode {
  const mobileSidebar = useNavbarMobileSidebar()
  const items = useThemeConfig().navbar.items as NavbarItemConfig[]
  const [tabs, actions] = splitNavbarItems(items)

  return (
    <div className="cow-nav">
      <div className="cow-nav__top">
        <div className="cow-nav__brand">
          {!mobileSidebar.disabled && <NavbarMobileSidebarToggle />}
          <NavbarLogo />
        </div>
        <div className="cow-nav__search">
          <NavbarSearch>
            <SearchBar />
          </NavbarSearch>
        </div>
        <div className="cow-nav__actions">
          <NavbarItems items={actions} />
          <NavbarColorModeToggle />
        </div>
      </div>
      <div className="cow-nav__sections">
        <nav className="cow-nav__tabs" aria-label="Sections">
          <NavbarItems items={tabs} />
        </nav>
      </div>
    </div>
  )
}
