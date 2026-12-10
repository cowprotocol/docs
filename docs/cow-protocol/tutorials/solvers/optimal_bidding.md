---
id: optimal-bidding
sidebar_position: 12
description: "Calculate a bid for a solver solution and account for slippage, settlement risk and reward rules."
title: "Bidding strategy"
---

This guide describes a recommended bidding strategy for solvers in CoW Protocol’s combinatorial auction, that is, the bid each solver should submit by default for a given solution, optimal under the standard assumptions that a solver values its own solution truthfully and does not model competitor behaviour.
It gives a per-solution formula, the inputs required to compute it, and the cases where deviating from this recommendation may be profitable but requires additional information or assumptions, which is what the later sections cover.

The intended reader is someone running or planning to run a CoW Protocol solver who wants a self-contained operational reference.

:::info
**TL;DR: How to bid?**

For each solution $x$ a solver can settle, estimate its value $S(x)$ net of execution costs, the probability $p(x)$ that the settlement lands on chain before the deadline, and the penalty cap $c_l$ of its orders.
Writing $S = S(x)$ and $p = p(x)$ for this solution, the recommended bid is

$$
s_{\text{rec}}(x) = \max\!\left(pS,\ S - \frac{1-p}{p}\,c_l\right)
$$

that is, the value the solution is expected to deliver, adjusted downward for the probability that the settlement does not land on chain.
The score should be neither inflated to win more auctions nor reduced to retain more value: under the standard mechanism, the reported score determines only whether the solution wins, not the solver's payoff conditional on winning.
After winning, compare the cost of adverse slippage with the value retained in the solution plus any penalty avoided by settling.
Apply the formula to feasible solutions with $S(x) > 0$ and $0 < p(x) \leq 1$. A route with no chance of timely settlement should be excluded.
:::

## Overview

For each candidate solution $x$ the solver can submit, estimate the value it creates and the probability it settles successfully.
Use the risk-adjusted score as a target when constructing trades and prices.
This is a dominant strategy in a simplified mechanism explained below and a robust starting point in production.
Deviations from it require data about competitor scores, reward-cap binding, or fairness-filter effects.

## The auction setting

The protocol runs a **combinatorial auction** (see [competition rules](/cow-protocol/reference/core/auctions/competition-rules#off-chain-protocol)).
In each auction, a solver can submit candidate **solutions**.
A solution commits to settling a specified set of orders. The engine returns trades, prices and interactions. The driver computes the **score** $s$ from the resulting executions and applicable fee policies, then reports it to Autopilot. Autopilot evaluates the proposed executions during winner selection. [Engine response](https://github.com/cowprotocol/services/blob/a43632e1551cd53767703e62285b6ca9f235fdae/crates/solvers-dto/src/solution.rs#L76-L99) · [Driver response](https://github.com/cowprotocol/services/blob/a43632e1551cd53767703e62285b6ca9f235fdae/crates/driver/src/infra/api/routes/solve/dto/solve_response.rs#L69-L105)
A solution may cover:

- A single directed token pair (one or more orders).
- Multiple directed token pairs (a batched solution, useful when coincidences of wants (CoWs) between pairs allow for peer-to-peer trading or when shared gas improves the routing).

Autopilot scores the directed pairs and filters unfair batches. It visits the survivors in descending score order and accepts each candidate whose scored directions are still available, up to the winner limit. This greedy rule can leave a higher-scoring combination unselected. [Fairness and winner selection](/cow-protocol/concepts/introduction/fair-combinatorial-auction#fairness-and-winner-selection)

For each winning solver, the protocol computes a performance reward by comparing the selected outcome with the reference outcome, computed by running winner selection again without that solver.
This reward is bounded by the lower penalty cap ($c_l$) and the upper reward cap ($c_u$) (see [rewards](/cow-protocol/reference/core/auctions/rewards#performance-rewards)).

After winning, the solver is responsible for settling on chain.
If the settlement misses the inclusion deadline, the settlement is **unset**. This reduces the performance reward and can result in a penalty of at most $c_l$. When $c_l = 0$, the penalty is zero. Account for this settlement risk when choosing how much value the proposed execution shares.

For simplicity, the rest of this guide assumes the solver is the only winner of the auction.
In that case, the penalty for an unset is $\min(\text{reference score}, c_l)$ (see the [performance reward formula](/cow-protocol/reference/core/auctions/rewards#performance-rewards) for the general case).

## Score and value

Let $x$ denote a candidate solution: the set of orders to be executed, their effective executed amounts, and the routing/liquidity sources used to execute them.

There are two main ways to assign value to a solution.
Conflating them is the most common source of confusion.

- $S(x)$: the solver’s estimate of total value created by solution $x$, net of execution costs (gas, AMM fees, slippage against liquidity sources used in the route).
- $s(x)$: the score induced by the proposed executions and applicable fees for solution $x$.

In the economic model below, the score induced by solution $x$ has three components:

$$
\begin{aligned}
s(x) &= \text{user surplus} \\
     &+ \text{protocol fee} \\
     &+ \text{partner fee}
\end{aligned}
$$

The user receives only the user surplus component.
The remaining two are value generated by the trade that the protocol and any integrating partner collect.

The solver retains the difference $S(x) - s(x)$, typically held as buffers in the settlement contract and reconciled weekly (a solver could also transfer the amount to itself immediately in the settled token).
The guidance below assumes scores correspond to actual economic value in the unit the protocol uses for scoring.

**Example.** The user sells 10 ETH and asks for at least 17,000 USDC.
The solver's router finds a route that returns 17,110 USDC for the 10 ETH, and settling costs 10 USDC in gas:

|               |     USDC |
| ------------- | -------: |
| Route output  |   17,110 |
| User's limit  | − 17,000 |
| Gas           |     − 10 |
| **Value $S$** |  **100** |

The solver now decides how to share these 100 USDC.
Part goes to the user as surplus, part pays the order's fees, and the rest stays with the solver.
The first two parts make up the score.

If the order pays 10 USDC in fees and the solver promises the user 60 USDC of surplus, the score is $s = 70$ and the solver keeps $S - s = 30$.

## Recommended bid

For each candidate solution $x$ the solver can submit, estimate:

- $S(x)$: net value the solution delivers
- $p(x)$: probability the settlement succeeds before the auction deadline (does not become unset)
- $c_l$: lower penalty cap.

The recommended bid should account for both settlement risk and the fact that the solver's downside on an unset is capped.
With $S = S(x)$ and $p = p(x)$, use this target score:

$$
s_{\text{rec}}(x) = \max\!\left(pS,\ S - \frac{1-p}{p}\,c_l\right)
$$

The two terms correspond to two regimes.

When the penalty cap does not bind, settlement risk discounts the value of the execution directly:

$$
s_{\text{rec}}(x) =  p(x)\ S(x)
$$

When the lower penalty cap **does** bind, the loss from an unsuccessful settlement is bounded by $c_l$, so the cap on the unset penalty lets the solver share more surplus with the user:

$$
s_{\text{rec}}(x) = S(x) - \tfrac{1 - p(x)}{p(x)} \big(c_l\big)
$$

The recommended score is therefore the larger of the uncapped risk-adjusted score and the penalty-cap-adjusted score.
For $S(x)>0$ and $p(x)>0$, the model gives a positive recommended score. The proposed execution must also pass the driver’s checks and fit its configured proposal limit.

A strategy is dominant if it is the best choice regardless of what other solvers submit.
The recommendation above is a dominant strategy in a simplified mechanism where the reward cap does not bind and only one order is settled. A solver does not need to predict the reference score or model competitor behaviour to choose their score.

The intuition is that, given the reward mechanism's second-price characteristics, changing the reported score only changes whether the solution wins.
It does not change the solver’s payoff.
Lowering the score may lose profitable wins, while raising it may win unprofitable ones.

## Worked example

Continuing with the 10 ETH order, the solution creates a value of $S = 100$ USDC to be shared.
Suppose the solver settles 90% of its wins in time ($p = 0.9$) and the order's penalty cap is $c_l = 45$ USDC.
These are the three inputs to the formula.
The penalty cap here is chosen large to make the effect visible; real penalty caps depend on the chain and the token pair (see [penalty caps](/cow-protocol/reference/core/auctions/rewards#penalty-caps)).

|                                                                 |   USDC |
| --------------------------------------------------------------- | -----: |
| $p \cdot S = 0.9 \times 100$                                    |     90 |
| $S - \frac{1-p}{p} \cdot c_l = 100 - \frac{0.1}{0.9} \times 45$ | **95** |
| **Recommended bid $s_{\text{rec}}$**                            | **95** |

The solver bids 95: it promises the user 85 USDC of surplus (95 minus 10 in fees) and keeps 5.

To see why 95 is right, compare it with bidding the full value (100) and with ignoring the penalty cap (90).
The table looks at four cases of what competitors do, each summarised by the reference score $s_{\text{ref}}$, the score reached by rerunning winner selection without this solver.
The value of a win is $0.9 \cdot (100 - s_{\text{ref}}) - 0.1 \cdot \min(s_{\text{ref}}, 45)$:

| Competition $s_{\text{ref}}$ | Value of a win, without cap | Value of a win, with cap | Bid 100    | Bid 90   | Bid 95     |
| ---------------------------: | --------------------------: | -----------------------: | ---------- | -------- | ---------- |
|                           85 |                          +5 |                       +9 | Wins, +9   | Wins, +9 | Wins, +9   |
|                           93 |                          −3 |                     +1.8 | Wins, +1.8 | Loses, 0 | Wins, +1.8 |
|                           97 |                          −7 |                     −1.8 | Wins, −1.8 | Loses, 0 | Loses, 0   |
|                          105 |                         −15 |                       −9 | Loses, 0   | Loses, 0 | Loses, 0   |

Bidding 100 wins an auction that loses money in expectation.
Bidding 90 misses a profitable one.
Bidding 95 takes every profitable win and skips every loss.

## Slippage and unsuccessful settlements

Solvers can choose not to settle a selected solution, for example, if the desired routing would return significantly fewer tokens than expected.
One way to implement this is to set a slippage tolerance $\gamma$: the maximum negative slippage the solver is willing to absorb between bidding and settlement.
If negative slippage would exceed $\gamma$, the settlement does not happen.

A conservative tolerance per submitted solution:

$$
\gamma(x) = S(x)-s(x)+\min(c_l,s(x))
$$

The solver compares the payoff from settling through adverse slippage with the realised payoff from unsetting.
Settling yields approximately $S(x)−s(x)− \gamma$.
Unsetting instead incurs a penalty $\min(s(x),c_l)$.
The slippage tolerance is therefore the point at which the solver is indifferent between these two outcomes.

**Example.** Continuing the previous example, the solver won the 10 ETH order with a score of 95, keeping 5 USDC.
Its tolerance is 100 − 95 + 45 = 50 USDC: the 5 USDC it kept, plus the 45 USDC penalty that settling avoids.

| Negative slippage | If the solver settles | If it does not settle | Decision      |
| ----------------: | --------------------: | --------------------: | ------------- |
|                30 |          5 − 30 = −25 |                   −45 | Settle        |
|                50 |          5 − 50 = −45 |                   −45 | Indifferent   |
|                70 |          5 − 70 = −65 |                   −45 | Do not settle |

For small solutions where $s(x)\leq c_l$, this reduces to $\gamma(x)\approx S(x)$.
For larger solutions, it becomes $\gamma(x)\approx S(x)-s(x)+c_l$, meaning the solver tolerates less negative slippage than $S(x)$, since unsetting costs at most $c_l$.

## Fairness filtering

A batched solution is excluded by the fairness filter if it under-delivers on any directed token pair relative to the per-pair reference outcome (constructed from the best individual-pair solutions across all solvers).

Two operational implications:

**Submit individual-pair fallbacks.** If a solver has a batched solution covering multiple pairs, also submit the underlying individual-pair solutions.
A high-scoring batched solution that fails fairness is worth zero.
Individual-pair fallbacks let the solver compete for those directions if the driver can forward the candidates. They still need to pass winner selection.

**Verify batched solutions pass the filter.** Check the batched score on each direction against the single-direction bids available to you. Autopilot computes the actual reference from all submitted bids. Use recorded competition results to investigate filtering after the auction.

## Reward cap

The upper reward cap $c_u$ makes the mechanism first-price-like when it binds.
Beyond the cap, increasing the induced score no longer increases the solver’s protocol reward, but it can still reduce the value the solver retains.
In that regime, shading the score downward can increase expected profit.
Doing so safely, however, requires a model of competitor scores: shading too far increases the probability of losing the auction.

Empirically on Ethereum mainnet ([Dune](https://dune.com/queries/7560960) query, ~2,000 auctions, of which 1,464 had winning batches), the cap binds in about a third of winning batches, but the value at stake is usually small and concentrated in tail auctions:

| Metric                       | Value                |
| ---------------------------- | -------------------- |
| Auctions where cap binds     | ~34.8% (510 / 1,464) |
| Median clipped, when binding | \~0.0002 ETH (\~$1)  |
| p99 clipped, when binding    | \~0.075 ETH (\~$300) |
| Max clipped, single auction  | ~0.849 ETH           |

The recommended score remains the protocol's suggested starting point because it does not require predicting competitor behaviour.
Solvers are free to use different scoring strategies, including reward-cap-aware shading, based on their own models of competition, execution risk, and expected payoff.

## Consistency rewards

[CIP-85](https://snapshot.box/#/s:cow.eth/proposal/0xb488c343df3ba5f3857a4c7a920a74e18c13a2cdce99d27af34216803da6abff) distributes a weekly consistency budget across solvers based on participation.
Penalties paid on unsets feed this budget, so a solver receives back a fraction: their share of the budget at week-end.
The exact value of the share depends on aggregate weekly metrics that themselves depend on other solvers' behaviour.
The formula above ignores these effects.

## Practical checklist

For each candidate solution $x$:

1. Estimate $S(x)$ and $p(x)$, and compute $c_l$ as the sum of the [penalty caps](/cow-protocol/reference/core/auctions/rewards#penalty-caps) of all orders in the solution.
2. Compute the [recommended score](#recommended-bid) using those inputs.
3. Set the settlement slippage tolerance using $\gamma(x) = S(x)-s(x)+\min(c_l,s(x))$
4. For batched solutions, compare each directed score against the single-direction bids available to you.
5. Include viable single-direction fallbacks within the driver’s proposal limit.

The reward cap, consistency rewards and quote rewards can also affect how profitable a bid is.
Solvers are free to experiment with moving away from the recommended bid to account for them.
