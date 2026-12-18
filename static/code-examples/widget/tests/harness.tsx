// TEST ONLY: synthetic providers; never used by either production entry point.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createCowSwapWidget, widgetIframeTransport, sanitizeWidgetBaseUrl } from '@cowprotocol/widget-lib'
import { CowWidgetEvents, type CowWidgetEventListeners } from '@cowprotocol/events'
import { mountWidget, type ManagedProvider } from '../src/dom'
import { params } from '../src/config'
import { WidgetPanel } from '../src/ReactWidget'
class FixtureProvider implements ManagedProvider {
  events = new Map<string, Set<(...args: unknown[]) => void>>()
  calls: string[] = []
  on(event: string, handler: unknown) {
    const set = this.events.get(event) ?? new Set()
    set.add(handler as (...args: unknown[]) => void); this.events.set(event, set)
  }
  removeListener(event: string, handler: (...args: unknown[]) => void) { this.events.get(event)?.delete(handler) }
  emit(event: string, value: unknown) { this.events.get(event)?.forEach(fn => fn(value)) }
  count() { return [...this.events.values()].reduce((n, set) => n + set.size, 0) }
  async request<T>({ method }: { method: string }): Promise<T> {
    this.calls.push(method)
    if (method === 'eth_chainId') return '0x1' as T
    if (method === 'eth_accounts') return [] as T
    throw { code: 4001, message: 'Synthetic rejection; no wallet was used' }
  }
}
const a = new FixtureProvider(), b = new FixtureProvider()
const host = document.querySelector<HTMLElement>('#host')!
let widget: ReturnType<typeof mountWidget>
let raw: ReturnType<typeof createCowSwapWidget>
let root: ReturnType<typeof createRoot> | undefined
const received: unknown[] = []
const appListeners = (): CowWidgetEventListeners => [{ event: CowWidgetEvents.ON_TOAST_MESSAGE, handler: (event: { message: string }) => received.push(event.message) }]
const test = {
  a, b, received, widgetIframeTransport, sanitizeWidgetBaseUrl,
  mount(provider?: ManagedProvider) {
    widget?.destroy()
    widget = mountWidget(host, { params: { ...params, standaloneMode: !provider }, provider,
      listeners: appListeners(), onReady: () => received.push('ready'), onLoadingError: () => received.push('loading-error'), enableSafeSdkBridge: false })
  },
  update: (patch: object) => widget.updateParams(patch),
  replaceListeners: () => widget.updateListeners(appListeners()),
  clearListeners: () => widget.updateListeners([]),
  provider: (provider?: ManagedProvider) => widget.setProvider(provider),
  destroy: () => widget.destroy(),
  // Deliberate raw updateProvider probe documents the pinned package limitation.
  rawMount() { raw?.destroy(); raw = createCowSwapWidget(host, { params: { ...params, standaloneMode: false }, provider: a, enableSafeSdkBridge: false }) },
  rawUpdate() { raw.updateProvider(b) },
  rawDestroy() { raw.destroy() },
  rawDefault() { raw?.destroy(); raw = createCowSwapWidget(host, { params: { appCode: 'default-inspection' }, enableSafeSdkBridge: false }) },
  renderReact(provider?: ManagedProvider) {
    root ??= createRoot(document.querySelector('#react')!)
    root.render(<StrictMode><WidgetPanel provider={provider} /></StrictMode>)
  },
  unmountReact() { root?.unmount(); root = undefined },
}
;(window as unknown as { test: typeof test }).test = test
