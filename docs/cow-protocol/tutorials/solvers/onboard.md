---
sidebar_position: 1
description: Connect an EVM solver engine to shadow order flow, prepare for staging settlements and coordinate production admission.
---

# Join the EVM solver competition

<span id="index" />

First, [exercise the engine locally](#2-locally-developing-your-solver). Then [connect it to shadow](#3-joining-the-shadow-test-competition) to test auction traffic. Moving to [staging](#5-joining-the-staging-barn-competition) introduces on-chain submissions, gas funding and bonding arrangements. [Production](#6-moving-to-production) requires a separate handoff for the network you intend to serve.

## Choose a bonding pool {#1-essential-information-for-joining-the-solver-competition}

<span id="requirements-for-joining-the-cow-dao-bonding-pool" /><span id="service-fees" />

With the **CoW DAO bonding pool**, coordinate onboarding, KYC, driver operation, submission keys and applicable service fees with the onboarding team. With an **independent bonding pool**, arrange vouching with that pool and agree with the competition operator who runs the driver, manages the submission keys and coordinates allowlisting. The pool vouches for a submission address and its rewards address. Follow the [bonding pool procedure](/cow-protocol/reference/core/auctions/bonding-pools) and confirm the pool’s current fees, financial obligations and supported networks before committing funds.

As specified in [CIP-94](https://snapshot.org/#/s:cow.eth/proposal/0x4fe01186f69599f031c3bfb33837f2717960fc9be113ae05c041d7291b9ee957), the CoW DAO pool’s default [service fee](/cow-protocol/reference/core/auctions/accounting#service-fee-on-cow-rewards) is 10% of weekly COW rewards.

## Run the engine locally {#2-locally-developing-your-solver}

Implement `POST /solve`. Start with a recorded or synthetic auction. Check the response against the solver API, then [connect a local driver](/cow-protocol/tutorials/solvers/local_test) and confirm that it can encode and simulate your solution. Record the auction ID, deadline, your response time and any validation error. For an auction with no viable route, return `{"solutions":[]}`.

To check your engine’s HTTP handler, start it locally and run this example with Node.js 20 or later as an `.mjs` file. Set the port to your engine’s listen port. The empty auction exercises the request and response format. Use an auction with fillable orders for the subsequent driver simulation.

```js
import assert from 'node:assert/strict'

const response = await fetch('http://127.0.0.1:8080/solve', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    id: '1',
    tokens: {},
    orders: [],
    liquidity: [],
    effectiveGasPrice: '1000000000',
    deadline: new Date(Date.now() + 60_000).toISOString(),
    surplusCapturingJitOrderOwners: [],
  }),
})
assert.equal(response.status, 200)
assert.deepEqual((await response.json()).solutions, [])
```

Sources: [Solver interface](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/solvers/openapi.yml)

## Connect to shadow order flow {#3-joining-the-shadow-test-competition}

Ask an admin in the [CoW Swap Solvers group](https://t.me/+2Z_-DW57meA1MDlh) which shadow network is available. Give the operator the solver name, team contact, network, engine base URL and any connection restrictions. Use shadow to measure response times, inspect simulated settlements and compare bids on production order flow. Shadow does not send the settlements on-chain.

### Base URL and deadlines {#exposed-endpoint}

For example, give the operator `https://solver.example/shadow/mainnet` **if those are your agreed environment and network**. The pinned driver appends `solve` and posts the auction to `/shadow/mainnet/solve`. Including `/solve` in that configured base would append it twice. Size the reverse proxy for the incoming auction request. Return the solution before the **solver deadline** in the auction. The driver reserves time for post-processing. Its HTTP client can wait until the later **driver deadline**, so a connection that is still open does not mean the engine is on time.

Sources: [Request construction and deadlines](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/solver/mod.rs#L393-L486) · [URL joining](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/shared/src/url.rs#L3-L15)

### Agree the driver settings {#driver-configuration-for-your-solver}

<span id="--wrapping--unwrapping-native-tokens" /><span id="--liquidity-fetching" /><span id="--fairness-checks-for-ebbo" /><span id="--merging-disjoint-solutions" />

Confirm how the driver represents native assets and who inserts any unwrap, which liquidity the engine will receive, and whether the driver can merge compatible solutions. Check that the resulting settlements meet the competition’s fairness and execution requirements in the [competition rules](/cow-protocol/reference/core/auctions/competition-rules).

Sources: [Driver configuration](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/example.toml)

## Coordinate the admission review {#4-kyc-checks-and-onboarding-call}

Bring the team’s contacts, intended network, pool choice, solver strategy and examples of shadow results to the onboarding call. Aim to submit and win solutions in shadow first. For the CoW DAO pool, wait for the team to identify the authorized recipient, required KYC materials and submission channel before sending personal documents. Agree who will monitor the engine, fund the submission account and reconcile payouts.

Use the call to confirm the following details.

- Which network can you start on, and what must happen before you can add others, including Ethereum mainnet?
- Which KYC documents are needed, who receives them, and how long does the review take?
- Is any part of your weekly rewards locked or withheld, beyond the 10% service fee (withheld) and the 20% of remaining rewards due to the HODL rule (locked)?
- Which IP addresses send auctions, if you restrict access to your endpoint?
- What native-token balance should each submission account hold in staging and in production?
- When can you get solver-specific Order Book API access?

## Exercise on-chain settlement in staging {#5-joining-the-staging-barn-competition}

| Handoff | What to check |
| --- | --- |
| **Solver team → operator** | Supply the staging endpoint, chain and a rewards address your team controls both on that chain and on Ethereum mainnet. Verify the address and chain with the operator. |
| **Operator and pool → solver team** | Confirm the driver configuration, submission address, pool vouch and on-chain solver authorization. In the documented CoW DAO pool workflow, the operator manages the driver and submission keys. |
| **Solver team → submission account** | After confirming the address and chain, fund that account with the network’s native currency for gas. Monitor its balance and failed submissions. The rewards address receives accounting transfers. |

For a winning staging bid, record the auction ID, transaction hash, receipt status and executed orders. [Check that the fills match the bid](/build/guides/track-an-order#find-executions-and-confirm-settlement). Resolve timeouts, unexpected reverts or insufficient gas before requesting production. Confirm the treatment of staging costs and incentives with the operator.

## Coordinate production activation {#6-moving-to-production}

Share the staging evidence with the operator. Confirm the production endpoint, network, submission address, vouch, rewards address and go-live window. Watch the first production auctions through submission and receipt. Use the current onboarding agreement for eligibility and timing.

### Reconcile rewards {#7-weekly-rewards-and-accounting}

Keep auction IDs, settlement receipts, gas costs, submission and rewards addresses, and the accounting period together. Check performance rewards, network fees, slippage, applicable service fees and any overdraft against the period’s [accounting record](/cow-protocol/reference/core/auctions/accounting). For production payouts, check Ethereum mainnet for COW transfers and the network where you solved for native-token transfers. Use one rewards address that you control on all of these chains.

Sources: [Rewards FAQ](/solvers/faq#rewards) · [Payout networks](https://github.com/cowprotocol/solver-rewards/blob/2f6a2b7a9c9f95da7aea7f8c6ce00cf8b31d93c3/src/config.py#L23-L25)

### Add a network or quoting endpoint {#8-moving-to-other-networks}

<span id="9-joining-the-mainnet-competition" /><span id="10-joining-the-quoting-competition" />

Agree each additional network with the operator, including Ethereum mainnet. Repeat endpoint configuration, vouching, submission authorization and gas funding for the new chain, and verify the rewards address. The separate quoting competition evaluates price estimates. Coordinate its integration and consult its [reward rules](/cow-protocol/reference/core/auctions/rewards#price-estimation-competition-rewards-cip-88) if you intend to participate.

## Solver FAQ {#11-faq}

<span id="can-we-get-access-to-the-orderbook-api" /><span id="is-there-a-way-to-find-out-the-cow-reward-in-real-time-immediately-after-the-trade" /><span id="what-are-the-environments" /><span id="are-there-any-prerequisites-in-the-shadow-environment-that-we-must-meet-before-being-allowed-to-join-staging" />

[Order Book access](/solvers/faq#order-book-access) · [Payment records](/solvers/faq#rewards) · [Environments](/solvers/faq#environments) · [Moving to staging](/solvers/faq#move-to-staging)
