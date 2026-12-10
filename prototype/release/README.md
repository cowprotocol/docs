# Release review

This local candidate is ready for an independent docs review. The November 23, 2026 run established the integration baseline. The November 24 checks also cover the partner-fee and paid API access guides. Run the preview and start at the [docs homepage](../../docs/README.mdx).

The subsequent [whole-site content review](content-review.md) records corrections and verification against the deployed preview, current original docs and first-party sources. Its [page inventory](content-review-inventory.md) covers every reader source, fragment and draft.

## November 24 factual review

The starting local build matched the deployed preview's article text at all 209 sitemap URLs. The public documentation had 125 sitemap URLs. The source comparison found 120 matching document IDs, of which 58 had identical source text and 62 had changed. The prototype also had 102 source documents without a matching original ID. For rewritten and new material, the review used implementation code, deployed API revisions, governance votes and recorded transactions to resolve discrepancies. [Original documentation](https://docs.cow.fi/) · [Deployed preview](https://cow-docs-preview.vercel.app/)

| Where the sources differed | What the local candidate now says |
| --- | --- |
| Governance and token supply | The DAO Safe disabled oSnap on 30 December 2025. COW launched with one billion tokens and its contract permits additional DAO mints subject to amount and timing limits. [Executed Safe transaction](https://etherscan.io/tx/0x2b2730d42b7a05069676f7b3a9c2ffe15a3912cbe25f290aec36e5a7566accd2) · [Token contract](https://github.com/cowprotocol/token/blob/main/src/contracts/mixins/InflationaryToken.sol) |
| Partner and affiliate terms | The default partner split is 75% for the partner and 25% for the DAO. Negotiated splits are possible. The affiliate program's original six-month term ended and the extension has a 50,000 USDC budget. The first non-integrator trade establishes referral attribution, and separate rules determine eligible volume. [Partner fee](../../docs/governance/fees/partner-fee.md) · [Affiliate program](../../docs/cow-protocol/affiliate-program/README.md) |
| Solana integrations | Staging uses mainnet-beta assets. Owner-funded creation goes through Solana RPC. The HTTP creation endpoint serves sponsored orders, subject to deployment support. The generated endpoint reference uses the schema from the revision reported by production. [HTTP walkthrough](../../docs/build/solana/quickstart-api.mdx) · [Production schema](https://github.com/cowprotocol/services/blob/24756395572d2ab503fe595da5ad103fb73a9082/crates/solana-orderbook/openapi.yml) |
| EVM execution and tracking | The tutorials now distinguish a native-token deposit from its settlement or refund, explain how to check fills after expiry or cancellation, and account for an auction producing multiple settlement transactions. [Native orders](../../docs/cow-protocol/tutorials/cow-swap/native.mdx) · [Order tracking](../../docs/cow-protocol/tutorials/cow-explorer/order.md) · [Batch auctions](../../docs/cow-protocol/tutorials/cow-explorer/batch_auction.md) |

Both corrected local builds passed type and prototype checks. Each build resolved all 2,809 internal article links and all 1,311 bookmarks checked by the route audit. The 207 Markdown downloads matched their source files byte for byte. Local HTTP listener restrictions prevented a complete rerun of the Widget browser, Safe and EVM cancellation suites. The live transaction evidence below comes from existing receipts. A new funded transaction and sponsor acceptance remain deployment checks.

The deployed preview returned 404 for 15 historical category URLs and the public rate-limits URL. The local preview configuration now redirects all 16. The rate-limits URL leads to the rebuilt API access guide. [Redirects](../../vercel.json) · [API access](../../docs/build/get-started/api-access.mdx)

## Reproduce the site checks

Use the locked repository dependencies, then run from the repository root.

```sh
npm run gen:prototype
npm run typecheck
npm run test:prototype
npm run build
npm run build:neutral
python3 -B -m unittest discover -s prototype/release
python3 prototype/release/audit-routes.py --report /tmp/cow-routes.json
python3 prototype/release/audit-routes.py --build build-neutral
npm run serve -- --host 127.0.0.1 --port 3241 --no-open
```

Inspect the [URL migration plan and loopback HTTP rehearsal](migration.md) and the report before applying any slug or redirect changes. The brand and neutral HTTP rehearsals each exercised 1,568 requests to old URLs, 204 trailing-slash redirects on final pages and all 205 proposed final pages. Against 125 published routes and 213 rendered HTML routes, all 1,311 distinct published or preview bookmark IDs existed on their proposed destination pages. The rehearsal covers 273 configured redirect sources and 119 additional proposed rules. The configured sources include all 15 old category indexes and the public rate-limits URL. The tutorials and reference hubs have been restored as reader entry points. For any public cutover, build the proposed slugs, install the rules on a cutover preview and verify the HTTP responses there.

Search indexes the current docs pages and their section headings. Try “Solana quickstart API” and “EVM quickstart API” from the navbar and `/search?q=`. Check desktop keyboard navigation, a mobile selection and a link to a specific heading. Browser-provider discovery is optional. Set `DOCS_SEARCH_ORIGIN` to the actual serving origin at build time to enable it. The ordinary search UI accepts any preview origin. The team build omits the Google Analytics tracker.

## November 24 review checks

The original reviewers rechecked and closed all 25 findings from the first review round. Eight covered EVM trading, eight covered Solana trading and nine covered navigation and migration.

- The SDK and Python trackers independently replayed the archived Sepolia fill below. Both matched the Settlement log and its two token amounts. The Python tracker rejected a one-unit difference. The updated examples passed 8 SDK, 29 Python and 9 Safe fixture tests. A wallet decline released the unsent UID so the user could review a fresh quote. A lost POST acknowledgement kept the UID for reconciliation. The Safe suite ran against the shipped archive and checked its files against the displayed source.
- The Solana suite passed 49 tests. The SDK and raw HTTP examples each recovered the record they had written after a simulated lost response, for both owner-funded and sponsored creation. A separate Chromium check exercised the SDK signing handoff with a fixture wallet and real IndexedDB. The worked version-1 receipt below uses archived data. Sponsor acceptance and a new funded fill still need a deployment check.
- The Hook dApp tutorial built from its displayed HTML and TypeScript. In Chromium, a simulated CoW Swap host activated the frame, received an added hook and edited it using its original identifier. The example disabled the action on the wrong chain.
- At 390 and 1440 pixels, the cancellation guide switched between its EVM and Solana counterparts, “sign an order” opened a signing result and “save_new_state” found the displayed Python source. The Widget configuration guide rendered its imported TypeScript in both layouts.

### Advanced EVM, Widget and solver review

- **Conditional orders (9 findings).** Local Solidity tests exercised Safe fallback setup, verifier lookup and signature validation. The copyable setup helper rejected mismatched settlement domains. The fill verifier accepted an archived Sepolia staging fill and a synthetic production-domain fill, and rejected the wrong emitter. The relay fixture recovered a UID after one POST. The pinned relay policy excludes the documented Ethereum stop-loss handler by default. A fresh hosted conditional fill still needs separate confirmation. [Safe setup](../../docs/build/advanced/programmatic-orders/custom-conditional-order.mdx) · [Relay and monitoring](../../docs/build/advanced/programmatic-orders/relay-and-monitor.mdx)
- **Widget and integration tutorials (7 findings).** Chromium ran the Safe tutorial from its displayed files with simulated Safe, app and Widget origins. The nested Widget read the owning Safe’s Sepolia address and chain, and a read-only session stopped before creating the frame. Other checks covered provider changes, listener updates and Hook manifest discovery from the host origin. A real Safe proposal and settlement remain deployment checks. [Safe App tutorial](../../docs/cow-protocol/tutorials/swap-in-safe-app/README.mdx)
- **Protocol, Solvers and Reference (7 findings).** The worked auction and nonempty response matched the pinned Rust fixture. The documented engine request and shadow auction URL were exercised against loopback servers. Both Swagger pages rendered the pinned YAML with external requests blocked. The guide records the differences between the YAML and Rust types. The TOML and command arguments were checked against the pinned source. Running the services binaries, exercising hosted shadow access and settling a fresh winning solution remain open. [Local setup](../../docs/cow-protocol/tutorials/solvers/local_test.md) · [Worked auction and solution](../../docs/cow-protocol/reference/core/auctions/schema.md)

### Partner fees and paid API access

- The pinned SDK and the HTTP example produced the same signed limits for the 50-bps buy and sell examples. The recalculated 100-bps Widget limits also matched. Archived payout batches showed both native transfers and WETH transfers. Attributing any one fill to a payout still requires the operator’s accounting row for that network and period. [Partner fee guide](../../docs/governance/fees/partner-fee.md)
- The paid-quote and withdrawal examples compiled against x402 2.26.0. Offline fixtures exercised conflicting and missing receipts, a lost payment response across restart, throttling before and after authorization, withdrawal confirmation, and reopening with a new channel. A valid charge with an unusable quote remained recorded. These checks used simulated payment and RPC responses. Current gateway terms and reconciliation of a real disputed payment require operator confirmation. [Paid quotes](../../docs/cow-protocol/integrate/x402.mdx) · [Recover a payment or withdraw](../../docs/cow-protocol/integrate/x402-recovery.mdx)

## Integration evidence

| Path | November 23 result | Evidence still needed to accept the live path |
| --- | --- | --- |
| Sepolia staging, TypeScript SDK and raw HTTP | 6 SDK and 25 Python fixture cases passed. The HTTP quickstart's fast WETH → test COW quote returned 200 and `verified: false`, an estimate. | Using a dedicated test wallet, record the allowance/approval receipt, requested signature, saved UID, POST outcome and confirmed Settlement trade log and amounts. Exercise both client entry points. |
| EVM cancel and Safe pre-sign | 5 JS and 9 Python cancellation checks and 7 Safe fixture checks passed. | Record an actual cancellation racing settlement and, for the Safe path, actual threshold authorization and the pre-sign receipt. |
| Widget | 9 deterministic browser checks passed. Both the DOM and React hosts loaded the real iframe and showed Connect Wallet at 360 and 1280 px (4 cases). | With the target host CSP and wallet, check connection, account and chain changes, signature prompts and a settled trade. |
| Solana staging, owner-funded | 38 core cases covered raw/SDK construction, RPC recovery, indexing, fill reconciliation and unsupported receipt versions. The cluster, executable program, state owner and SPL-owned USDC buffer matched the pinned deployment at finalized commitment. | With an authorized funded owner and prepared accounts on mainnet-beta, record the saved UID/PDA, creation signature, finality, indexed fill signatures and verified token movements. |
| Solana staging, sponsored | The 0.01 WSOL quote below named its owner as funder. That identity gives the transaction a single signer slot. A sponsored attempt requires distinct owner and funder public keys. The fixture checked the partial signature and one Order Book POST on a mocked transport. | Confirm eligibility for the actual owner and amount, then record the sponsor's acceptance, on-chain creation and independently verified fill. |
| Squads and custom program PDAs | Three repeatable guide tests extract the displayed code and check the vault cancellation message, altered saved identifiers, CPI instructions and outer signers. A separate source check compared reclaim authority and timing against the pinned CoW and Squads programs. | For Squads record the proposal/transaction PDAs, approvals, timelock and execution signature. For a deployed custom program record the outer signature and both inner instructions. Reconcile each order PDA, UID and fills. |

The two staging version reads returned EVM `35ca8683` and Solana `1b571bd8`. Service versions, costs and account state can change. The Solana 0.001 WSOL sample returned `SellAmountDoesNotCoverFee` for a previously published staging address. With that same address, a 0.01 WSOL quote returned verified terms and passed the unsigned raw helper's exact-budget and 213-byte encoding checks for the owner-funded path. A separate test public key returned `InvalidBuyTokenAccount`. Neither an order nor an appData registration was sent. See the [Solana evidence and pins](../../static/code-examples/solana-swap/SOURCES.md).

### Existing settlements checked against the chain

These two historical orders were already settled when reviewed. They exercise the read side independently of the wallet acceptance rows.

- **Sepolia staging, auction 151381183.** The Python quickstart's `Chain.verify_trade` confirmed the canonical receipt and its confirmation policy. Settlement emitted the expected `Trade` at block 12196994, log 122. The UID, owner, tokens and both executed amounts matched the indexed fill. [Indexed trade](https://barn.api.cow.fi/sepolia/api/v2/trades?orderUid=0xb64635b8f21d5424b71b51e3c70fa4ac68c32bc0578436f49d651f2c0a9cd88b5b0abe214ab7875562adee331deff0fe1912fe426b04781a) · [Transaction receipt](https://sepolia.etherscan.io/tx/0xa0ae948d843a6cd306462d841d2f0f18d1b9a2bc2977c9232263055f0631bbeb)
- **Solana staging, auction 717808.** The indexed fill names instruction 0 and slot 473078900. A raw finalized `getTransaction` read with `encoding: "jsonParsed"` and `maxSupportedTransactionVersion: 1` returned version 1 and `meta.err: null`. The staging program's paired `BeginSettle` and `FinalizeSettle` instructions identified the order PDA, sell account, buy buffer and payout account. The pull of 1,000,000 and push of 12,058,055 base units matched the indexed amounts and the owner's pre/post token balances. The pinned web3.js 1.98.4 parser supports legacy and v0. Its normal read reported unsupported version (`-32015`), and increasing the cap alone still failed its response schema. [Indexed trade](https://barn.api.cow.fi/solana/api/v2/trades?orderUid=0xe2e57534f05a523dc2b6b46b194c3fbe0bff46553896b34f1c523eab8effde59) · [Finalized transaction](https://explorer.solana.com/tx/3mMKxrAabCB5HeDn46yH13xSe6tCXEkSZoJD6dB7zaTwEBX5iYQDbNReu2mTg7bu2d2yiE5NBMDtwz4jhKX3PecJ)

Run the deterministic suites from the repo root. The scripts create temporary projects. For a disconnected run, pre-cache the locked npm packages and provide Chromium for Playwright.

```sh
bash scripts/check-evm-swap.sh
bash scripts/check-evm-api.sh
bash scripts/check-evm-cancel.sh
bash scripts/check-safe-presign.sh
bash scripts/check-solana-swap.sh
bash scripts/check-widget.sh
```

For the separate hosted iframe check, run `npm ci` and `npm run test:live -- --workers=1` in a working copy of [the Widget fixture](../../static/code-examples/widget). Both browser suites accept `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. The live smoke opens the hosted frame without connecting a wallet. These checks establish rendering and example behavior. Mark a funded acceptance row complete only after recording the public identifiers and verifying the execution from the chain.

## Publication ownership

The [repository CODEOWNERS](../../.github/CODEOWNERS) names `@cowprotocol/MooDocs` for docs review. The table separates that review responsibility from the people who can confirm what a service or deployment actually does. The operational roles below are requests for confirmation. Individual owners and their sign-offs have yet to be recorded.

| Mutable fact | Evidence to compare before publication | Confirmation to record |
| --- | --- | --- |
| API limits and x402 | Check the endpoint groups, IP/network scope, rolling rate, fair-use guidance and retry behavior against the [published policy](https://github.com/cowprotocol/docs/blob/510b476308b08c50454c6cf5bae0a1f54130d34d/docs/cow-protocol/integrate/rate-limits.mdx). | Ask the API/edge operator to confirm the deployed rules for each host. Recheck on policy or ingress changes. |
| Networks, API hosts, addresses and delegates | Compare the [deployment data](../network-deployments.v1.mjs) with the SDK address maps, contract/program artifacts and RPC checks linked from the [deployment directory](../../docs/reference/networks-and-deployments.mdx). | Ask the release owner for the affected deployment to confirm its environment and availability. Refresh the data and date together when a deployment changes. |
| Fees, solver rules and rewards | The [fee schedule](https://github.com/cowprotocol/docs/commit/cb225edb9ef2f28d476d446c1bff8517a4a2eabd) sets correlated pairs to zero protocol volume fee. [Solver consistency rewards](https://github.com/cowprotocol/docs/commit/69a7263a4610fdd63452cdfa812da93c819eb97d) restrict eligible market orders to fill-or-kill. Recheck the linked governance decisions and accounting configuration. | Ask the policy and accounting maintainers to confirm the effective rules, networks and dates before presenting them as current. |
| Partner access | The published API policy links partner access. The prototype's access guide covers public and x402 access under the recorded editorial decision. | Pawel and the access owner decide whether to include partner enrollment or coordinate a change to upstream sources. |
| Fonts, review pages and hosting | The staged Studio Feixen files would be distributed in both a public repository and the built site. Preview pages, annotations and search discovery settings are also present in the team build. | Pawel confirms font distribution rights and the intended public package. The publishing owner reviews the final host, redirects, sitemap, canonical URLs, search and inclusion of team-only material. |

Record the reviewer, date, source revision and affected pages for each sign-off. Exclude private keys, RPC credentials and bearer tokens from acceptance records.
