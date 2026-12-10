# CoW docs prototype handoff

**Updated 23 November 2026.** Resume in `/Users/pawel/dev/docs-v2/docs-prototype` on local `main`. Reviewed checkpoints include the Solana order lifecycle and Build navigation (`082f80c`), Squads walkthrough (`97e8270`), remaining Solana Build guides (`8490fc9`) and Solana API and SDK references (`bc80c69`).

The reviewer committed EVM approvals and native trading (`c5bd979`), the runnable Solana SDK 2.0.0 upgrade (`910551f`), the custom Solana program PDA walkthrough (`acdfa86`) and EVM order placement and appData (`9d09cf2`).

The workspace also contains `../docs`, the original docs checkout, and `../restructure`, the planning and preview-packaging repository. The latter records the personal preview instructions at `5ef2edc`. The November 18 preview was served locally. Public preview and offline ZIP contents belong to a separate publication step.

## Walk through the work

Start at [Build on EVM](../docs/build/README.mdx) or [Build on Solana](../docs/build/solana/README.mdx) and follow the quickstart for your integration.

| Reader question | Where to look |
| --- | --- |
| Did my order settle? | [Track an order](../docs/build/guides/track-an-order.mdx) links to [Order statuses](../docs/reference/order-model/order-statuses.mdx). Lifecycle `open` allows partial fills and gives no assurance of auction admission. The separate competition endpoint can report `open` for a filtered or invalid EVM order. Settlement verification uses the fill record and chain evidence. |
| My submission timed out. Could it already be in the book? | [Errors](../docs/reference/errors.mdx#uncertain-submission) explains how to reconcile the UID saved before POST and resume tracking after a lost response. |
| Which deployment am I testing? | [Networks and deployments](../docs/reference/networks-and-deployments.mdx) gives API bases, Explorer routes, Sepolia contract pairs and Solana program IDs. Sepolia uses test assets. Solana staging runs on mainnet-beta with real assets. |
| What should the wallet authorize for an EVM trade? | [Approvals and balances](../docs/build/concepts/approvals.mdx) covers the sell-token owner, spender and debit. [Trade native tokens](../docs/build/guides/native-tokens.mdx) covers wrapping, conditional EthFlow sells and native payouts. |
| Which SDK package fits my chain and task? | The [TypeScript SDK overview](../docs/cow-protocol/reference/sdks/cow-sdk/README.mdx) links the EVM and Solana quickstarts, authored references and upstream material for deferred lookups. [Low-level packages](../docs/reference/sdks/low-level.mdx) covers the config, ABI and type boundaries. |
| What else is ready to walk through? | The [docs homepage](../docs/README.mdx) links to the integration guides. Internal fixtures and their checks live under [static/code-examples](../static/code-examples). |

The [protocol order chooser](../docs/protocol/order-types.mdx) routes market and limit orders to both Build tracks. Review its wallet links for Safe, ERC-1271, Squads and program-owned Solana orders. The EVM rows cover scheduled and conditional orders, Milkman, settlement actions, native assets, cross-chain delivery and fast path. Each links to its implementation or concept guide.

The [contract architecture overview](../docs/protocol/architecture/smart-contracts.mdx) follows an ERC-20 sale through solver authentication, settlement and collection by the Vault Relayer. The contract and deployment sources at `ea0c3659` distinguish immutable addresses from proxy admin and manager permissions. The Solana comparison uses the settlement program at `23747645`. Both describe pinned code. Current role holders and deployed bytecode require a chain-specific check.

## Run locally

The local server opens at [the docs homepage](http://127.0.0.1:3241/). To recreate it after the server stops, run these commands from `docs-prototype`. The checkpoint was validated with Node 24 and Yarn 1.22. On a fresh checkout, install dependencies with `yarn install --frozen-lockfile` first.

```sh
npm run build
npm run serve -- --host 127.0.0.1 --port 3241 --no-open
```

Start and build use the checked-in SDK overview. Their preparation hook checks that the local page is readable. With dependencies installed, these commands work offline. For live editing, use `npm start` and open the address it prints.

## Review and maintenance

Teach each reader task on the page with usable inline code and setup. Never ask readers to download our custom files, obtain a docs checkout or use unpublished helpers. Optional source links should point to verified first-party GitHub revisions. Keep shared sources and fixtures in the repository for internal checks. For review, follow the rendered flow from the examples hub, check package and local import resolution, scan for raw file links and download attributes, and verify preserved fragments on desktop and mobile. [Contributor review criteria](../CONTRIBUTING.md#authoring-and-reviewing-examples)


- Edit [the network dataset](network-deployments.v1.mjs) for deployment changes and [the renderer](render-deployment-directory.mjs) for directory layout or prose. Run `npm run gen:prototype` and include its generated Markdown in the change. The site and `llms-full.txt` consume that page.
- The earlier Reference re-review compared the rendered directory and Markdown export across both palettes. The six example suites have their own validation histories. [Batch history and evidence](README.md)

## Pick up next time

### First-release checkpoint

The walkthrough started from the two Build landings on local `main` after Partner fees (`880698a`). J1–J4 and J9 now reach their authored steps from links in the page, including both Solana quickstarts and the Squads vault and custom program PDA branches. The EVM SDK and Python quickstarts teach the required setup and code. Maintainer fixture commands live in the batch history. The Build shortcut for order evidence now opens the authored statuses reference. All page routes and existing fragments remain available.

The brand preview was checked in Chromium at 1440 px and 390 px, including the chain switch, links and examples. Offline checks passed for EVM SDK, Python HTTP and cancellation, Safe 1.4.1, the Widget and Solana SDK 2.0.0 with raw construction. The Squads CLI handoff and custom PDA instruction fixtures were rerun against their existing pins. The generator, typecheck, whitespace check and brand build passed.

Live launch acceptance remains open. EVM needs funded test wallets and working Sepolia liquidity before recording orders and fills. Widget checks used the real host packages with mock frames and providers. The hosted frame and wallet still need acceptance. Solana needs funded mainnet-beta staging accounts and a verified deployment, plus separate tests for sponsored eligibility, real Squads execution and custom CPI indexing. Record transaction and order identifiers with creation, fill and recovery evidence for the chosen deployment.

[Cancel an existing vault order](../docs/build/solana/guides/trade-from-a-squads-vault.mdx#cancel-an-existing-vault-order) uses the SDK 2.0.0 cancellation builder, settlement source at `2374764`, and Squads v4 at `3a39735`. Review the compiled vault signer and target PDA, the new proposal index and outer payer, and the early reclaim check against the stored `created_by`. The message bytes and CLI argument handoff were checked offline with a stubbed submission.

The [Solana order account inspector](../docs/cow-protocol/integrate/solana.mdx#inspect-the-order-account) uses the locked Solana example dependencies and the v0.5 layout at `2374764`. Check the inline inspector and the distinction between a verified account snapshot, a missing account, mismatched data and a transport error. Run `npm run test:solana-swap` for the offline account fixtures.

The [Solana fill checker](../docs/cow-protocol/integrate/solana.mdx#verify-executions-and-settlement) takes the top-level `BeginSettle` index from the trade. It checks the matching order's pulls, its push in the paired `FinalizeSettle` and the transaction's token deltas. Review the fixtures for multiple orders and pairs, including mismatches that preserve the overall totals. [Source versions](../static/code-examples/solana-swap/SOURCES.md#fill-verification)

The first-release walkthrough has no remaining planned step. The current preview indexes its own pages. [Release checks and proposed redirects](release/README.md) cover the migration rehearsal and remaining acceptance work.

### Reference batches

The reviewer committed the first-release walkthrough as `e2c6e1f`, Order schema and signing as `2d478f0`, the Order Book and Trading SDK references as `628bcca`, and appData and Adapters as `6e0acad`. The [EVM Order Book reference](../docs/cow-protocol/reference/apis/orderbook.mdx) at `84745c3` has generated static lookups for all 24 pinned operations alongside Swagger. Check method/path coverage and the UID batch and streaming response notes. [Source pin and offline generation](README.md#evm-order-book-openapi)

The reviewer committed the SDK overview and low-level lookup as `5ed5c88`. Run the allowance fixture with the EVM example lock. [SDK reference maintenance](README.md#typescript-sdk-references)

The [changelog](../docs/reference/changelog.mdx) at `536542e` covers three pinned migrations. Review the v7 adapter steps against the release tag, the Solana token-program inputs against both npm releases and the cancellation shapes against services `5d1c273`. Journal compatibility covers the locked owner-funded WSOL → USDC example on its original staging deployment.

The [appData schema reference](../docs/cow-protocol/reference/core/intents/app_data.mdx) at `188edb1` uses the checked-in schema and a static field lookup. Compare the snapshot with the published bundle before updating it. Check the digest and registry behavior against the pinned services source. The public EVM GET reads stored documents. The optional IPFS fallback applies to internal resolution. [Snapshot provenance](../static/schemas/app-data/README.md)

The [Solana Order Book landing](../docs/reference/apis/orderbook-solana.mdx) at `ad720b4` links 13 static method pages generated from services `980b959`. Check the landing rows and fragments, the `/solana` API base, the sponsored POST and the read paths for fill evidence. The same generator verifies each chain against its own snapshot. [Source pin and offline generation](README.md#solana-order-book-openapi)

[Query protocol data](../docs/build/more/protocol-data.mdx) and [Subgraph](../docs/reference/sdks/subgraph.mdx) at `a5dc1c8` distinguish fill evidence from indexed EVM analytics. Validate the raw query and the legacy SDK examples against localhost fixtures with `sdk-subgraph-v1.3.2` at `b8b9c8cf`. The SDK can expose key-bearing URLs in errors, so the example uses a credential-free proxy URL.

The [Composable orders](../docs/reference/sdks/composable.mdx) and [CoW Shed](../docs/reference/sdks/cow-shed.mdx) lookups follow SDK 1.8.16 and 0.6.9 at `b2941128`. Both inline CommonJS examples use ethers 6.15.0 and adapter 0.4.24. The local checks decoded the single-rule TWAP registration against the ComposableCoW ABI, derived a proxy and encoded an owner call. The SDK multiplexer’s two-rule root differs from the contract verifier at `c0435953`, and a one-rule tree produces an empty proof that selects single-order authorization. Mocked GraphQL reads checked pagination, missing parents, unconfirmed part UIDs and request failures. A dummy signer and stubbed RPC checked the Shed typed-data domain, calls, nonce, deadline and returned factory calldata. Deployment, signatures, submission and live indexing remain conditional.

### EVM advanced batches

[Choose a mechanism](../docs/build/advanced/choose-a-mechanism.mdx) at `383ee1b` links the EVM advanced paths. Review invocation and failure behavior against the pinned contracts, then compare the signed metadata and relay or solver policy separately. The Hooks concept opener now accounts for a hook revert during a successful fill.

[Use a bundle in an order](../docs/build/advanced/atomic-bundles/use-in-an-order.mdx) at `dbe9a01` includes a locked SDK and ABI fixture. The Order Book at `5d1c273` expects `metadata.wrappers[].address` with explicit `data`. Solver auction and solution DTOs use `address`. The helper tuple uses `target` at `ea03107`. The [existing bundle integration guide](../docs/cow-protocol/integrate/wrappers.mdx) preserves its headings and uses the corresponding shape in each example.

The [flash-loan guides](../docs/cow-protocol/concepts/flash-loans/Introduction.md) use the schema in `sdk-app-data@6.1.1`, services `5d1c273` and router `4be8576`. Check the metadata hint, driver selection, adapter callbacks and same-transaction repayment. The [Aave debt repayment tutorial](../docs/cow-protocol/tutorials/cow-swap/flash-loans.mdx) keeps the historical Sepolia Safe UID and transaction and adds the tagged `RepayCollateral` construction. Review the distinction between the CoW sell cap and planned aToken withdrawal, factory/instance/wallet roles and factory cancellation.

The [Flash Loans SDK reference](../docs/reference/sdks/flash-loans.mdx) follows `sdk-flash-loans-v4.1.3` at `b8b9c8cf`. Compare the raw quote amounts used for posting with the amounts encoded into the hooks. Check aToken allowance or permit, factory and deterministic instance roles, and deployment-specific hook limits. Mocked construction exercises the tag locally. The skipped upstream integration tests give no live deployment evidence.

For the debt recipe, compare the decoded fixture with Aave Labs’ verified Base staging [adapter](https://basescan.org/address/0x40bf6655e0B0A7ccF896319536DE3005422bAC9b#code) and [factory](https://basescan.org/address/0xF06B99bFD3ABa9b494eE531c23b19dfCc14e2627#code) sources. The explorer source SHA-256 prefixes are `617d2af6` for the repay implementation, `506edeba` for its base, `a815e066` for the factory and `d1047d24` for its base. The offline fixture exercises SDK compilation, ABI decoding and mocked authorization and posting. Verify current deployment state, Order Book admission and settlement separately.

The [conditional-order relay guide](../docs/build/advanced/programmatic-orders/relay-and-monitor.mdx) follows ComposableCoW `c0435953`, Watch Tower v5.2.0 `d54c8688` and Order Book services `5d1c273`. Hosted filter evidence is the infrastructure snapshot `4b95173a`. Review distinct discovery and UID keys, rollback and lost-POST recovery, and the legacy empty input limit. The internal fixture checks its ABI against the compiled ComposableCoW and GoodAfterTime sources. It exercises one synthetic rule, the real Order Book SDK wire mapping with mocked transport and recovery to an open order with no fills.

The [custom conditional order guide](../docs/build/advanced/programmatic-orders/custom-conditional-order.mdx) adds a fixed-term generator and Foundry fixture for ComposableCoW `c0435953`. The local tests use the pinned deployment-source dependency bundle and Solidity 0.8.34. Verify the Safe registration calldata, inherited digest check, window boundaries, stable UID across salts and rejection of the previous signature after removal. The fixture uses a local settlement domain and Safe caller impersonation.

The [oracle stop-loss guide](../docs/build/advanced/programmatic-orders/stop-loss.mdx) uses ComposableCoW `c0435953` and ethers 6.15.0. Offline Foundry passed eight cases with mock feeds and Safe caller context. Six cases exercise the guide's values and compare the inline tuple, rule hash, `create` and `remove` calldata with Solidity. They also check equality at the strike with 8- and 6-decimal feeds, a buy-feed depeg, the inclusive age and expiry bounds, a nonpositive price, and Safe signature validation after a rebound, re-eligibility and removal. The other two cases check the pre-existing fixture's strike boundary. Live relay coverage, Order Book acceptance and settlement remain unverified.

The [TWAP concept](../docs/cow-protocol/concepts/order-types/twap-orders.md) and [contract reference](../docs/cow-protocol/reference/contracts/programmatic/twap.md) follow the handler, math library and cabinet setup at `c0435953`. Five local Foundry tests exercise the worked schedule with a gap, missed window, zero span, matching cabinet and literal starts, and stable and distinct UIDs. The [Safe tutorial](../docs/cow-protocol/tutorials/cow-swap/twap.mdx) uses CoW Swap source `d87fa6ad` for the per-part UI check, timestamp factory, Vault Relayer approval and fallback verifier setup. Live UI availability and execution remain unverified.

The [programmatic orders overview](../docs/cow-protocol/concepts/order-types/programmatic-orders.md) distinguishes the price limit from scheduling, oracle triggers and ERC-1271 validation. For the [EOA TWAP walkthrough](../docs/cow-protocol/tutorials/cow-swap/twap.mdx#eoa-twap), check the production launch announcement, frontend UI pin `faf2d604` and matching setup, allowance and cancellation handlers at `8e400274`. Verify the EOA’s Poller approval, the proxy’s Vault Relayer allowance, setup receipt and indexed part UIDs. Review parent, earlier posted part and last-part cancellation separately. Use the Safe section for threshold approval and registration.

The [cross-chain swap guide](../docs/build/advanced/cross-chain-swaps.mdx) uses `sdk-bridging-v4.5.3` at `b8b9c8cf` for an Arbitrum One to Base Across route. The fixture checks the owner proxy balance before hook signing, the final source receiver, the minimum after refresh and a saved UID after a lost response. Review the source receipt, Across deposit and Base delivery as separate evidence. The delivery check matches a Base SpokePool relay to the deposit and verifies its effective payout with a Base USDC transfer. The fixture uses mocked wallet, CoW, Across and RPC transports.

The [Bridging SDK lookup](../docs/reference/sdks/bridging.mdx) uses the same 4.5.3 release and lock. Check enabled-provider order, per-request filtering, the destination minimum comparison, and the error and timeout return shapes. The cross-chain fixture exercises both empty-list semantics and late callbacks after the total timeout.

### Solvers

The [solver overview](../docs/solvers/README.mdx) and [FAQ](../docs/solvers/faq.mdx) follow the EVM solver interface at `5d1c2738` and onboarding and accounting at `3fa74609`. Current pool terms, supported networks, and a team's admission require operator confirmation. The [atomic-bundle guide](../docs/solvers/build/atomic-bundle-orders.mdx) follows the auction and solution DTOs and driver encoding at the same services revision. Check its Node example against the two-byte big-endian lengths and first-wrapper transaction target. The local wrapper helper fixture covers empty data, oversized data, malformed data and wrapper authorization. Two offline Foundry cases used the base wrapper at `ea031079` with mock wrappers and settlement to check the exact packed bytes, call order, auction ID suffix and rollback on inner failure. No hosted competition or network submission was exercised.

The [onboarding guide](../docs/cow-protocol/tutorials/solvers/onboard.md) uses the HTTP path and deadlines from the same services revision. Its empty-auction example and response were checked against the OpenAPI schema with a loopback HTTP mock. A feasible auction, hosted engine, production admission and payment records need separate verification.

### Price improvement, hooks and bundles

The [price comparisons](../docs/cow-protocol/concepts/benefits/price-improvement.md) use hypothetical fills and the settlement math at `ea0c3659`. Review the partial fill against the same executed quantity and compare fees on the same basis. The earlier benefits URLs lead to these comparisons and the order chooser.

The [hooks concept](../docs/cow-protocol/concepts/order-types/cow-hooks.mdx) and [parameter reference](../docs/cow-protocol/reference/core/intents/cow-hooks.mdx) follow the competition rules at `5c8b9c2e`, auction construction at `5d1c2738` and the trampoline at `102b876e`. An offline Foundry test called the pinned trampoline with synthetic targets. A reverting target was followed by a successful call, the receiver saw the trampoline as its caller, and two calls credited 40 and 60 units. This exercised hook calls independently of live fills.

The [bundle contract guide](../docs/cow-protocol/integrate/wrappers.mdx) compiles the inline treasury wrapper against `CowWrapper.sol` at `ea031079`. The compiler check used the dependency layout shown in the guide, using cached source and Solidity 0.8.34. Five offline Foundry cases with mock contracts covered the exact minimum, rollback on a short payment, invalid data, an unauthorized caller and two wrappers observing the same payment. Allowlisting, deployed gas usage and settlement with real funds remain unverified.

All planned navigation outlines and four flagged rewrites are complete. Local search and the URL migration rehearsal are ready for review. The [release record](release/README.md) lists fixture results, read-only staging observations, the funded journeys still open and the outstanding publication decisions.

The implementer returns each assigned batch for review. The reviewer checks the diff, commits passing work locally and assigns the next batch.

The November 24 review covered EVM trading, Solana trading and navigation/migration. The [release record](release/README.md) gives the reproduction commands and distinguishes historical fills from new wallet acceptance. The second round addressed nine advanced EVM findings, seven Widget and integration tutorial findings and seven Protocol, Solvers and Reference findings. The original reviewers implemented their batches. Independent checks covered the revised examples and the reader-facing handoffs.
