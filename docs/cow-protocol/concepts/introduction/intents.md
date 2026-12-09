---
sidebar_position: 1
description: "See what an EVM trading intent authorizes and how approval, submission and settlement each work."
---

# Intents

A trading intent describes an **acceptable outcome**, rather than prescribing every pool and contract call needed to reach it. For example: sell 1 WETH for at least a specified amount of USDC, deliver it to a chosen receiver, and finish no later than a particular time.

The route can change as liquidity changes while the authorized limits stay fixed. An authorized order can still remain unfilled.

## What the trader authorizes

On the ordinary EVM path, the signed order commits to the sell/buy tokens and amounts, receiver, validity timestamp, buy/sell kind, partial-fill policy, fee amount, balance locations and `appData` hash. The signing domain identifies the settlement deployment and chain ID used at deployment. Supported smart-contract authorization and on-chain pre-signing are alternatives to an externally owned account’s message signature.

For a sell order, the buy amount specifies the minimum return for the full sell quantity; partial fills must respect the corresponding price ratio. For a buy order, the sell amount bounds the price paid for the specified buy quantity. The separate signed `feeAmount`, when nonzero, is charged in the sell token in addition to the traded sell amount, proportionally for partial fills. Modern quote flows can instead reflect costs in the execution amounts. Together, the amounts and fees determine the total debit.

The receiver can differ from the owner whose funds are spent. On EVM, a zero receiver means the owner. The contract verifies the signed `appData` commitment; execution of metadata instructions such as hooks also depends on the integration and competition rules. See the [formal order model](/cow-protocol/reference/core/intents) and [enforcement boundaries](/protocol/security).

## Authorization, approval, submission and settlement

These are distinct steps:

| Step | What it does | What it does not establish |
| --- | --- | --- |
| Authorize the order | Makes particular trading conditions executable through the supported signature/pre-sign scheme. | A fill or a reservation of funds. |
| Approve token spending | Lets the environment-specific Vault Relayer transfer ERC-20 sell tokens during an authorized EVM settlement. | An order, a payment to a solver, or escrow of the approved amount. |
| Submit to the order book | Asks the service to accept and make the order available for execution. | On-chain completion or a guarantee that a solver will include it. |
| Settle | Executes the transaction’s checks and transfers; updates fill state. | Finality before the chain’s confirmation policy is satisfied. |

Ordinary ERC-20 funds stay in the wallet until settlement, so balance and allowance must still be sufficient then. Native-token wrappers, deposits, smart-contract orders and other specialized paths may have different funding steps.

**Solana uses a different authorization path:** an owner-signed creation transaction establishes an order PDA, and token-account delegation authorizes later spending. Sponsored API acceptance can precede on-chain creation; sponsorship is conditional, with no automatic owner-funded fallback. Creation, indexing and settlement are separate observations. See the [Solana lifecycle guide](/cow-protocol/integrate/solana) for creation and settlement tracking.

## Financial benefits of intents

Solvers compete to find routes that satisfy the order while reducing costs or improving the return. [Peer matching](/cow-protocol/concepts/how-it-works/coincidence-of-wants), shared routing and access to private inventory can help. A trader does not need to select every intermediate pool.

The trader still chooses an acceptable price/slippage tolerance, expiry and receiver. A quote is an estimate, and any [surplus](/cow-protocol/concepts/benefits/price-improvement) depends on the actual fill and fees. Delegated settlement also supports [MEV mitigation](/cow-protocol/concepts/benefits/mev-protection).

## Technical benefits of intents

The separation lets applications express constraints once while solvers construct the execution. Batching can reduce external interactions, and solvers submit and pay native gas for the ordinary EVM settlement transaction, recovering applicable costs through the trade economics. Users may still need native gas for approvals, on-chain cancellation or specialized order creation.

Follow [Life of an order](/cow-protocol/concepts/how-it-works/flow-of-an-order) for a worked example, or go straight to a [quickstart](/build).
