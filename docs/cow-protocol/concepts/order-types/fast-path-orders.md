---
sidebar_position: 9
description: "See when to opt in to fast-path orders for faster execution outside the solver competition."
---

# Fast-path orders

In the [regular auction](/cow-protocol/concepts/introduction/fair-combinatorial-auction), solvers compete to fill eligible orders and can combine trades to find additional surplus. Fast path gives the winning quote solver a short window to execute a single order before it enters a regular auction.

But sometimes speed matters more than the potential benefits of batching. A user
might want their order filled as quickly as possible, still at a fair price with
their limit respected, without waiting for the whole auction cycle and the next
auction to settle. That is what a fast-path order is for. The limit price is still
respected for settling the order; they simply trade the extra surplus a fully
fledged auction can potentially provide for a faster settlement.

A fast-path order reuses the quote the user already holds. Quotes go through
their own solver competition, and the winning quote is the one presented to the
user to sign. Once signed, the solver that provided the winning quote gets the
exclusive right to settle the order on-chain, using the solution it already
produced, within a short window.

## The flow

Fast path is decided at the quote stage, and the order settles in a few steps:

1. The user requests a quote with fast path enabled.
2. Solvers compete for it, and the winning quote is returned to the user.
3. The user reviews and signs the order built from the quote. Include the quote ID when placing the order.
4. The winning solver settles it directly, outside of a standard auction, within a short
   exclusivity window set by the protocol.
5. If the window passes without a fill, the order becomes eligible for regular auctions while it remains valid. The regular auction filters still apply.

The deployment configures the exclusivity window. Choose only one of `metadata.enableFastPath`, `metadata.validFrom` and `metadata.enableWaitForCow`. The last option waits for a [canonical batch](/cow-protocol/reference/apis/orderbook/get-api-v1-canonical-batch-schedule) on deployments that support it. [Execution mode validation](https://github.com/cowprotocol/services/blob/627883488010e3503180d79e512abd7af6dd43da/crates/shared/src/order_validation.rs#L2056-L2073)

## Enabling fast path

Set `metadata.enableFastPath` in the [appData](/cow-protocol/reference/core/intents/app-data) used for both the quote and the signed order. Review the final signed amounts. The Order Book checks that a quote exists and that the limit leaves room for the configured protocol and partner volume fees. It can reject the submission with HTTP `400 FastPathLimitTooTight`. A rejected order never enters the auction. [Order validation](https://github.com/cowprotocol/services/blob/68421fd67eed073ad361b874fcfb9a6173021574/crates/shared/src/order_validation.rs#L1143-L1157) · [API response](https://github.com/cowprotocol/services/blob/68421fd67eed073ad361b874fcfb9a6173021574/crates/orderbook/src/api/post_order.rs#L254-L263)

## Which orders can use fast path

Use a fill-or-kill EVM market order with an immediately usable signature for this path.

For [EthFlow orders](/cow-protocol/reference/contracts/periphery/eth-flow#createorder), [register the full appData document](/cow-protocol/reference/core/intents/app-data#transport-and-registration) before calling `createOrder`. The indexer looks up the document by its hash to read `enableFastPath`. Registration alone does not guarantee fast execution. [Indexer logic](https://github.com/cowprotocol/services/blob/627883488010e3503180d79e512abd7af6dd43da/crates/autopilot/src/database/onchain_order_events/mod.rs#L718-L790)

The winning quote solver needs an enabled driver and a viable stored quote competition. If an admitted order cannot be dispatched or its exclusivity window passes without a fill, it becomes eligible for regular auctions while its terms remain valid and subject to the regular auction filters. [Autopilot dispatch and fallback](https://github.com/cowprotocol/services/blob/68421fd67eed073ad361b874fcfb9a6173021574/crates/autopilot/src/fast_path.rs#L163-L251)
