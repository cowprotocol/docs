# Widget source and validation evidence — 2026-11-11/12

## Published API authority

Installed exact npm artifacts and inspected their declarations and implementation. npm metadata did not supply gitHead, so the source commit below is not claimed as the npm build commit. `package-lock.json` records exact tarballs/integrities and the complete graph.

- [@cowprotocol/widget-lib 4.15.0](https://www.npmjs.com/package/@cowprotocol/widget-lib/v/4.15.0): `types.d.ts`, `cowSwapWidget.d.ts`, `cowSwapWidget.constants.d.ts`, `urlUtils.d.ts`, `index.js`/`index.cjs`. Verified required appCode; handler signatures; full-object update behavior; style/URL/iframe behavior; loading timeout/error callbacks; captured origin and appCode; sandbox/permissions/referrer attributes. `trustedOrigin` is declared but is not read to override the origin derived from iframe.src in this implementation. Width/height JSDoc mentions defaults that are not assigned on omission in the actual code/browser probe.
- [@cowprotocol/widget-react 3.3.5](https://www.npmjs.com/package/@cowprotocol/widget-react/v/3.3.5): `lib/CowSwapWidget.d.ts`, `index.js`, package peer dependencies. Verified React **19.1.2** exact peer, actual component props, update effects, creation/error paths and cleanup under StrictMode. The example pins React DOM to the same release. Callback replacement is not a general handler API; example handlers are stable and provider identity uses a remount key.
- [@cowprotocol/events 4.18.1](https://www.npmjs.com/package/@cowprotocol/events/v/4.18.1): `types/events.d.ts`, `types/widgetEvents.d.ts`, `types/trade.d.ts`, `types/orders.d.ts`, `types/transactions.d.ts`, `types/toastMessages.d.ts` and emitter implementation. Verified all nine `CowWidgetEvents` names, discriminated payload map, partial trade fields, bigint amounts and subscription replacement. Old `CowEvents` imports from widget-lib are not the published API used here.
- [@cowprotocol/iframe-transport 2.3.15](https://www.npmjs.com/package/@cowprotocol/iframe-transport/v/2.3.15): `index.js`, provider bridge/types, source/origin transport. Verified five forwarded provider event names, RPC response/error handling, removeListener cleanup, strict remote source/origin checks and the loopback source-matching exception.
- widget-lib's locked SDK dependency is **@cowprotocol/cow-sdk 9.3.3**. SDK chain enums/payload types are not treated as proof of every hosted Widget network/product combination. The example and live smoke use Ethereum swap only; an EVM provider interface is not evidence for Solana wallet integration.

## Official source reconciliation

Official `cowprotocol/cowswap` develop source fetched at commit **`6c149fdcb76a5e4f89a6068f751b46792a221052`**:

- [Widget types](https://github.com/cowprotocol/cowswap/blob/6c149fdcb76a5e4f89a6068f751b46792a221052/libs/widget-lib/src/types.ts), [DOM implementation](https://github.com/cowprotocol/cowswap/blob/6c149fdcb76a5e4f89a6068f751b46792a221052/libs/widget-lib/src/cowSwapWidget.ts), [URL handling](https://github.com/cowprotocol/cowswap/blob/6c149fdcb76a5e4f89a6068f751b46792a221052/libs/widget-lib/src/urlUtils.ts).
- [React component](https://github.com/cowprotocol/cowswap/blob/6c149fdcb76a5e4f89a6068f751b46792a221052/libs/widget-react/src/lib/CowSwapWidget.tsx).
- [IframeTransport](https://github.com/cowprotocol/cowswap/blob/6c149fdcb76a5e4f89a6068f751b46792a221052/libs/iframe-transport/src/IframeTransport.ts), [provider bridge](https://github.com/cowprotocol/cowswap/blob/6c149fdcb76a5e4f89a6068f751b46792a221052/libs/iframe-transport/src/iframeRpcProvider/IframeRpcProviderBridge.ts).
- [Frontend trade validator](https://github.com/cowprotocol/cowswap/blob/6c149fdcb76a5e4f89a6068f751b46792a221052/apps/cowswap-frontend/src/modules/tradeFormValidation/services/validateTradeForm.ts): `tokenPairConstraints` blocks matching sell→buy pairs with matching chains and case-insensitive addresses, contrary to the old guide's allowlist claim. Reversing direction is not implicitly blocked.
- The local official-source checkout at `d87fa6ad7445051a1c7d5e98b0130a5920c81306` was useful for navigation and reviewing frontend style/slippage/parent-origin behavior. Published declarations and freshly fetched files above take precedence where newer fields differ. The old guide's fee policy was not rewritten; the canonical `docs/governance/fees/partner-fee.md` remains the explanation linked by the Widget guides.

## Confirmed transport limitation and bounded workaround

The installed transport registers wrapper functions with `addEventListener`, but its RPC disconnect path removes the original callback rather than those wrappers. A browser test against the **actual published package** reproduces **two provider RPC calls for one iframe request after raw in-place `updateProvider()`**. Provider `removeListener` does remove the five wallet-forwarding callbacks.

The application helper avoids that active duplicate path by destroying/recreating the Widget when provider identity changes, so the trusted source Window changes. The React example uses the supported component with a provider-identity key. Tests verify one active request and zero forwarded wallet-event subscriptions on the previous provider after replacement/unmount. Inactive parent RPC wrappers can still be retained by the upstream release; no claim of complete window-listener reclamation or unlimited leak-free SPA remounts is made. No dependency patch or ad-hoc message relay is taught.

The source/origin tests use a mocked frame at the actual reviewed HTTPS origin and reject both wrong-origin and wrong-source messages. A separate probe confirms the package's loopback exception still requires matching origin. Test-only protocol fixtures are not production forwarding code.

## Browser evidence and limits

- Build/typecheck uses TypeScript 5.9.3 and Vite 8.3.8; browser tests use Playwright 1.65.0. Local checks use Node 24 on macOS and an existing Chromium selected via `PLAYWRIGHT_CHROMIUM_EXECUTABLE`; CI is configured for Node 22 with the pinned Playwright browser, not observed remotely.
- Deterministic mock-frame tests exercise actual published DOM/React components, params/listeners, StrictMode, provider/errors/events, origin policy, repeated lifecycle, 1280px/360px layouts and loading error handling. They replace the remote document/network boundary, not the Widget implementation.
- Separate **live remote-render smoke passed for DOM and React at 1280px and 360px**, loading the actual `https://swap.cow.fi` iframe without intercepting it. The disconnected Connect wallet control, configured token pair, real trade-parameter messages and non-overflowing host layout were observed. Screenshots were visually inspected; no docs deployment/preview snapshots were refreshed.
- The hosted app supplied its own amount default although the host omitted amounts. Its remote quote/loading state was not validated as a usable trading quote. Rendering/event communication is not proof of liquidity, approval/signature behavior, order acceptance or settlement.
- No user wallet was connected; no spending approval, real signature, order or trade was performed. Synthetic providers return empty accounts/read-only RPC responses and reject signing methods. No real wallet extension or funded key is involved in automated checks. Safe App starter remains outside the batch.
