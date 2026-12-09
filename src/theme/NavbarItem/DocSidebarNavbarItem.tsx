import React from 'react'
import {useActiveDocContext, useLayoutDocsSidebar} from '@docusaurus/plugin-content-docs/client'
import DefaultNavbarItem from '@theme/NavbarItem/DefaultNavbarItem'
import type {Props} from '@theme/NavbarItem/DocSidebarNavbarItem'

// Based on Docusaurus 3.9.2's DocSidebarNavbarItem: keep its route resolution and
// desktop/mobile renderers, but treat both chain sidebars as the Build audience.
// Re-check this small swizzle against upstream when upgrading Docusaurus.
export default function DocSidebarNavbarItem({sidebarId, label, docsPluginId, ...props}: Props) {
  const {activeDoc} = useActiveDocContext(docsPluginId)
  const sidebarLink = useLayoutDocsSidebar(sidebarId, docsPluginId).link
  if (!sidebarLink) throw new Error(`Sidebar "${sidebarId}" has no landing page`)
  const active = activeDoc?.sidebar === sidebarId ||
    (sidebarId === 'build' && activeDoc?.sidebar === 'buildSolana')

  return (
    <DefaultNavbarItem
      exact
      {...props}
      isActive={() => active}
      aria-current={active ? 'true' : undefined}
      label={label ?? sidebarLink.label}
      to={sidebarLink.path}
    />
  )
}
