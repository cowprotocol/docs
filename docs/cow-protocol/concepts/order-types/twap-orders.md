---
sidebar_position: 3
description: "See how a TWAP order schedules equal-sized sell orders with separate trading windows."
---

# TWAP orders

Each part of a time-weighted average price (TWAP) order has a fixed sell amount, a minimum buy amount and a trading window. The schedule controls when a part is eligible. Actual fills depend on the limit, available liquidity and settlement.

## How TWAP orders work

Choose the tokens, the sell amount and minimum buy amount **per part**, the number of parts, and the time between their starts. An optional window length can leave gaps between parts. With `span = 0`, each part is eligible for its entire interval. An explicit start time is a Unix timestamp. A rule with `t0 = 0` reads a start time stored by ComposableCoW, which can be the timestamp of the block that registered the rule. [TWAP fields, time bounds and registration](/cow-protocol/reference/contracts/programmatic/twap)

### Example with a gap and a missed part

Suppose a schedule starts at Unix second `1900000000` and offers three parts, with a new part every 600 seconds and a 240-second trading window. Each part sells **1 WETH** (`1000000000000000000` base units at 18 decimals) for at least **1,800 USDC** (`1800000000` base units at 6 decimals). If all three fill, the schedule sells 3 WETH and receives at least 5,400 USDC.

| Part | Eligible seconds after start | Gap after the part |
| --- | --- | --- |
| 1 | 0–239 | 240–599 |
| 2 | 600–839 | 840–1199 |
| 3 | 1200–1439 | 1440–1799 |

The end of each window is inclusive. At second 239, part 1 is still eligible. At 240, the handler returns no tradeable order. At 600, part 2 begins with a new UID. If part 2 gets no fill by 839, its quantity stays unsold. At 1200, part 3 still offers only 1 WETH. There is no further part at 1800. [Pinned interval calculation](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/types/twap/libraries/TWAPOrderMathLib.sol#L40-L98) · [Handler window check](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/types/twap/TWAP.sol#L39-L67)

Save separate evidence for the schedule and its parts. The wallet's confirmed creation receipt records the conditional authorization. You can compute each part's UID before submission. An Order Book acceptance for that UID or a lookup returning the matching order confirms posting. To confirm a fill, match a trade for the UID to a confirmed settlement receipt. Repeated reads during one window can return the same part after it has filled. [Relay and monitor conditional orders](/build/advanced/programmatic-orders/relay-and-monitor)

## Benefits

Splitting a trade spreads liquidity needs over time and sets a price bound for each eligible part. The realized average comes from the parts that fill, at their actual net prices after applicable fees. A limit protects the minimum output on a fill. It provides no catch-up execution for a missed part. [Price improvement](/cow-protocol/concepts/benefits/price-improvement) · [Fees](/governance/fees)

## TWAP requirements

For the Safe workflow, use a compatible fallback handler and configure the verifier for the chosen settlement domain. Check the Safe's sell-token balance and its allowance to the settlement's **Vault Relayer**. Confirm the TWAP handler and relay cover your deployment. CoW Swap can apply its own per-part trade-size checks and wallet or chain availability. Check the app for your setup. [Safe verifier setup](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/test/ComposableCoW.base.t.sol#L42-L78) · [CoW Swap minimum-size check](https://github.com/cowprotocol/cowswap/blob/d87fa6ad7445051a1c7d5e98b0130a5920c81306/apps/cowswap-frontend/src/modules/twap/utils/isSellAmountTooSmall.ts#L8-L19)

## Getting started

Use the CoW Swap tutorial for a [regular EVM wallet](/cow-protocol/tutorials/cow-swap/twap#eoa-twap) or a [Safe](/cow-protocol/tutorials/cow-swap/twap#placing-a-twap-order). Use the [TWAP contract reference](/cow-protocol/reference/contracts/programmatic/twap) to encode a schedule.
