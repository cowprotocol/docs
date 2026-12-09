---
sidebar_position: 1
description: "See how the driver prepares auctions, processes solver solutions and submits settlements."
---

# Driver

People interested in running a solver to participate in CoW Protocol mainly want to focus on implementing the most efficient solver engine.
However, there are also many mundane tasks that may not seem like a competitive advantage but have to be done regardless.

## Overview

The driver is a plug-and-play component that teams can run to take care of mundane tasks until it makes sense for them to actually focus on optimizing them.
From the perspective of the protocol a **solver engine _together_ with its driver** are considered a **solver**.

## Architecture

The open-source Rust implementation can be found in the [driver](https://github.com/cowprotocol/services/tree/main/crates/driver) crate.
It has a few CLI parameters which can be displayed using `--help` but is mainly configured using a single `.toml` file.
A documented example file can be found [here](https://github.com/cowprotocol/services/blob/main/crates/driver/example.toml).

The `driver` sits between the [autopilot](../autopilot) and a [solver engine](solver-engine) and acts as a intermediary between the two.
In case you decide to run the driver for a solver engine the lifecycle of an auction looks like this.

```mermaid
sequenceDiagram
    box protocol
        participant autopilot
    end
    box solver
        participant driver
        participant solver engine
    end
    autopilot->>driver: auction
    driver->>driver: pre-process auction
    driver->>driver: fetch liquidity
    driver->>solver engine: auction
    solver engine-->>driver: set of solutions
    driver->>driver: post-process solutions
    driver-->>autopilot: return scored candidates and order executions
    autopilot->>driver: request to execute the settlement,<br>in case this solver won
    driver->>driver: execute the settlement
```

Splitting the driver from the solver engine is just a design decision to keep the barrier of entry for new solvers low.
However, there is nothing preventing you from patching, forking or reimplementing the driver.
You can even merge the responsibilities of the driver and solver engine into one if you want to build the most optimal solver possible; the only hard requirement is that the component the autopilot interfaces with implements this [interface](/cow-protocol/reference/apis/driver).

## Methodology

### Preprocessing auctions

The auctions sent to the driver by the autopilot only contain the bare minimum of information needed.
But usually a solver engine requires more information than that so the driver pre-processes the auction before forwarding it to the solver engine.
We also want to reduce the overall workload of a solver engine, since it's usually expensive to match an order (in terms of time, RPC requests, API calls, etc.).
That process includes:

- fetching additional metadata (e.g. token decimals)
- discarding orders that cannot be settled (e.g. user is missing balances)
- very basic prioritization of remaining orders (e.g. orders below or close to the market price are most likely to settle)

### Fetching liquidity

Unless you find a perfect CoW you'll need some sort of liquidity to settle an order with.
To get your solver started with a good set of base liquidity the driver is able to index and encode a broad range of fundamental AMMs.
These include `UniswapV2` and its derivatives, `UniswapV3` as well as several liquidity sources from the `BalancerV2` family.
All of these can be individually configured or completely disabled if your solver engine manages liquidity on its own.

### Postprocessing solutions

The driver expects the solver engine to return a recipe on how to solve a set of orders but the recipe itself could not be submitted on-chain.
In the post-processing step the driver applies multiple sanity checks to the solution, encodes it into a transaction that can be executed on-chain and verifies that it actually simulates successfully before it considers the solution valid.
All this is done because solvers can get slashed for misbehaving so the reference driver checks all it can to reduce the risk of running a solver as much as possible.

:::note

The driver encodes all matched orders' pre- and post-hooks for the solver, so the solver does not have to add them in its solution. The `preInteractions` and `postInteractions` that can be added to a solution are only needed for additional calls that the solver needs to execute to make the solution work.

:::

The reference driver can merge compatible solutions when merging is configured. It encodes, simulates and scores the candidates, then forwards up to `max-solutions-to-propose`. The default is one. A higher limit requires [parallel submission accounts](../../solvers/solver-7702-delegate.md). Autopilot applies the [fairness filter and winner selection](/cow-protocol/concepts/introduction/fair-combinatorial-auction#fairness-and-winner-selection) across the forwarded candidates. [Driver proposal limit](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/domain/competition/mod.rs#L517-L536) · [Configuration checks](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/solver/mod.rs#L235-L265)

### Submitting settlements

Autopilot asks the driver to submit each selected candidate by its solution ID.
This is not as straight forward as it sounds when the blockchain is congested and liquidity sources are volatile.
The reference driver can use public or private submission endpoints according to its configuration. A private endpoint and resimulation can reduce exposure to changing chain state. A transaction can still revert and cost gas. [Submission configuration](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/example.toml)

Production solvers using the reference driver should configure [Solver7702Delegate](../../solvers/solver-7702-delegate.md) during initial driver setup. A single pending solver EOA transaction can delay later settlements; auxiliary accounts provide additional nonce lanes while `GPv2Settlement` still sees the solver EOA as the settlement caller.

### Flash loans

An order can describe a flash loan in its appData metadata. Autopilot sends the appData hash in its auction. The reference driver caches full documents by hash and can fetch missing documents with `GET /api/v1/app_data/{app_data_hash}` on the matching Order Book. When flash-loan support is enabled for the engine and the metadata is available, the engine receives a parsed `flashloanHint` along with the appData hash. [Driver appData lookup](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/domain/competition/order/app_data.rs) · [Hint construction](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/solver/mod.rs#L537-L553)

#### Flash loans encoding

The driver encodes the dedicated flash-loan path as `flashLoanAndSettle(loans, settlement)` on the configured router. Each loan carries the amount, token, lender and borrower adapter. The settlement argument includes the full `settle` calldata. Both the submitting solver and the router need authorization for their respective calls. The router requests the loans through their adapters, then calls settlement inside the nested callbacks. [Router interface](/cow-protocol/reference/contracts/periphery/flashloans#iflashloanrouter-contract) · [Driver encoding](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/domain/competition/solution/encoding.rs)

The adapter, settlement interactions and order hooks determine how principal reaches its intended use and how the lender receives principal and any premium. Include the complete route in simulation. See the [solver flash-loan guide](/cow-protocol/tutorials/solvers/flashloans_support) for the order-to-solution field mapping and a worked Aave integration.

## Considerations

As you can see the driver has many responsibilities and discussing all of them in detail would be beyond the scope of this documentation but it's worth mentioning one guiding principle that applies to most of them:
make the driver do as _little_ work as possible in the hot path when processing an auction.

Because having more time for the solver to compute a solution leads to a more competitive solver every process in the driver should introduce as little latency as possible.
Also the blockchain is obviously the single source of truth for a lot of the state in the driver and fetching state from the network can be quite slow.

To reconcile these aspects many internal components listen for new blocks getting appended to the blockchain.
Whenever that happens the driver fetches all the relevant information and caches it.
When the next auction comes in and the driver actually needs that data it's already up-to-date and ready to be used.

### Dependencies

Autopilot uses the driver’s solve and settle endpoints for the auction competition. The Order Book can also use configured drivers for quote requests.
You can easily set this up locally yourself but for a driver to participate in the competition in CoW Protocol the accompanying solver has to be bonded and registered in the CoW Protocol off-chain infrastructure.
For this, please reach out via the [CoW Discord](https://discord.gg/cowprotocol).
