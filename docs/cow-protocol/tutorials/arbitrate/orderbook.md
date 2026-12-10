---
sidebar_position: 1
description: "See how the order book serves quotes, validates orders and stores them for the auction."
---

# Order book

The orderbook is the main API that traders, UIs and other integrations use to interact with CoW Protocol.

See the [Order book implementation](https://github.com/cowprotocol/services/tree/main/crates/orderbook) and the [Order Book API](../../reference/apis/orderbook).

## Overview

By and large the orderbook is a [CRUD](https://en.wikipedia.org/wiki/Create,_read,_update_and_delete) service for the state of the protocol.
It connects to the database which is shared with the [autopilot](./autopilot) to insert or update orders and serves information about existing orders as well as previous trades and auctions.

## Architecture

The standard trader interaction flow can be seen in the following sequence diagram:

```mermaid
sequenceDiagram
    actor User
    participant Order book
    participant Solver1
    User->>Order book: POST /api/v1/quote
    activate Order book
    Order book->>SolverN: quote?
    activate SolverN
    Order book->>Solver1: quote?
    activate Solver1
    Solver1->>Solver1: compute matching for<br> "single order batch"
    SolverN->>SolverN: compute matching for<br> "single order batch"
    Solver1-->>Order book: result
    deactivate Solver1
    SolverN-->>Order book: result
    deactivate SolverN
    Order book->>Order book: verify estimates when requested and possible
    Order book->>Order book: pick best result
    Order book->>Database: store quote
    Order book-->>User: quote
    deactivate Order book
    User->>User: 🖊 Sign order
    User->>Order book: POST /api/v1/orders
    activate Order book
    Order book->>Order book: verify order
    Order book->>Database: fetch quote
    opt if quote not found
      Order book->>Solver1: quote?
      Solver1-->>Order book: result
      Order book->>SolverN: quote?
      SolverN-->>Order book: result
      Order book->>Order book: simulate & pick
    end
    Order book->>Database: insert order
    Order book-->>User: order UID
    deactivate Order book
    User->>User: ⏳ Wait for happy moo
    User->>Order book: GET /api/v2/trades?orderUid=UID
    activate Order book
    Order book->>Database: lookup order
    Database-->>Order book: matching fills
    Order book-->>User: trades
    deactivate Order book
```

After selecting the parameters of their trade, most traders want to see an estimate of how many tokens they will receive in order to pick a reasonable limit price.
For that they send a `/quote` request to the orderbook. 
The orderbook is connected to a subset of solvers that are participating in the competitions (technically their [**drivers**](./solver/driver)) and creates price estimates by sending these solvers a request to solve a batch auction containing just a single order.

The Order Book ranks estimates according to the requested price quality. The response contains quoted order fields and estimated fees. Before signing, the client applies the intended costs, fees and slippage to the variable side to calculate the protected amounts. [Quote amounts and signed limits](/cow-protocol/concepts/how-it-works/how-intents-are-formed#display-estimates-and-protected-amounts)

Once signed, the trader will post the order for inclusion in the next batch.
At this stage the Order Book validates the order and can look up or estimate a quote to check whether the signed limit is outside the market.
Finally it stores the order in the database, so that the autopilot can index it, and returns the unique identifier to the trader.

Now it's the protocol's and solvers' turn to distribute and match the order.
Use the same EVM deployment for [the quote](/cow-protocol/reference/apis/orderbook/post-api-v1-quote), [order creation](/cow-protocol/reference/apis/orderbook/post-api-v1-orders) and reads. To find the order’s fills, call `GET /api/v2/trades?orderUid=UID`, replacing `UID` with the returned order UID. The endpoint takes exactly one of `owner` or `orderUid`. To inspect the ranked proposals for a known auction, call `GET /api/v2/solver_competition/{auction_id}`. Match a winning proposal’s transaction hash to the fill and receipt to verify execution. [Trade lookup](/cow-protocol/reference/apis/orderbook/get-api-v2-trades) · [Competition lookup](/cow-protocol/reference/apis/orderbook/get-api-v2-solver-competition-auction-id)

## Methodology

The orderbook exposes a variety of different endpoints.
The majority of them are simple [REST](https://en.wikipedia.org/wiki/REST) interfaces on top of the data model that is stored in the database.
However, there are some more involved operations, which are worth explaining in more detail:

### Getting quotes

The quoting process piggy-backs on the solver competition.
Solvers are tasked with finding a matching for an auction instance including only one order (the order to be quoted).
These quote auctions have a _significantly_ shorter deadline to solve "quote" auctions as they are fundamentally simpler to solve.

The EVM quote API offers three `priceQuality` modes. For sell orders the trader seeks a larger buy amount. For buy orders the trader seeks a smaller sell amount.

- **`fast`** ranks a subset of the fastest estimates without simulation.
- **`optimal`** ranks the available estimates by promised price without simulation.
- **`verified`** (default) attempts simulation and prefers verified estimates, even if another promises a better price. Check the response’s `verified` field.

Use `verified` or `optimal` when building an order. The [native-price endpoint](/cow-protocol/reference/apis/orderbook/get-api-v1-token-token-native-price) returns the estimated number of native currency base units per base unit of the requested token. [EVM quote endpoint](/cow-protocol/reference/apis/orderbook/post-api-v1-quote)

### Placing orders

Before an order is accepted in the database it is validated.
Validation steps include
- Asserting the order is well formed and all fields are properly encoded
- Transfer simulation or balance and allowance checks according to the order and validation options. Funds can change again before settlement.
- The [signature type](/cow-protocol/reference/core/signing-schemes) is supported and the signature is valid
- The service can resolve and validate the [appData document](/build/concepts/app-data) supplied inline or registered for the specified hash.

The Order Book compares the price against an associated quote for admission checks. The EVM API’s legacy `class` field always returns `limit`; interfaces can use [appData](/build/concepts/app-data) for display labels. [API order class](https://github.com/cowprotocol/services/blob/a43632e1551cd53767703e62285b6ca9f235fdae/crates/orderbook/openapi.yml#L934-L941) It can look up the supplied `quoteId` or request a fresh quote. An otherwise valid order may be accepted as out of market when no liquidity is available for a quote. [Order validation](https://github.com/cowprotocol/services/blob/68421fd67eed073ad361b874fcfb9a6173021574/crates/shared/src/order_validation.rs#L1084-L1101)

## Considerations

The orderbook synchronizes state with the autopilot via a shared database.
It communicates with solvers to produce price estimates.
The Order Book exposes endpoints for registering and retrieving [appData](/cow-protocol/reference/core/intents/app-data) documents by hash.
It also depends on on-chain state for:
- checking the trader has sufficient balance/approval to place the order
- simulate smart contract signatures and hooks


