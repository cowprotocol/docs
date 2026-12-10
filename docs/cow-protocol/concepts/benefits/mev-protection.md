---
sidebar_position: 2
description: "See how signed constraints, solver competition and peer matching reduce exposure to MEV on the ordinary EVM order path."
---

# MEV protection

CoW Protocol mitigates particular forms of **maximal extractable value (MEV)** by separating a trader’s order from the transaction that executes its route. MEV includes value gained through transaction inclusion, exclusion or ordering; a sandwich around a public AMM swap is one example.

On the ordinary EVM path, users submit signed intents to an off-chain order book rather than broadcasting their own executable swap into the public mempool. Solvers compete to offer valid execution and take responsibility for sourcing and submitting the settlement. A solver can use private transaction delivery; the intent still reaches order-book services and solvers.

Three mechanisms help in different ways:

- **Signed constraints:** settlement checks the authorized limit, quantities, receiver and validity. A solver must fund or adjust an external route to satisfy those conditions, or the settlement fails.
- **Uniform directional clearing policy:** the competition requires consistent swap prices for the same directed pair within a solution, with hook-cost exceptions. This policy applies within a solution, rather than setting a block-wide price. See [auction scope and enforcement](/cow-protocol/concepts/introduction/fair-combinatorial-auction#uniform-prices-which-scope).
- **Coincidence of Wants:** [peer matching](/cow-protocol/concepts/how-it-works/coincidence-of-wants) can avoid an external AMM interaction for matched volume, reducing that interaction’s sandwich surface. A partially matched order can still require external routing, and all settlement still occurs on-chain.

These mechanisms reduce particular MEV exposures; they do not eliminate all MEV. A wide slippage tolerance still authorizes a wider range of outcomes.

See [Security and guarantees](/protocol/security) for order-flow privacy, inclusion risks and enforcement boundaries. For Solana creation and settlement, see the [Solana lifecycle guide](/cow-protocol/integrate/solana).
