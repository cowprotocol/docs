---
description: "Find an order by UID in CoW Explorer and read its status, fill amounts and settlement details."
sidebar_position: 1
---

# By order

Use the `orderUid` returned when the order was placed.

:::note

For brevity, the `orderUid` is referred to as "Order ID" in the explorer, and may be shortened on screen. Copy the full UID to look it up.

:::

## Fill-or-kill

Below is a simple example of Order ID [`56ac15a9`](https://explorer.cow.fi/orders/0x56ac15a9dd943743936e29d45e836e87de20b69ee32481338588922b5cc9ee4a04d84e1d86cfad5ffea5e9ab833276481bf965e46322d6ea) that has been filled:

![Filled status, fill-or-kill order type and executed amounts](/img/explorer/order_overview-detail.png)

[Full screenshot](/img/explorer/order_overview.png)

<details close>
    <summary>Understanding order details</summary>

| **Field** | **Description** |
|---|---|
| **Order ID** | A shortened display of the order UID. Use the full UID for lookups.  |
| **From** | The account that owns the order. For a contract wallet this can be a Safe. |
| **To** | The account address which will/did receive the bought amount. |
| **Transaction hash** | A settlement transaction that executed a fill. If the order filled several times, inspect each fill and its transaction in the fills view. |
| **Status** | The order’s displayed lifecycle and fill progress. |
| **Submission time** | The date and time at which the order was submitted. The timezone is based on the browser locale settings. |
| **Expiration time** | The deadline for further execution. Earlier fills remain settled after expiry. |
| **Type** | Explorer uses the order’s appData for labels such as `Market`, `Limit` or `TWAP` when available, and falls back to the API’s legacy `class` field. `Fill or kill` and `Partial execution` describe the order’s fill policy. [Explorer labels](https://github.com/cowprotocol/cowswap/blob/487c48f110ec4a6cf83992360b3092637a7624c5/apps/explorer/src/utils/getUiOrderType.ts) |
| **Amount** | The total sell and buy amount for this order. Sell amount includes the fee. |
| **Limit price** | The least favorable execution price allowed by the signed amounts. A fill can execute at a better price. |
| **Execution price** | The actual price from the executed amounts. Use the fills and fee details to reconcile the total sell-token debit. |
| **Order surplus** | The value gained on executed volume compared with the signed limit. [Surplus calculation](/cow-protocol/concepts/benefits/price-improvement) |
| **Filled** | Indicates what percentage amount this order has been filled and the amount sold/bought. Amount sold includes the fee. |
| **Fees** | The amount of fees paid for this order. This will show a progressive number for orders with partial fills. |
| **App Data** | The digest of the order metadata. Explorer can show the associated document when available. [appData](/build/concepts/app-data) |

</details>

## Partially fillable

A more complex example may be a user who has placed a _partially fillable_ order. This means that the user has expressed a swap intent for a certain amount of tokens, but the order may be filled in multiple batches. The [limit order form](../cow-swap/limit) offers this option. At protocol level, the signed `partiallyFillable` field controls whether partial execution is allowed.

![Fill progress and View fills button](/img/explorer/order_partial_overview-detail.png)

[Full screenshot](/img/explorer/order_partial_overview.png)

By clicking the "View fills" button, the user can see the fills that have been executed for this order. Fills for the above example are shown below:

![Filled amount and average execution price across fills](/img/explorer/order_partial_fills-detail.png)

[Full screenshot](/img/explorer/order_partial_fills.png)

Here we can see that the order has been 100% filled, but in dozens of batches. For ease of analysis, an overview is shown providing:

- The total amount filled (in this case 100%)
- The average execution price (in this case 0.22134041 ANT for DAI)
- Total surplus (in this case 0.39% / 860.894 DAI)
- The limit price applied across all fills (in this case 0.22222222 ANT for DAI)

## States

Check the displayed status alongside the fills for the full order UID. [Explorer status handling](https://github.com/cowprotocol/cowswap/blob/d87fa6ad7445051a1c7d5e98b0130a5920c81306/apps/explorer/src/utils/operator.ts) · [Order Book lifecycle and auction progress](/reference/order-model/order-statuses)

- **Open** means the order has an open remainder. It may have earlier fills. Auction admission and solver participation are separate.
- **Filled** means the order filled completely. Follow each settlement transaction to verify its transfers.
- **Expired** means the deadline for the unfilled amount passed.
- **Cancelled** means further execution has been stopped in the order book. Earlier fills still count.
- **Partially filled** means some of the authorized amount traded. Check whether the remainder is open, cancelled or expired.
- **Pre-signing** means the Order Book is awaiting on-chain pre-signature authorization.[^presign]

[^presign]: For a Safe order submitted with the pre-sign scheme, check the Safe transaction and the order status after the authorization is confirmed.
