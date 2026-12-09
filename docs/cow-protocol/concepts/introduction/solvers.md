---
sidebar_position: 2
description: "See how solvers propose execution routes and compete to fulfill trading intents."
---

# Solvers

Solvers are independent, bonded participants. Anyone can develop a solver; production settlement requires the applicable admission and allowlist process.

![Solvers](/img/concepts/solvers.png)

Once a user submits an [intent](intents), the protocol groups it alongside other intents in a batch auction.
As soon as a batch is "closed for orders", meaning that it stops considering new orders, the protocol runs a [competition](/cow-protocol/concepts/introduction/fair-combinatorial-auction) where solvers submit solutions for the intents in the batch.

The [fair combinatorial auction](/cow-protocol/concepts/introduction/fair-combinatorial-auction) scores and filters submitted solutions, then selects compatible winners. There can be several winning solutions and separate settlement transactions.

Solvers face [rewards and possible penalties](/cow-protocol/reference/core/auctions/rewards) under the current competition policy. These incentives encourage competitive, reliable execution.

## How solvers work

On EVM, users approve the [Vault Relayer](/cow-protocol/reference/contracts/core/vault-relayer), rather than a solver. The [settlement contract](/cow-protocol/reference/contracts/core/settlement) verifies the authorized order and its price, quantity, validity and fill state before the relayer pulls funds. Approval grants spending permission without escrowing the balance.

See [Security and guarantees](/protocol/security) for enforcement boundaries, or [Solvers](/solvers) for implementation and onboarding.
