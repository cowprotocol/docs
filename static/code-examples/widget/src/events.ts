import { CowWidgetEvents, type CowWidgetEventListeners } from '@cowprotocol/events'

export type Report = (message: string) => void
export function listeners(report: Report): CowWidgetEventListeners {
  return [
    {
      event: CowWidgetEvents.ON_CHANGE_TRADE_PARAMS,
      handler: event => report(
        `Pair: ${event.sellToken?.symbol ?? 'unset'} → ` +
        `${event.buyToken?.symbol ?? 'unset'}`,
      ),
    },
    {
      event: CowWidgetEvents.ON_TOAST_MESSAGE,
      handler: event => report(event.message),
    },
    {
      event: CowWidgetEvents.ON_POSTED_ORDER,
      handler: event => report(
        `Posted ${event.orderUid} on ${event.chainId}; ` +
        'settlement remains to be verified',
      ),
    },
    {
      event: CowWidgetEvents.ON_FULFILLED_ORDER,
      handler: event => report(
        `Widget reports fulfilled ${event.order.uid}; ` +
        'verify settlement independently',
      ),
    },
  ]
}
// Use textContent / React text, never innerHTML for event-supplied messages.
