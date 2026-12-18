import React from 'react'
import {ChainSwitch, type ChainSwitchConfig} from '@site/src/components/prototype/ChainSwitch'
import OriginalHtml from '@theme-original/DocSidebarItem/Html'
import type {Props} from '@theme/DocSidebarItem/Html'

// Only our chain switch is custom. Other HTML items retain the stock renderer.
// Re-check the Html item props when upgrading from Docusaurus 3.9.2.
export default function DocSidebarItemHtml(props: Props) {
  const switchConfig = props.item.customProps?.chainSwitch as ChainSwitchConfig | undefined
  if (!switchConfig) return <OriginalHtml {...props} />

  return (
    <li className={props.item.className}>
      <ChainSwitch config={switchConfig} tabIndex={props.tabIndex}
        onNavigate={(label, href) => props.onItemClick?.({type: 'link', label, href})} />
    </li>
  )
}
