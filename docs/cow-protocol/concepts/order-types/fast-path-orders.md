---
sidebar_position: 9
description: "Learn which EVM orders can use fast path, how to set limits for fees and when an order can enter a regular auction."
---

# Fast-path orders

Fast path lets the solver that wins the quote competition try to fill your order before it enters a [regular auction](/cow-protocol/concepts/introduction/fair-combinatorial-auction). You may get a faster fill, but you may miss out on a better price from batching orders.

## The flow

1. Request an `optimal` or `verified` quote with `metadata.enableFastPath` set to `true`. Solvers compete to offer you a price.
2. Review the amounts and fees, then sign and submit the order with the quote ID.
3. If the deployment supports fast path, Autopilot checks for the stored quote competition, an enabled solver driver and a price that meets your limit after fees. If those checks pass, the winning solver gets a short exclusive window to settle on-chain.

If Autopilot cannot start the attempt or the window ends without a fill, an admitted order can enter regular auctions while it remains valid and meets the auction filters. Neither path guarantees a fill. [Dispatch and fallback](https://github.com/cowprotocol/services/blob/e2b4bb1aee93f09c136c89e6caafbfded2bd3513/crates/autopilot/src/fast_path.rs#L165-L269)

## Enabling fast path

Set `metadata.enableFastPath` to `true` in the same [appData document](/cow-protocol/reference/core/intents/app-data) for the quote and the order. Omit `metadata.validFrom` and `metadata.enableWaitForCow` (which waits for a [canonical batch](/cow-protocol/reference/apis/orderbook/get-api-v1-canonical-batch-schedule)). These [execution modes are mutually exclusive](https://github.com/cowprotocol/services/blob/e2b4bb1aee93f09c136c89e6caafbfded2bd3513/crates/shared/src/order_validation.rs#L2001-L2071).

## Which orders can use fast path

Use a **fill-or-kill EVM market order** with an immediately valid [EIP-712, `eth_sign` or ERC-1271 signature](/cow-protocol/reference/core/signing-schemes#supported-schemes). For partially fillable orders or orders that need [pre-signing](/cow-protocol/reference/core/signing-schemes#presign), use the regular auction.

### Matching the quote

Keep the same token pair, order kind and fixed amount. For a buy order, keep `buyAmount` unchanged. For a `sellAmountBeforeFee` quote, set the signed `sellAmount` to the full input amount, which includes `quote.feeAmount`. Set the signed `feeAmount` to zero. See the [API quickstart](/cow-protocol/integrate/api#build-and-authorize-the-http-request) for the calculation.

Submit before the quote’s `expiration`. If it expires, request a fresh quote and review the new terms. The Order Book can [recompute a missing quote](https://github.com/cowprotocol/services/blob/e2b4bb1aee93f09c136c89e6caafbfded2bd3513/crates/shared/src/order_validation.rs#L1275-L1323) without fast path.

### Partner fees and signed limits

The [raw API quote](https://github.com/cowprotocol/services/blob/e2b4bb1aee93f09c136c89e6caafbfded2bd3513/crates/shared/src/fee_engine.rs#L220-L238) accounts for the applicable protocol volume fee and leaves out [partner volume fees](/governance/fees/partner-fee#request-display-and-sign). The Order Book checks both at submission. If you build the order from the raw quote, leave room for the partner fee in your signed limit.

- For a **sell order**, lower the minimum `buyAmount` by the fee.
- For a **buy order**, raise the maximum `sellAmount` by the fee.

If your SDK already adjusted the amounts, skip this adjustment. Review the final limit before signing.

If the Order Book has no usable quote or the limit is too tight after fees, it can reject an API submission with [HTTP 400 `FastPathLimitTooTight`](https://github.com/cowprotocol/services/blob/e2b4bb1aee93f09c136c89e6caafbfded2bd3513/crates/orderbook/src/api/post_order.rs#L280-L289). A [rejected order](https://github.com/cowprotocol/services/blob/e2b4bb1aee93f09c136c89e6caafbfded2bd3513/crates/shared/src/order_validation.rs#L1203-L1217) never enters an auction.

### EthFlow orders

[Register the full appData document](/cow-protocol/reference/core/intents/app-data#transport-and-registration) on the same Order Book before calling [EthFlow’s `createOrder`](/cow-protocol/reference/contracts/periphery/eth-flow#createorder). The indexer reads the order from the on-chain event. Allow time for the transaction to be mined before the quote expires.

If the limit is too tight for fast path, an otherwise valid EthFlow order can still enter regular auctions. On deployments with the [stricter indexer checks](https://github.com/cowprotocol/services/blob/e2b4bb1aee93f09c136c89e6caafbfded2bd3513/crates/autopilot/src/database/onchain_order_events/mod.rs#L727-L810), the indexer marks the order invalid if it cannot find the document for a nonzero hash or cannot parse it. Invalid orders stay out of auctions.
