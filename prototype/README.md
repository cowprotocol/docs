# Navigation prototype

This branch is a clickable prototype of a proposed new structure for the docs. The first content batch adds the EVM SDK quickstart, tracking guide, test/go-live guide and a pinned runnable TypeScript example. The second adds a self-contained raw API quickstart (now in JavaScript), full EIP-712 signing and UID recovery with pinned dependencies and offline CI. The third batch adds the Solana SDK quickstart, lifecycle/tracking page and test/launch guide, with a pinned runnable example and offline CI. The fourth batch consolidates the Widget embed/configuration/events/reference path with pinned DOM/React examples and browser checks. The fifth batch authors the protocol introduction, Intents, auction mechanism, order lifecycle and Security, with source-backed consistency corrections.

- `structure.mjs` is the whole proposal: audience tabs, parallel EVM/Solana Build sidebars, and one entry per page.
- `generate.mjs` turns it into the sidebars, a stub for every planned page, and the page metadata used by navigation and search.

```bash
yarn install
yarn start            # run the site
yarn gen:prototype    # after editing structure.mjs
```

There are two palettes. `yarn build` gives the default, the CoW brand palette (`src/css/theme-brand.css` on top of `theme.css`). `yarn build:neutral` leaves that file out and builds the neutral alternative into `build-neutral/`, so both can sit side by side; `yarn serve:neutral` serves it on port 3210.

The generator fails if an existing page is left without a decision (placed, merged or removed), so no page is lost by accident.

The prototype keeps existing URLs in place. The Solana tracking page retains the legacy SDK and raw API fragments and links to both quickstarts.

## EVM Order Book OpenAPI

`npm run gen:prototype` regenerates the endpoint pages, the index partial, sidebar and page metadata from [the checked-in snapshot](openapi/orderbook-evm.yml). This is the exact [`crates/orderbook/openapi.yml` at services `5d1c273871c06999e5f0118d0326299c8d91cdd8`](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/orderbook/openapi.yml). The [renderer](render-order-book.mjs) checks its SHA-256 `449c6d14934bcb5d7d1cff13aacb19a7e3d4fc40ae3d59cbd28c49f85905ffab`. See the [upstream license notice](openapi/COPYRIGHT.md).

With dependencies installed, generation and `npm run test:prototype` need no network. The operation pages live under `docs/cow-protocol/reference/apis/orderbook/`. Their URLs derive from the lowercase method and path segments, independent of titles and operation IDs. Include the rendered files and new checksum when deliberately changing the pin. Keep URL compatibility when changing a path. The entry still loads the original Swagger view separately. The static pages are included in the site and Markdown export. The local preview uses the existing live search index.

## Solana Order Book OpenAPI

The [Solana snapshot](openapi/orderbook-solana.yml) is the exact [`crates/solana-orderbook/openapi.yml` at services `24756395572d2ab503fe595da5ad103fb73a9082`](https://github.com/cowprotocol/services/blob/24756395572d2ab503fe595da5ad103fb73a9082/crates/solana-orderbook/openapi.yml). The [Solana renderer](render-solana-order-book.mjs) checks SHA-256 `335057cca5fa1be48e708cb93e018f78343ebc526633edeb11ace2103474d0d1`. See the [upstream license notice](openapi/COPYRIGHT.md).

`npm run gen:prototype` renders all 13 Solana operation pages under `docs/reference/apis/orderbook-solana/`, with the same method-and-path slug rule as EVM. The [authored landing](../docs/reference/apis/orderbook-solana.mdx) links every operation, and `npm run test:prototype` verifies the mapping. When updating the pin, check each landing link and reader note against the new spec and include the regenerated pages and navigation.

## TypeScript SDK references

Edit the [checked-in overview](../docs/cow-protocol/reference/sdks/cow-sdk/README.mdx) at its original path. The `prestart`, `prebuild` and `prebuild:neutral` hooks check that it is readable and leave it untouched. With dependencies installed, use the ordinary `npm start` and `npm run build` offline. `npm run test:prototype` exercises all three hooks with network fetching disabled. The archived [umbrella README at 9.3.3](https://unpkg.com/@cowprotocol/cow-sdk@9.3.3/README.md) matches the old locally fetched README body byte for byte.

The [low-level package reference](../docs/reference/sdks/low-level.mdx) uses the EVM swap lockfile versions of common, config and contracts-ts. The Solana lockfile selects contracts-ts 4.1.0 transitively. Run the allowance fixture with the EVM swap lock and run both swap fixture suites offline with `npm_config_offline=true` where the dependencies are cached.

## Earlier batch validation

Validate the inline JavaScript in the API quickstart with `npm run test:evm-api` (Node.js 22 or later). Offline checks do not establish live settlement. Generator tests run with `npm run test:prototype`. Regeneration must be byte-stable.

Historical second-batch validation of the former Python example (2026-11-11): a clean Python 3.14 install passed dependency checks and all 24 offline tests; root typecheck and all 8 generator tests passed; two generator runs were byte-identical; `git diff --check` passed. Brand and neutral builds passed using the saved README after the standard prebuild failed DNS for `raw.githubusercontent.com`. Built HTML retains the Solana fragment pointers and serves the exact Python source. No funded-wallet or live trading QA was run; Linux CI is configured but has not been observed remotely.

The Solana suite (`npm run test:solana-swap`) installs the pinned 2.0.0 example in a clean temporary directory. The November 19, 2026 upgrade used offline fixtures. The original November 11 batch recorded read-only staging metadata, deployment and quote observations. Staging is mainnet-beta with real assets. [Example source versions](../static/code-examples/solana-swap/SOURCES.md)

Third-batch validation (2026-11-11): clean locked install and all 18 offline Solana tests passed on local Node 24; root typecheck, all 8 generator tests, regeneration idempotence and `git diff --check` passed. Both palettes were built directly with the saved SDK README; static source/download and legacy-anchor checks are included. CI is configured for Node 22 but has not been observed remotely. Remaining live acceptance/settlement work requires explicit wallet-owner consent.

Widget batch (2026-11-12): `npm run test:widget` installs the locked example in a clean directory, compiles both entries and runs mock-frame browser tests. Optional `npm run test:live` in the example checks the real remote embed separately. The path uses React 19.1.2 in isolation from the docs app. Known pinned transport cleanup/duplicate-RPC behavior is reproduced and documented; provider changes use controlled remounts. Safe App starter remains outside this batch.

Fourth-batch validation (2026-11-12): a clean locked install compiled both Widget entries and passed all 9 deterministic browser tests. Four separate live remote-render smokes passed for DOM/React at desktop and 360px; screenshots were inspected, with no wallet connection or trade. Root typecheck, all 8 generator tests and byte-stable regeneration passed. Both palettes built directly using the saved SDK README. Static download/archive and legacy-fragment checks cover the split pages; no deployment snapshots were refreshed. CI is configured but has not been observed remotely. The pinned transport limitation and remote-quote/trading evidence limits are recorded in the example SOURCES.md.

Protocol explanation batch (2026-11-12): exact source revisions, claim/enforcement review and deployment limits are recorded in `prototype/protocol-evidence.md`. The regular EVM auction path is distinguished from Solana transaction creation, conditional sponsorship and specialized execution. Only the five primary slots are promoted; existing benefit/solver/reference text receives focused corrections. No example or policy changes, live writes, URL migration or deployment snapshot refresh.

Fifth-batch validation (2026-11-12): source/claim review is recorded in `protocol-evidence.md`. All 8 generator tests, root typecheck, regeneration idempotence and `git diff --check` passed. Both palettes built directly using the saved SDK README. Each build passed 28 saved legacy-anchor checks and 430 internal link target/fragment checks. Read-only Chromium inspection covered introduction, lifecycle and Security at 1280px and 360px in both palettes (12 page/viewport combinations), with no page overflow or page errors. The diagram and security table were simplified after mobile inspection, then rebuilt and rechecked. All 68 existing example/check/CI files remain byte-identical; unchanged example suites were not rerun. Screenshots remain temporary local evidence, with no external preview refresh.

## Reference pages (2026-11-18)

Errors, Order statuses, and Networks and deployments are authored at their existing routes. Build links to the exact entries for settlement evidence, submission recovery and chain/environment selection. The EVM guide uses the paginated v2 trade lookup exposed by the pinned order-book client.

Update the directory facts in `prototype/network-deployments.v1.mjs`, then run `npm run gen:prototype` to regenerate the Reference page. Its Markdown is used by the site and the `llms-full.txt` export.

The review follow-up documents that lifecycle `open` can coexist with partial fills and gives no assurance of auction admission. The competition service maps EVM `Filtered` and `Invalid` events to `open`. Both palette builds matched the reviewed directory article and Markdown export exactly, including all 16 data rows and 22 table links. Both troubleshooting links resolved to the intended status headings.

Sources include [CoW services `2fef9505bf60df6950d4cdbc244f999facdd6de9`](https://github.com/cowprotocol/services/tree/2fef9505bf60df6950d4cdbc244f999facdd6de9), published `sdk-order-book@4.6.1` and `sdk-config@2.11.2`, [CoW Explorer route configuration `2140cd9bf2c9fbdb088557e56cf0a1bdc26eaded`](https://github.com/cowprotocol/cowswap/blob/2140cd9bf2c9fbdb088557e56cf0a1bdc26eaded/libs/common-utils/src/explorer.ts), [EVM contracts `ea0c36591b6da73b9ba4e2e2107897080c7f9b68`](https://github.com/cowprotocol/contracts/tree/ea0c36591b6da73b9ba4e2e2107897080c7f9b68) and [Solana programs `2374764558959dedfdb5a34abafbe55e72dcb4a8`](https://github.com/cowprotocol/solana-programs/blob/2374764558959dedfdb5a34abafbe55e72dcb4a8/interface/src/lib.rs).

All eight generator tests, root typecheck, byte-stable regeneration and `git diff --check` passed. Each local palette build passed 193 rendered internal link and fragment checks across 11 pages, including the direct Build-to-Reference links. All 79 article IDs from the established Build, Integration and review pages were retained.

Read-only checks covered 26 API version endpoints, both Sepolia settlement/relayer pairs, and both executable Solana mainnet-beta program accounts. A valid-shaped absent UID returned `404` on staging Sepolia. For a [previously documented fulfilled Ethereum order](../docs/cow-protocol/tutorials/cow-explorer/order.md), the indexed v2 fill and the successful settlement `Trade` log matched the UID and amounts. An older Sepolia example returned `404` during the lookup, so historic settlement verification used the Ethereum order. This verifies lookup behavior, the recorded fill and the sampled deployment configuration. Write paths, liquidity and per-chain feature availability require separate acceptance testing.

## Solana raw-API quickstart (2026-11-18)

The [raw-API quickstart](../docs/build/solana/quickstart-api.mdx) shows the tested builder inline with Solana libraries and direct HTTP. The Solana suite checks the builder against pinned SDK code. Both documented submission snippets were also exercised locally using fixtures and an SDK-free install. Live acceptance remains open for both funding paths. [Sources and test command](../static/code-examples/solana-swap/SOURCES.md)
