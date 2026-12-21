import React, {useEffect} from 'react'
import {useDocsSidebar} from '@docusaurus/plugin-content-docs/client'
import {ChainSwitch, type ChainSwitchConfig} from '@site/src/components/prototype/ChainSwitch'
import Content from '@theme-original/DocSidebar/Desktop/Content'
import type {Props} from '@theme/DocSidebar/Desktop/Content'

const contextAboveActiveItem = 64

export default function DocSidebarDesktopContent(props: Props) {
  const sidebarName = useDocsSidebar()?.name
  const [firstItem, ...listItems] = props.sidebar
  const switchConfig = firstItem?.type === 'html'
    ? firstItem.customProps?.chainSwitch as ChainSwitchConfig | undefined
    : undefined

  // On first load of any sidebar, scroll the menu (not the page) so the current
  // item is in view. Long sidebars such as Build and Reference start fully open.
  useEffect(() => {
    const menu = document.querySelector<HTMLElement>('.theme-doc-sidebar-container nav.menu')
    if (!menu?.clientHeight) return

    const active = menu.querySelector('a[aria-current="page"]')
    if (!active) return

    const viewport = menu.getBoundingClientRect()
    const item = active.getBoundingClientRect()
    if (item.top >= viewport.top && item.bottom <= viewport.bottom) return

    // Assign the menu offset directly so the article and keyboard focus stay put.
    menu.scrollTop += item.top - viewport.top - contextAboveActiveItem
    // Docusaurus keeps the desktop menu mounted between pages in the same sidebar.
  }, [sidebarName])

  if (!switchConfig) return <Content {...props} />
  return (
    <>
      <div className="cow-sidebar-chain-switch">
        <ChainSwitch config={switchConfig} labelOverview />
      </div>
      <Content {...props} sidebar={listItems} />
    </>
  )
}
