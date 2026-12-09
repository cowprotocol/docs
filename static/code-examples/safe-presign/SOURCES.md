# Safe guide evidence — 2026-11-12

## Reused original material

Starting content: `/Users/pawel/dev/docs-v2/docs/docs/cow-protocol/tutorials/swap-in-safe-app/README.mdx`, `tutorials/cow-swap/swap.mdx` (Safe approval/order bundling), `native.mdx` (Safe shortcut link only), `reference/core/signing_schemes.mdx`, and cancellation partials. The accepted prototype Signing and wallet types page is linked without edits. The original Safe App starter remains accessible and unchanged; this guide is an integrator's basic transaction/order handoff, not an automation/TWAP tutorial or a new app scaffold.

## Published package authorities

Exact tarball versions and integrity values are recorded in `package-lock.json`:

- **@safe-global/safe-apps-sdk 9.1.0**, npm gitHead **`5f9ef7072e32670a71e35d390cfdeb5fc504efcf`**. Inspected packaged `src/sdk.ts`, `safe/index.ts`, `txs/index.ts`, `types/sdk.ts` and communication implementation. `safe.getInfo()` supplies address/chain/owners/threshold/read-only context; the guide checks the chain and directs the reader to verify the version, owners and threshold independently. `txs.send({txs})` returns `{safeTxHash}`. `getBySafeTxHash` returns gateway details. `signTypedMessage` returns a Safe transaction identifier or message identifier, not automatically raw CoW-compatible signature bytes. Parent source/origin checks belong to the SDK. The example sets `allowedDomains` to the exact Safe web origin. [Official source at package gitHead](https://github.com/safe-global/safe-apps-sdk/tree/5f9ef7072e32670a71e35d390cfdeb5fc504efcf/packages/safe-apps-sdk/src).
- **@safe-global/safe-contracts 1.4.1-2**, npm gitHead **`aa14911666deb13cdbbe37c37253a55918525437`**. Actual artifact version is Safe **1.4.1**. Tests deploy published `Safe.sol/Safe.json` and `proxies/SafeProxy.sol/SafeProxy.json`, run `setup`, sign the real SafeTx typed schema and execute through `execTransaction`. The relaying EOA is neither the Safe nor an owner. One of two signatures fails; two succeed. `ExecutionFailure` can be emitted despite an outer status-1 receipt when the transaction parameters permit inner failure. [Safe source](https://github.com/safe-global/safe-smart-account/blob/aa14911666deb13cdbbe37c37253a55918525437/contracts/Safe.sol).
- The same release's [CompatibilityFallbackHandler](https://github.com/safe-global/safe-smart-account/blob/aa14911666deb13cdbbe37c37253a55918525437/contracts/handler/CompatibilityFallbackHandler.sol) bridges bytes32 ERC-1271 to its bytes-message validation, wraps it in the Safe message domain, and validates signedMessages or owner signatures. Empty bytes only work for the matching approved message state. The main pre-sign path does not require this handler and does not install/upgrade one. ERC-1271 is documented as an alternative, not tested as a second full flow.
- **@cowprotocol/contracts 1.8.0**: packaged full Order/hashOrder/domain/packOrderUidParams implementations and real `lib/contracts/GPv2Settlement.json` artifact. No npm gitHead was provided; the tarball/lock is the executable-artifact authority, not a claimed latest deployed binary. Tests exercise real preSignature owner checks and revoke/invalidation/fill state. The slot's marker is `keccak256("GPv2Signing.Scheme.PreSign")`.
- Those semantics agree with official contracts source **`ea0c36591b6da73b9ba4e2e2107897080c7f9b68`**: [GPv2Signing](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/src/contracts/mixins/GPv2Signing.sol), [GPv2Order](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/src/contracts/libraries/GPv2Order.sol), and [GPv2Settlement](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/src/contracts/GPv2Settlement.sol). `setPreSignature` and `invalidateOrder` require the UID owner as msg.sender. Controllers must therefore call through the Safe. Pre-signing again does not reset filledAmount. No equivalence to deployed bytecode is asserted.
- **@cowprotocol/sdk-order-book 4.6.1**, **sdk-config 2.11.2**: exact published types/runtime for presign quote and order payload, endpoints, fee/slippage conversion and environment-specific settlement/relayer maps. `getQuoteAmountsAndCosts().amountsToSign` includes the SELL network-cost budget; submitted feeAmount is zero with costs reflected in the signed economics. Full appData 1.3.0 and its hash are submitted together. Signature `0x`, signingScheme `presign` and from=Safe match the canonical signing reference. API cancellation types accept ECDSA signing schemes, not arbitrary controller signatures for Safe-owned orders.
- **ethers 5.4.0**, **Ganache 7.9.2**, **TypeScript 5.9.3**, **@types/node 22.18.0**. The Safe artifact package requires exactly ethers 5.4.0, which also satisfies CoW contracts’ ^5.4.0 peer range; there is no ignored peer-conflict install. Ganache runs in-process and the snippet tests stub Order Book requests. Test wallets are deterministic, publicly reproducible local fixtures, never real wallet keys.

The concrete Sepolia WETH/test-COW pair and 18-decimal convention are reused from the existing pinned EVM example and its official SDK-example provenance. The guide directs the reader to confirm both token decimals, the Safe balance and allowance, and its on-chain version. Contract addresses come from sdk-config’s staging records. The code requires Sepolia and the contract fixture uses Safe 1.4.1.

## Official CoW integration source reconciliation

Official cowswap commit **`23320b7d87ac786ccc78a045f1ca56a6ebf303bd`** fetched read-only:

- [Swap flow](https://github.com/cowprotocol/cowswap/blob/23320b7d87ac786ccc78a045f1ca56a6ebf303bd/apps/cowswap-frontend/src/modules/tradeFlow/services/swapFlow/index.ts) posts the order first, selecting PRESIGN when off-chain signing is not used, and then requests the pre-sign transaction. A Safe proposal response is tracked separately from an actual execution transaction.
- [Safe transaction handoff](https://github.com/cowprotocol/cowswap/blob/23320b7d87ac786ccc78a045f1ca56a6ebf303bd/libs/wallet/src/api/hooks/useSendBatchTransactions.ts) invokes `safeAppsSdk.txs.send({txs})` and returns safeTxHash.

Repository heads read for orientation: safe-apps-sdk `139fa4fc222e068f32f7627a99a057ea6c51f8a4`, safe-smart-account `247b8ce3bdbf204a120e77f5b369d137424ddc58`. Published release source/artifacts above take precedence for executable signatures; these heads are not mislabelled npm build commits.

## Operational boundaries

The pending API order is posted while its quote is fresh, before multisig collection. Its limit/receiver/appData/validTo remain fixed while owners approve the Safe transaction. A quote expiring later does not change that accepted order. The example refuses to post after the quote expires. The guide asks the reader to stop before proposing authorization if fewer than two minutes remain on the one-hour order.

The inline guide requires deliberate actions. The app is responsible for durable recovery and coordinating shared attempts. The guide calls for checking the pre-sign marker at a two-block read. Safe proposal, authorization and settlement are separate milestones.

No funded key, wallet connection, live Safe transaction, real API order POST, production deployment or live settlement was used. Tests substantiate transaction authorization and handoff behavior, not token liquidity, solver acceptance, hosted Safe UI behavior, a complete asset swap, or deployment equivalence. The hosted CoW Swap Safe app is a treasury shortcut; no claim is made that its remote deployment is pinned by this example's lock.

## Validation record

The current check extracts the guide’s TypeScript and verifies the exact approval, presign payload and proposal calldata. Independent offline cases use the published Safe and Settlement artifacts on an in-memory chain. Remote CI and a live Safe trade were outside this run.
