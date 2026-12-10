import { useCallback, useEffect, useRef, useState } from 'react'
import { CowSwapWidget, type CowSwapWidgetParams } from '@cowprotocol/widget-react'
import { params as defaults } from './config'
import { listeners } from './events'
import { requireManagedProvider, type ManagedProvider } from './dom'

const providerIds = new WeakMap<ManagedProvider, number>()
let sequence = 0
function providerKey(provider?: ManagedProvider) {
  if (!provider) return 'standalone'
  if (!providerIds.has(provider)) providerIds.set(provider, ++sequence)
  return `provider-${providerIds.get(provider)}`
}
export function WidgetPanel({ provider }: { provider?: ManagedProvider }) {
  requireManagedProvider(provider)
  const section = useRef<HTMLElement>(null)
  const [status, setStatus] = useState('Loading widget…')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [visible, setVisible] = useState(true)
  const [epoch, setEpoch] = useState(0)
  const [eventListeners] = useState(() => listeners(setStatus))
  const onReady = useCallback(() => setStatus('Widget ready'), [])
  const onLoadingError = useCallback(
    () => setStatus('Widget did not become ready; check network/CSP, then remount'),
    [],
  )
  const key = `${providerKey(provider)}-${epoch}`
  const params: CowSwapWidgetParams = { ...defaults, theme, standaloneMode: !provider }
  useEffect(() => {
    section.current?.querySelector('iframe')
      ?.setAttribute('title', 'CoW Swap trading widget')
  }, [key, visible])
  return <>
    <nav aria-label="Widget demo controls">
      <button onClick={() => setTheme('dark')}>Dark theme</button>
      <button onClick={() => setVisible(false)}>Unmount</button>
      <button onClick={() => { setEpoch(n => n + 1); setVisible(true) }}>Remount</button>
    </nav>
    <p role="status" aria-live="polite">{status}</p>
    <section ref={section} aria-label="CoW Swap trading">
      {visible && (
        <CowSwapWidget
          key={key}
          params={params}
          provider={provider}
          listeners={eventListeners}
          onReady={onReady}
          onLoadingError={onLoadingError}
          enableSafeSdkBridge={false}
        />
      )}
    </section>
  </>
}
