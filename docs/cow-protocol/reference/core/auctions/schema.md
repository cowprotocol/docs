---
sidebar_position: 6
title: Auction instance and solution schema
description: "Look up the fields the EVM driver sends to a solver engine and the trades, prices and interactions it expects back."
---

# Auction instance and solution schema

The EVM reference driver sends an auction to the solver engine’s `POST /solve` endpoint. The engine returns candidate trades, prices and interactions. The driver encodes and simulates them before sending scored candidates to Autopilot. [Engine API](/cow-protocol/reference/apis/solver) · [Driver API](/cow-protocol/reference/apis/driver)

## Instances (input)

For a regular auction, read `id`, `tokens`, `orders`, `liquidity`, `effectiveGasPrice`, `deadline` and `surplusCapturingJitOrderOwners`. The driver can send an empty liquidity list. `effectiveGasPrice` is an integer string in wei per unit of gas. Keep token amounts and prices as integers throughout the calculation.

### `id`

The competition auction ID is a string. On a quote request the driver sends `id: null`, includes `priceQuality` and supplies a `quoteId`. [Driver auction mapping](https://github.com/cowprotocol/services/blob/a43632e1551cd53767703e62285b6ca9f235fdae/crates/driver/src/infra/solver/dto/auction.rs#L70-L87) Use the competition ID to look up a [published EVM competition](/cow-protocol/reference/apis/orderbook/get-api-v2-solver-competition-auction-id).

### `tokens`

The keys are token contract addresses. Each entry describes the token’s decimals, symbol, reference price, settlement buffer balance and whether the token is trusted for internalization. A reference price, when available, is an integer string equal to the number of native-token atoms per token atom, scaled by 10¹⁸. For example, the fixture below uses `"1000000000000000000"` for WETH. Use `availableBalance` and `trusted` when deciding whether to [use internal buffers](#using-internal-buffers).

### `orders`

Each order identifies its UID, owner, token pair, side, fill policy, validity, token source and destination, pre- and post-interactions, appData hash and signature. Route against the driver’s `sellAmount` and `buyAmount`, which are already adjusted for prior partial fills and any volume-based protocol or partner fee. The `fullSellAmount` and `fullBuyAmount` fields give the original signed amounts; they coincide with `sellAmount` and `buyAmount` when there is no partial fill and no volume-based fee (for example, an order between correlated tokens without a partner fee). The balance fields on this interface are `sellTokenSource` and `buyTokenDestination`. The pinned driver retains `class` for compatibility and emits limit orders on this interface. Some orders also carry a [penalty cap](/cow-protocol/reference/core/auctions/rewards#penalty-caps) or [wrapper requirements](/solvers/build/atomic-bundle-orders).

### `deadline`

Return candidates by this UTC timestamp so the driver has time to validate them. A later `/settle` request to the driver carries a separate block deadline.

### `surplusCapturingJitOrderOwners`

These addresses are eligible to capture surplus through [surplus-capturing JIT orders](/cow-protocol/reference/core/auctions/the-problem#surplus-capturing-jit-orders).

### Worked auction {#worked-auction}

This is the complete input to the pinned baseline engine’s direct-swap test. The fixture contains a fill-or-kill WETH sell order buying COW and one constant-product pool. The synthetic UID, presign and `validTo: 0` exercise engine routing. Driver simulation of an executable order also requires matching chain state and a valid authorization. [Upstream request and expected response](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/solvers/src/tests/cases/direct_swap.rs)

Three wire details differ between the Rust implementation and the published OpenAPI at this pin:

| Field | Rust fixture and implementation | Published OpenAPI |
| --- | --- | --- |
| Order `signingScheme` | `"presign"` | Enum spells it `"preSign"` |
| Solution liquidity interaction `id` | String, e.g. `"0"`, referring to the input liquidity ID | Declared as a number |
| Order `fullSellAmount` | Required | Present as a property and omitted from the required list |

The examples preserve the Rust wire values. A validator using the unmodified YAML can reject the first two and miss an absent `fullSellAmount`. [Pinned auction types](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/solvers-dto/src/auction.rs) · [Pinned solution types](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/solvers-dto/src/solution.rs) · [Upstream OpenAPI](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/solvers/openapi.yml)

<div className="cow-wrap-fixture">

```json
{
  "id": "1",
  "tokens": {
    "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2": {
      "decimals": 18,
      "symbol": "WETH",
      "referencePrice": "1000000000000000000",
      "availableBalance": "1412206645170290748",
      "trusted": true
    },
    "0xDEf1CA1fb7FBcDC777520aa7f396b4E015F497aB": {
      "decimals": 18,
      "symbol": "COW",
      "referencePrice": "53125132573502",
      "availableBalance": "740264138483556450389",
      "trusted": true
    }
  },
  "orders": [
    {
      "uid": "0x2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a",
      "sellToken": "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
      "buyToken": "0xDEf1CA1fb7FBcDC777520aa7f396b4E015F497aB",
      "sellAmount": "133700000000000000",
      "fullSellAmount": "133700000000000000",
      "buyAmount": "5900000000000000000000",
      "fullBuyAmount": "6000000000000000000000",
      "validTo": 0,
      "kind": "sell",
      "owner": "0x5b1e2c2762667331bc91648052f646d1b0d35984",
      "partiallyFillable": false,
      "preInteractions": [],
      "postInteractions": [],
      "sellTokenSource": "erc20",
      "buyTokenDestination": "erc20",
      "class": "limit",
      "appData": "0x6000000000000000000000000000000000000000000000000000000000000007",
      "signingScheme": "presign",
      "signature": "0x"
    }
  ],
  "liquidity": [
    {
      "kind": "constantProduct",
      "tokens": {
        "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2": {
          "balance": "3828187314911751990"
        },
        "0xDEf1CA1fb7FBcDC777520aa7f396b4E015F497aB": {
          "balance": "179617892578796375604692"
        }
      },
      "fee": "0.003",
      "id": "0",
      "address": "0x97b744df0b59d93A866304f97431D8EfAd29a08d",
      "router": "0x7a250d5630b4cf539739df2c5dacb4c659f2488d",
      "gasEstimate": "110000"
    }
  ],
  "effectiveGasPrice": "15000000000",
  "deadline": "2106-01-01T00:00:00.000Z",
  "surplusCapturingJitOrderOwners": []
}
```

</div>

## Solutions (output)

Here is the complete expected response for the auction above. Candidate `0` fulfills the auction order by UID. The liquidity interaction selects pool `"0"`. The same identities appear in both messages.

<div className="cow-wrap-fixture">

```json
{
  "solutions": [
    {
      "id": 0,
      "prices": {
        "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2": "5931084729564894506003",
        "0xdef1ca1fb7fbcdc777520aa7f396b4e015f497ab": "131204135000000000"
      },
      "trades": [
        {
          "kind": "fulfillment",
          "order": "0x2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a2a",
          "executedAmount": "131204135000000000",
          "fee": "2495865000000000"
        }
      ],
      "preInteractions": [],
      "interactions": [
        {
          "kind": "liquidity",
          "internalize": false,
          "id": "0",
          "inputToken": "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
          "outputToken": "0xdef1ca1fb7fbcdc777520aa7f396b4e015f497ab",
          "inputAmount": "133700000000000000",
          "outputAmount": "6043910341261930467761"
        }
      ],
      "postInteractions": [],
      "gas": 166391
    }
  ]
}
```

</div>

If the engine finds no feasible trade, return `{"solutions":[]}`. The driver supplies the score when it sends its own candidate to Autopilot.

### `id`

Choose a non-negative integer that distinguishes the engine candidate from every other candidate in this response.

### `prices`

Map each traded user-order token to its clearing price as an integer string. Their ratios determine the exchange rate. Scaling every entry by the same factor preserves those ratios. The fixture contains prices for both WETH and COW.

### `trades`

A `fulfillment` identifies an auction order by UID. A `jit` trade supplies the just-in-time order. `executedAmount` is measured on the order’s fixed side. A separate execution fee, when present, is denominated in sell-token atoms. For the sell order above, the executed amount plus the fee is 133700000000000000 WETH atoms, exactly the input sell amount.

### `interactions`

List calls in execution order. A `liquidity` interaction refers to a source in the auction, while a `custom` interaction supplies its call data. The example routes WETH into the pool and receives COW.

#### Using internal buffers

When the incoming token is trusted and the settlement contract has enough of the outgoing token, the engine can mark an eligible interaction `internalize: true`. The driver can then retain the incoming tokens and pay the outgoing amount from its buffer. The example uses `false`, so the pool interaction is part of the execution. [Buffer policy](/cow-protocol/reference/core/auctions/competition-rules)
