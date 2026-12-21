---
sidebar_position: 1
description: "Follow an EVM ERC-20 sell order from a quote through authorization, solver competition, settlement and fill verification."
title: "Life of an order"
---

Alice wants to sell 1 WETH for USDC on an EVM chain. Follow her order from the initial quote through a regular batch auction to settlement.

![CoW Protocol batches eligible orders. Solvers compete using direct matches, ring trades or liquidity pools. Winning solvers submit transactions on-chain.](/img/flow-of-an-order.png)

[View the full-size diagram](/img/flow-of-an-order.png)

One auction can have several winning solutions. Each solution can fill multiple orders in a single transaction. Unfilled orders can enter later auctions while valid, expire or be cancelled.

## 1. Review an estimate and set a bound

**Hypothetical numbers, not a live quote:** Alice wants to spend a total of **1 WETH** for USDC. Suppose a quote estimates **2,990 USDC received after applicable costs**. Alice chooses 0.5% slippage tolerance, so this simplified example sets a minimum of **2,975.05 USDC** (`2990 × 0.995`). She chooses her own address as receiver, a validity time 20 minutes away and a fill-or-kill sell order.

Assume the authorized order has `sellAmount = 1 WETH`, `buyAmount = 2,975.05 USDC` and separate `feeAmount = 0`. Here, network/protocol costs are reflected in the offered return, so a zero fee field does not mean a free trade. A quote can report a nonzero fee estimate. New orders submitted through the EVM Order Book must set the signed `feeAmount` to zero. [EVM order fields](/cow-protocol/reference/core/intents) Use the SDK/API’s amounts, including applicable partner and other fees, rather than subtracting a guessed fixed fee.

Contracts use integer token base units. With WETH’s 18 and USDC’s 6 decimals, those example amounts are `1000000000000000000` and `2975050000`. The [quickstarts](/build) handle decimals, fee conversion and rounding in runnable code.

Alice authorizes **the minimum**. The quoted 2,990 is an estimate, not a promised return or fill. Choosing a wider tolerance authorizes a worse outcome.

## 2. Authorize spending and the order

If needed, Alice confirms an ERC-20 approval to the correct **environment-specific Vault Relayer**. That grants spending permission without moving the WETH into escrow. The application obtains a fresh quote after the approval confirms, reviews the final amounts and asks the wallet to authorize the order.

The ordinary message signature commits to tokens, amounts, receiver, expiry, fill policy and the other signed fields in the correct settlement domain. It is separate from both the approval transaction and submission to the order book. Alice must retain enough WETH and allowance until execution.

Alice usually needs no native gas for the solver’s settlement transaction. Her approval and any on-chain cancellation still cost gas. [Intents](/cow-protocol/concepts/introduction/intents) explains the signed fields and spending permission.

## 3. Submit and enter the competition

The application saves the order UID and submits the signed order to the order book. Acceptance means the service admitted the order; Alice has not yet received USDC. Validation and auction eligibility also depend on order state, balances, token support and service policy.

The order can appear in an auction snapshot with other eligible orders. A solver might match Alice’s WETH with another trader’s USDC, route volume through a pool, or use a market maker. Alice does not have to select that route. The service scores bids, applies fairness filtering and selects compatible winners as described in [Batch auctions and the solver competition](/cow-protocol/concepts/introduction/fair-combinatorial-auction).

## 4. Settle within the authorized conditions

A selected solver submits a settlement transaction. The EVM settlement contract checks Alice’s authorization, validity, limit-price relation and remaining fill amount. Its relayer pulls the sell tokens; settlement interactions source liquidity; the buy tokens go to the authorized receiver. If a required check or call fails, the transaction reverts.

Suppose settlement delivers **3,000 USDC** for the total 1 WETH debit assumed above. She receives **24.95 USDC more than her signed minimum** and **10 USDC more than the quote estimate**. The former is surplus over the limit; the latter is improvement over that quote. Both comparisons use net amounts after applicable fees.

A fill at 2,980 USDC would also satisfy this order, despite being below the quote. A full fill below 2,975.05 would violate its bound.

## 5. Verify completion or account for what remains

The application correlates the UID with executed trades, the successful settlement receipt and asset transfers, then waits for its chain finality policy. An API status alone is not this verification. If a submission response or indexed evidence is missing, [resume tracking by the saved UID](/build/guides/track-an-order) before creating another order.

Other valid outcomes include:

- **No fill yet:** the order can stay open across auctions while valid. Unavailable liquidity, costs, missing balance/allowance or failed inclusion can prevent execution.
- **Expiry:** the contract rejects execution after `validTo`. With ordinary ERC-20 orders, unspent tokens were never escrowed and need no trade refund.
- **Cancellation:** an off-chain cancellation asks the service to stop considering the order; it does not erase a valid signature on-chain. Confirmed on-chain invalidation prevents subsequent fills, but cannot reverse a fill that won the race.
- **Partial execution:** Alice chose fill-or-kill, so this particular order cannot be fractionally filled. With a partially fillable order, each fill must satisfy its price ratio, cumulative execution is bounded, and expiry/cancellation can leave a filled portion and an unfilled remainder. Report both.

A failed settlement attempt does not itself cancel the order. A replacement order has a different identity and can coexist with the first unless it is properly invalidated. [Security and guarantees](/protocol/security) summarizes the relevant checks and assumptions.

## Other execution paths

[Fast-path orders](/cow-protocol/concepts/order-types/fast-path-orders) can settle outside the regular auction. On [Solana](/cow-protocol/integrate/solana), creation is an on-chain transaction, the UID differs from the order PDA and creation signature, and sponsored acceptance can precede creation. Those milestones are distinct from an EVM order-book acknowledgement. Native-token deposits and smart-contract orders also have their own creation steps.

To implement this flow, choose the [EVM SDK](/cow-protocol/integrate/sdk), [JavaScript raw API](/cow-protocol/integrate/api), [Widget](/cow-protocol/integrate/widget) or [Solana SDK](/build/solana/quickstart-sdk). The quickstarts include setup and verification steps.
