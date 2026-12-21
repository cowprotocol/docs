# CoW Widget — pinned DOM and React examples

Node.js 22.12+ or 24; npm. Default DOM page `/`, React variant `/react.html`.

```sh
npm ci --ignore-scripts
npm run build
npm run dev
```

The sources shown by the docs are the files compiled here. `src/config.ts` selects Ethereum swap only, standalone mode, no partner fee, no host wallet, and an explicit responsive container. Amounts are omitted; the remote app may still provide a default and request indicative quotes. The host does not read `window.ethereum`, ask for accounts, approve spending or submit trades. Do not connect a real wallet during the read-only smoke checks.

Pinned core versions: widget-lib 4.15.0, widget-react 3.3.5, events 4.18.1, iframe-transport 2.3.15 (locked transitively), React/React DOM 19.1.2. React is the wrapper's exact peer; keep this project separate from the docs application's React 18. All transitive packages are locked. Vite/TypeScript/Playwright are pinned too.

Files:

- `index.html`, `src/main.ts`: plain DOM entry.
- `react.html`, `src/react.tsx`, `src/ReactWidget.tsx`: actual React component under StrictMode.
- `src/dom.ts`: lifecycle helper around the actual library; retains full params, replaces listener lists, remounts for captured initialization/provider changes and destroys its owned instance.
- `src/config.ts`, `src/events.ts`, `src/style.css`: shared configuration, actual event payload typing and example-only CSS.
- `tests/`: synthetic frame/provider harness, deterministic package behavior tests and separate optional live smoke. Test protocol messages are fixture code, not application forwarding to copy.
- `SOURCES.md`: exact evidence and known upstream limitations.

Browser checks:

```sh
npx playwright install chromium
npm test
```

`npm test` compiles/builds both entries and runs deterministic Chromium tests. Only loopback requests and intercepted mock Widget frames are allowed. The tests use the installed real packages to cover mount/update/dispose, replacement/unsubscription, actual origin/source checks, provider RPC/errors/events, repeated provider changes, StrictMode, sizing and loading errors. No wallet extension or funded key is used. Screens containing “Mock widget frame” are not live CoW Swap evidence.

Optional read-only real remote embed smoke (network required):

```sh
npm run test:live
```

It visits the actual `https://swap.cow.fi` embed for DOM/React at 1280px and 360px, checks the disconnected Connect wallet control and host readiness/trade-parameter status, and captures screenshots in `test-results/`. It never clicks Connect, Approve, Sign or Swap. This proves rendering and event communication, not quote quality, trading or settlement. For a preinstalled compatible Chromium, `PLAYWRIGHT_CHROMIUM_EXECUTABLE` can select its executable; CI installs the browser associated with the pinned Playwright release.

In the docs checkout `npm run test:widget` creates a clean temporary project, installs the lock, builds and runs the same mock-frame tests. Set `INSTALL_WIDGET_BROWSER=1` to install Chromium/system dependencies there (used by CI). CI does not run live remote tests.

Provider integration is optional and requires an existing user-authorized EVM provider with `removeListener`. The package forwards accounts/chain/disconnect events itself. The helper's `setProvider()` remounts on a provider change. Disconnecting with popups disabled pauses the frame until the host reconnects a wallet. The React component uses a provider-identity key and a stable listener array. Do not auto-select or connect a browser wallet. See the docs at `/build/widget/events-and-wallet-provider`.

Known release limit: raw in-place `updateProvider()` causes duplicate RPC processing in iframe-transport 2.3.15, reproduced by a dedicated test. Remounting avoids that active duplicate-request path. Destruction detaches wallet event forwarding, but inactive parent RPC message wrappers can remain; this project does not claim zero retained window listeners across unlimited SPA mount cycles. Verify an upstream fix before relying on that lifecycle indefinitely. Base URL/origin/callback changes require controlled recreation; no custom postMessage relay is implemented.

Runtime needs a browser, a usable container, network access and CSP `frame-src` permission for the reviewed frame origin. Preserve the library's sandbox/referrer/allow attributes; inspect actual network/style-policy errors. The hosted application's deployment can change independently of the pinned host packages. Safe App starter, Solana wallet integration and a funded-trade test are outside this example.
