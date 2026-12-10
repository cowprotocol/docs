import {
  createCowSwapWidget,
  type CowSwapWidgetParams,
  type CowSwapWidgetProps,
  type EthereumProvider,
} from '@cowprotocol/widget-lib'
import type { CowWidgetEventListeners } from '@cowprotocol/events'

// Most EIP-1193 wallets have this cleanup method;
// the published provider type does not require it.
export type ManagedProvider = EthereumProvider & {
  removeListener(event: string, handler: (...args: unknown[]) => void): void
}
export function requireManagedProvider(provider?: EthereumProvider): void {
  if (provider &&
      typeof (provider as Partial<ManagedProvider>).removeListener !== 'function') {
    throw new Error(
      'Choose a provider with removeListener so wallet subscriptions can be cleaned up.',
    )
  }
}

export function mountWidget(container: HTMLElement, initial: CowSwapWidgetProps) {
  let current = initial.params
  let provider = initial.provider
  let currentListeners = initial.listeners
  let disposed = false
  requireManagedProvider(provider)
  const create = () => {
    if (current.disableWindowOpen && !provider && current.standaloneMode === false) {
      container.textContent =
        'Wallet disconnected. Reconnect using the app’s wallet control.'
      return
    }
    const widget = createCowSwapWidget(container, {
      ...initial, params: current, provider, listeners: currentListeners,
      enableSafeSdkBridge: false, // Safe App starter is a separate integration.
    })
    widget.iframe.title = 'CoW Swap trading widget'
    return widget
  }
  let widget = create()
  const remount = () => {
    widget?.destroy()
    widget = undefined
    widget = create()
  }
  return {
    updateParams(patch: Partial<CowSwapWidgetParams>) {
      if (disposed) return
      const next = { ...current, ...patch }
      if (next.disableWindowOpen && next.standaloneMode !== false) {
        throw new Error('Disabling popups requires host-wallet mode.')
      }
      // These affect captured origin/activation/sandbox state in the pinned release.
      const recreate =
        next.baseUrl !== current.baseUrl ||
        next.trustedOrigin !== current.trustedOrigin ||
        next.appCode !== current.appCode ||
        next.disableWindowOpen !== current.disableWindowOpen
      current = next
      if (!widget) return // Keep changes for the next host-wallet connection.
      if (recreate) remount()
      else widget.updateParams(current) // library takes a COMPLETE object, not a patch
    },
    updateListeners(next: CowWidgetEventListeners = []) {
      if (disposed) return
      currentListeners = next
      widget?.updateListeners(next) // replaces the old list; [] unsubscribes all app handlers
    },
    setProvider(next?: ManagedProvider) {
      if (disposed || provider === next) return
      requireManagedProvider(next)
      provider = next
      // Disabling popups requires host-wallet mode even while disconnected.
      current = { ...current, standaloneMode: !next && !current.disableWindowOpen }
      // Avoid pinned transport's duplicate RPC listeners on in-place updateProvider().
      // Remounting changes the source Window. See SOURCES.md for the residual cleanup limit.
      remount()
    },
    destroy() {
      if (disposed) return
      disposed = true
      if (widget) widget.destroy()
      else container.textContent = ''
      widget = undefined
    },
  }
}
