---
sidebar_position: 2
description: "See how a solver engine selects orders from an auction and proposes routes for settlement."
title: "Solver engine"
---

The Solver Engine implements the [matching system](https://en.wikipedia.org/wiki/Order_matching_system) of the CoW Protocol batch auction.
As part of the auction lifecycle, it receives a request from the [driver](driver) containing a potentially pre-processed auction instance and returns information about which order to execute together with instructions on how to achieve the desired execution using on-chain liquidity "interactions". 

:::note

Solver teams aiming to use the open-source driver implementation need to implement their own solver engine.

:::

## Overview

The reference engine at `5d1c273` offers three CLI modes. `baseline` solves individual orders using supplied on-chain liquidity. `okx` and `bitget` use the corresponding aggregator API. [Pinned CLI](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/solvers/src/infra/cli.rs#L37-L56) · [Example configurations](https://github.com/cowprotocol/services/tree/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/solvers/config)

## Architecture

The driver appends `solve` to the engine’s configured base URL. These are the two HTTP exchanges for a regular EVM auction. [Engine API](/cow-protocol/reference/apis/solver) · [Driver API](/cow-protocol/reference/apis/driver)

```mermaid
sequenceDiagram
    participant Autopilot
    participant Driver
    participant Engine
    Autopilot->>Driver: POST /solve to the named driver
    Driver->>Engine: POST /solve with orders, tokens, liquidity and deadline
    Engine-->>Driver: Candidate trades, prices and interactions
    Driver->>Driver: Encode, simulate and score candidates
    Driver-->>Autopilot: Scored candidates and per-order amounts
```

| Response | Fields carried by each candidate in `solutions` |
| --- | --- |
| Engine → driver | `id`, `prices`, `trades`, `interactions`. The engine can include a gas estimate. |
| Driver → Autopilot | `solutionId`, `submissionAddress`, `score` and `orders` keyed by UID, with limit and executed amounts. The reference driver also serializes the compatibility field `clearingPrices`. |

An engine with no feasible trade returns `{"solutions":[]}`. For a nonempty response with its matching request, see the [worked auction](/cow-protocol/reference/core/auctions/schema#worked-auction). [Request construction](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/solver/mod.rs#L422) · [Engine response type](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/solvers-dto/src/solution.rs#L76-L97) · [Driver response type](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/api/routes/solve/dto/solve_response.rs#L69-L104)

The information received by the driver should be sufficient to produce valid responses, meaning that the solver engine could be implemented as a pure function.
However, in practice, solver engines often benefit from additional state management, such as indexing liquidity sources and simulating execution routes for more accurate cost estimates, to remain competitive.

## Methodology

The inner workings are engine specific and highly depend on the underlying matching algorithm.
While third-party aggregator algorithms are proprietary (the engine simply calls their API for as many orders as possible), the baseline solver engine can give an idea of how to generate basic solutions for simple problem instances. 

### Baseline

For each order in the problem set, this solver implements a greedy single-path output maximization algorithm in a weighted graph where vertices correspond to tokens and edges correspond to AMMs providing liquidity between tokens with their output equal to the exchange rate as defined by AMM function given the input amount.
Outputs are adjusted to consider the execution cost of updating the AMM when used, using fixed gas amount estimates but taking into account the gas price provided in the auction input.
The graph originates over a set of "base tokens" plus the buy and sell token of the order.
The order trades from sell token to buy token. The baseline seeks the largest output for a sell order or the smallest input for a buy order. For a partially fillable order it can retry with successively smaller amounts, bounded by its configured maximum attempts. It solves individual orders without matching them into Coincidences of Wants. [Baseline implementation](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/solvers/src/domain/solver/baseline.rs)

## Flash loans

When the driver supplies an order’s `flashloanHint`, include the costs of its lender, borrower adapter, hooks and repayment in the proposed execution. The engine may omit the solution’s `flashloans` field to reuse the available hints for the orders it fills. If it supplies the field, the driver uses that map, keyed by order UID. An empty map explicitly selects no loans. [Driver response handling](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/solver/dto/solution.rs#L234-L252)

The router calls settlement while the loans are outstanding. If the lender’s repayment check fails, the entire transaction reverts. A mined revert still costs the submitting account gas. Simulate the full transaction with the selected lender and adapter. [Flash-loan solver guide](/cow-protocol/tutorials/solvers/flashloans_support) · [Router interface](/cow-protocol/reference/contracts/periphery/flashloans#iflashloanrouter-contract)

## Dependencies

Solver engines need to be "registered" inside the driver configuration file to receive requests.
Check `driver::infra::config::file::SolverConfig` for the available configuration parameters.
