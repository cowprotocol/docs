---
sidebar_position: 3
description: "See how CoW Protocol batches eligible orders, scores solver solutions and selects winners under its fairness rules."
---

# Batch auctions and the solver competition

An auction is a snapshot of eligible orders offered to solvers for a limited solving window. It can include orders left unfilled in earlier auctions. Winning solutions can settle in separate transactions, and unfilled valid orders can return to later auctions.

Solvers submit **solutions**, also called bids: proposed trades and execution amounts for a subset of orders. A solver can submit multiple alternatives, including solutions on one directed token pair and bundles spanning several pairs. Combining orders can unlock [CoWs](/cow-protocol/concepts/how-it-works/coincidence-of-wants), shared routing and cost savings. This is why the competition is **combinatorial**.

## What is being scored?

The score measures the value of eligible trades under the competition’s formulas. At a high level it adds **user surplus over the order’s limit** and the protocol fees counted by the mechanism, converting token amounts to a common native-token value using auction reference prices. Buy-order surplus is converted according to the scoring formula; the score is not simply the displayed output amount or the difference from a quote.

Costs affect the execution amounts solvers can offer. Quotes, scoring reference prices and the trader’s signed limit have different roles. For the formulas and eligible just-in-time liquidity, see [What is solving?](/cow-protocol/reference/core/auctions/the-problem).

## Fairness and winner selection

The [fair combinatorial auction paper](https://arxiv.org/abs/2408.12225) formulates the choice of prices and traded amounts as an optimization problem subject to a fairness constraint. The protocol selects winning bids in four steps:

1. Compute scores, including a score for each **directed token pair** in a solution. WETH → USDC and USDC → WETH are different directions.
2. For each direction, find the highest-scoring submitted solution that trades only that direction. This supplies a reference score when such a bid exists; a single-direction solution may contain several orders.
3. Reject a multi-direction solution if its score for any represented direction is lower than that direction’s available reference score. This prevents a bundle’s gains on one direction from justifying a worse aggregate score on another.
4. Select compatible surviving solutions. Solutions are ranked by total score and chosen greedily when their scored directions do not overlap earlier winners, up to a configured winner limit. The EVM Autopilot shuffles bids before the stable score sort, so equal-score bids have randomized ordering. [Autopilot bid ordering](https://github.com/cowprotocol/services/blob/a43632e1551cd53767703e62285b6ca9f235fdae/crates/autopilot/src/run_loop.rs#L713-L720)

Fairness compares aggregate direction scores against submitted references, rather than each order against every possible standalone execution. Greedy selection does not guarantee the globally highest-scoring combination.

These are service-level rules, introduced through [accepted CIP-67](https://forum.cow.fi/t/cip-67-moving-from-batch-auction-to-the-fair-combinatorial-auction/2967) and implemented in the [selection code](https://github.com/cowprotocol/services/blob/4603c1e341dc423f118dd911a6ba66f3f7536256/crates/winner-selection/src/arbitrator.rs). They are distinct from the on-chain order checks.

## Uniform prices: which scope?

**Uniform directional clearing prices (UDCP)** concern orders trading the same pair in the same direction within a solution, at the swap-price level defined by competition policy. The policy permits deviations for hook gas costs. Fees and differing order features mean displayed all-in prices need not be identical.

This is not one global price for every token across unrelated pairs, winning solutions, transactions or an entire block. The restriction of uniform prices across token pairs was removed by CIP-67. The EVM settlement calldata contains a price vector, but can encode repeated token entries and per-trade prices; that representation alone does not enforce the competition’s UDCP policy. The contract enforces each authorized order’s own limit.

## Incentives and enforcement

Selection gives solvers the right to submit their solutions for settlement. Rewards and possible penalties use counterfactual competition outcomes and settlement performance, subject to policy and caps. These incentives encourage competitive, executable bids.

Off-chain validation, monitoring and governance address matters such as bid/settlement consistency, fees, hooks and baseline-execution policy. **EBBO** is a defined baseline-liquidity policy, not a live best-price oracle in `GPv2Settlement`. Consult the canonical [competition rules](/cow-protocol/reference/core/auctions/competition-rules), [rewards](/cow-protocol/reference/core/auctions/rewards) and [bonding pools](/cow-protocol/reference/core/auctions/bonding-pools) for operational specifications.

This page explains the regular auction path. [Fast-path orders](/cow-protocol/concepts/order-types/fast-path-orders) can settle outside that competition. For Solana creation and settlement, see the [Solana lifecycle guide](/cow-protocol/integrate/solana). [Security and guarantees](/protocol/security) explains execution risks and enforcement boundaries.
