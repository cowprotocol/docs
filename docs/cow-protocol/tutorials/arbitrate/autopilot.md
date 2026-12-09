---
sidebar_position: 2
description: "See how the autopilot cuts auctions, runs the solver competition and stores auction data."
---

# Autopilot

## Overview

The autopilot is the engine that drives forward CoW Protocol.

## Architecture

Running at a regular interval, it keeps an up-to-date view on the state of the protocol, synthesizes this data into an _auction_, broadcasts this auction to each of the solvers, and finally selects which solutions may proceed to settlement.

Traders submit orders to the Order Book. A production Autopilot builds auctions for its configured network and communicates with registered drivers. A shadow instance can replay auction flow without submitting settlements. [Shadow setup](/cow-protocol/tutorials/solvers/local_test)

Its role can be broadly summarized into these main purposes.

1. [Cutting auctions](#cutting-auctions)
   - Data availability consensus around which orders are valid for a given batch
   - The initial exchange rates for each traded tokens which are used to normalize surplus across different orders
2. [Solver competition](#solver-competition)
   - Data availability consensus around the available solution candidates and their score
   - Asking each winning driver to settle its selected solution
3. [Auction data storage](#auction-data-storage)

```mermaid
sequenceDiagram
    participant database
    participant blockchain
    participant autopilot
    box external solvers
      participant solver 1
      participant solver 2
      participant solver 3
    end

    par data retrieval
      autopilot->>+database: Get order information
      database->>-autopilot: Uids, signatures, owners...
    and
      autopilot->>+blockchain: Get order information
      blockchain->>-autopilot: On-chain cancellations, ETH flow...
    end

    # auction
    Note over autopilot: Cut auction
    par broadcast current auction
      autopilot->>solver 1: /solve
      activate solver 1
    and
      autopilot->>solver 2: /solve
      activate solver 2
    and
      autopilot->>solver 3: /solve
      activate solver 3
    end
    solver 3->>autopilot: Proposed batch
    deactivate solver 3
    solver 1->>autopilot: Proposed batch
    deactivate solver 1
    solver 2->>autopilot: Proposed batch

    Note over autopilot: Select compatible winners (one shown)
    autopilot->>+solver 2: /settle
    solver 2->>+blockchain: Execute transaction
    blockchain->>-solver 2: Transaction receipt
    solver 2->>-autopilot: Settlement request completed

    autopilot->>database: Store auction data
```

## Methodology

### Cutting auctions

Autopilot builds an auction from orders that pass its eligibility filters.
To handle this, it needs to maintain a complete overview of the protocol.

Much of the order data it needs is collected through the database, which is shared with the orderbook.
The database stores the vast majority of available order information, including user signatures.

Other information can only be retrieved on-chain and is updated every time a new block is mined. For example, it needs to know from the protocol:

- Which [pre-signatures](/cow-protocol/reference/core/signing-schemes#presign) have been set
- If new [native token orders](/cow-protocol/reference/contracts/periphery/eth-flow) have been created
- Tracking which orders have been [invalidated](/cow-protocol/reference/contracts/core/settlement#invalidateorder) by the user
- Detecting if a batch has been settled and it should prepare a new auction

Retrieved information isn't limited to the CoW Protocol itself.
The autopilot needs to provide a reference price for each token in an order (a numéraire);
the reference price is used to normalize the value of the [surplus](/cow-protocol/reference/core/auctions/the-problem), since the surplus must be comparable for all orders and two orders could use the most disparate `ERC-20` tokens.
The reference token is usually the chain's native token, since it's the token used to pay for the gas needed when executing a transaction. 
Orders whose price can't be fetched are discarded and won't be included in an auction.

Native token price fetching is handled by an integrated price estimator in the autopilot.
The price is fetched from multiple sources and may change based on the current configurations.
The configured native-price estimators supply these reference rates.

Autopilot filters orders with unsupported tokens or pending pre-signatures. Its balance filter is configurable. When enabled, it makes exceptions for orders whose balances can change during settlement, including ERC-1271 orders and orders with wrappers. The pinned implementation defers ERC-1271 signature validation to the driver and settlement. Inclusion in the auction leaves execution dependent on the full transaction and current chain state. [Order filters](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/autopilot/src/solvable_orders.rs#L434-L465) · [Signature and balance checks](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/autopilot/src/solvable_orders.rs#L550-L600)

### Solver competition

Autopilot sends the auction to each driver’s `POST /solve`. Each returned candidate includes its solution ID, submission address, score and order executions. Autopilot uses order limits, execution amounts and auction reference prices to score the directed token pairs. It filters unfair batches, ranks surviving candidates by score and greedily selects candidates whose scored directions do not overlap earlier winners, up to the configured winner limit. [Fairness and winner selection](/cow-protocol/concepts/introduction/fair-combinatorial-auction#fairness-and-winner-selection) · [Scoring implementation](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/winner-selection/src/arbitrator.rs#L64-L108)

For each winning candidate, Autopilot calls the driver’s `POST /settle` with `auctionId`, `solutionId` and `submissionDeadlineLatestBlock`. The block number is the last block in which the transaction can be included. The driver handles on-chain submission. [Settlement request](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/openapi.yml#L622-L641)

### Auction data storage

The data returned by the solver is stored by the autopilot in the database.
Other auction data is recorded as well, for example surplus fee for limit orders and the score returned by each solver.
It also records the result of executing the settlement on-chain in order to track the difference in score caused by negative or positive slippage.

This data will be used to compute the [solver payouts](/cow-protocol/reference/core/auctions/rewards).

## Considerations

### Complexities

A typical challenge in the autopilot is handling block [reorgs](https://www.alchemy.com/overviews/what-is-a-reorg).
The autopilot must be able to revert as many actions as possible in case of a reorg; everything that can't be reverted must be accounted for in the stored data.

In practice this means that some information (e.g., competition data by transaction hash) is only available after a "reorg safe" threshold of blocks have been proposed.

### What the autopilot doesn't do

The reference driver simulates candidates before bidding. Autopilot ranks proposals using their order executions and records the competition and settlement outcome. Comparing the executed settlement with the bid belongs to monitoring and accounting.
The solver payouts are handled outside of the autopilot code.

Governance can penalize violations of the [competition rules](/cow-protocol/reference/core/auctions/competition-rules), including through the solver’s bonding pool.[^barn]

[^barn]: When testing a solver on Barn, confirm the staging competition’s rules and settlement configuration with the operator. [Staging onboarding](/cow-protocol/tutorials/solvers/onboard#5-joining-the-staging-barn-competition)
