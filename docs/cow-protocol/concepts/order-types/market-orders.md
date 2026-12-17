---
sidebar_position: 1
description: "See how a market order uses a quote-derived limit to bound the price you accept."
---

# Market orders

Market orders seek a prompt fill, but the timing and execution rate can vary. [Compare order types and capabilities](/protocol/order-types).

Their limit conditions are derived from a recent quote and the selected price tolerance; the acceptable rate can be worse than the quoted rate.

When users place a market order on CoW Protocol, they authorize concrete limits derived from a quote and their selected tolerance. Solvers compete to execute within those limits. An ordinary CoW Swap market order is **fill or kill**: the solver needs liquidity for the full amount in one fill. Integrations should read the signed `partiallyFillable` field to determine fill policy. [CoW Swap order parameters](https://github.com/cowprotocol/cowswap/blob/487c48f110ec4a6cf83992360b3092637a7624c5/apps/cowswap-frontend/src/modules/swap/updaters/index.tsx)

As with other exchanges, users also need to specify a "slippage tolerance" which allows the price to deviate by a chosen percentage. Wider tolerance permits a worse outcome and does not ensure execution.

:::note

The signed bound is enforced on a valid settlement, while [MEV mitigation](../benefits/mev-protection) reduces particular exposures. Neither means that an adverse execution within that bound is impossible.
If the solvers are able to find optimizations within the batch auction your order is settled with, you may also get a better price.

:::

## Getting started

Wanting to make a market order? Check out our [market order tutorial](/cow-protocol/tutorials/cow-swap/swap).
