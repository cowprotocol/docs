import React from 'react'
import Link from '@docusaurus/Link'
import {useActiveDocContext} from '@docusaurus/plugin-content-docs/client'
import {useLocation} from '@docusaurus/router'
import useIsBrowser from '@docusaurus/useIsBrowser'
import pairs from './chain-counterparts.json'

const counterparts = new Map(Object.entries(pairs).flatMap(([evm, solana]) => [[evm, solana], [solana, evm]] as const))

export type ChainSwitchConfig = {
  active: string
  tracks: Record<string, {label: string; href: string}>
}

export function ChainSwitch({config, tabIndex, onNavigate, labelOverview}: {
  config: ChainSwitchConfig
  labelOverview?: boolean
  tabIndex?: number
  onNavigate?: (label: string, href: string) => void
}) {
  const {activeDoc, activeVersion} = useActiveDocContext(undefined)
  const {pathname, search, hash} = useLocation()
  const isBrowser = useIsBrowser()
  const otherId = activeDoc && counterparts.get(activeDoc.id)
  const counterpart = activeVersion?.docs.find(doc => doc.id === otherId)

  return (
    <nav className="cow-chain-switch" aria-label="Build ecosystem">
      {Object.entries(config.tracks).map(([key, {label, href: overview}]) => {
        const current = key === config.active
        const href = current ? pathname + (isBrowser ? search + hash : '') : counterpart?.path ?? overview
        return (
          <Link
            key={key}
            to={href}
            autoAddBaseUrl={!current && !counterpart}
            tabIndex={tabIndex}
            aria-current={current ? 'true' : undefined}
            title={labelOverview && !current && !counterpart ? `${label} overview` : undefined}
            aria-label={labelOverview && !current && !counterpart ? `${label} overview` : undefined}
            onClick={() => onNavigate?.(label, href)}>
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
