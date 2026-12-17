---
sidebar_position: 3
description: Compare a sell or buy fill with the signed limit and the earlier quote, including partial fills and fees.
---

# Price improvement and surplus

**Surplus** measures how much better a fill was than the trader’s signed limit. **Improvement over a quote** measures how much better it was than the estimate shown before signing. A fill can deliver surplus even if the trader receives less than the quote. Save the quote and the final order terms if you want to report both comparisons. [Life of an order](/cow-protocol/concepts/how-it-works/flow-of-an-order)

## Compare the same trade size

In both examples the trader exchanges exactly 1 WETH. The amounts are hypothetical and assume zero fees.

| Order | Signed limit for the fill | Quoted estimate | Actual fill |
| --- | --- | --- | --- |
| Sell 1 WETH for USDC | Receive at least 1,900 USDC | Receive 2,000 USDC | Receive 1,980 USDC |
| Buy 1 WETH using USDC | Spend at most 2,100 USDC | Spend 2,040 USDC | Spend 2,010 USDC |

For the **sell**, the trader receives 80 USDC above the floor but 20 USDC below the quote. For the **buy**, the trader spends 90 USDC less than the cap and saves 30 USDC against the quote. A sell measures additional **buy tokens** received. A buy measures **sell tokens** saved. [Settlement limit and execution calculations](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/src/contracts/GPv2Settlement.sol#L349-L421)

## Account for partial fills and fees

Compare the transfer for each fill with the limit for that quantity. If the sell above allows partial fills and only 0.4 WETH trades, its proportional floor is 760 USDC. Receiving 792 USDC yields **32 USDC of surplus on that fill**. The remaining 0.6 WETH has no realized surplus. Sum the executed amounts across trades with the same order UID and use token base units when implementing the calculation. For a quote comparison on a partial fill, label a scaled full-order quote as an estimate. A fresh quote for the smaller size can have a different unit price. [Find trades and confirm settlement](/build/guides/track-an-order#find-executions-and-confirm-settlement)

Compare net amounts on the same fee basis. For example, if a route produces 2,010 USDC before an applicable 10 USDC fee, the receiver gets 2,000 USDC. Against a net quote of 2,000 USDC, the improvement is zero. On the sell side, include any separately charged sell-token fee in the total debit. Avoid subtracting a fee a second time from a reported net amount. For a typical EVM order, the trader signs off-chain and a solver submits the settlement transaction. The trader pays gas separately for a token approval or on-chain cancellation they submit. [Fee calculations and worked example](/governance/fees) · [Settlement debit and payout](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/src/contracts/GPv2Settlement.sol#L418-L441)

## Where better execution can come from

Solvers can match compatible orders against one another, share an external liquidity interaction across trades, split a route or draw on private inventory. Matching two users directly can avoid a pool fee on the matched portion. Available liquidity, fees and time to settle affect what the trader ultimately receives. [Coincidence of Wants](/cow-protocol/concepts/how-it-works/coincidence-of-wants) · [Solver competition](/cow-protocol/concepts/introduction/fair-combinatorial-auction)

The order’s price bound also applies to a limit order or an eligible TWAP part. Expiry and fill policy control whether and how much can trade. Contract wallets can add conditional logic, and hooks can request actions around a swap. These choices change when or how the trade executes. Measure the resulting fill against its own authorized terms. [Order types and capabilities](/protocol/order-types) · [Settlement and competition guarantees](/protocol/security)
