---
description: "Find indexed orders for an EVM owner address on the selected network and use filters to locate a missing entry."
sidebar_position: 2
id: address
---

# By user address

For example, below the user has searched for their address [`0x2557...3af7`](
https://explorer.cow.fi/gc/address/0x2557ed03e34f0141722a643589f007836a683af7) that contains multiple orders that were placed on CoW Protocol on Gnosis Chain:

![Orders for the example address with their IDs, sides and sell amounts](/img/explorer/address_overview-detail.png)

[Full screenshot](/img/explorer/address_overview.png)

The address view has filters for cancelled, expired and unsigned orders. Enable those filters when looking for a missing entry. [Explorer address filters](https://github.com/cowprotocol/cowswap/blob/d87fa6ad7445051a1c7d5e98b0130a5920c81306/apps/explorer/src/components/orders/OrdersUserDetailsTable/index.tsx#L194-L212)

<details close>
    <summary>Understanding orders listing details</summary>

| **Field** | **Description** |
|---|---|
| **Order ID** | A shortened display of the order UID. Use the full UID for lookups. |
| **Type** | Sell or buy order. |
| **Sell amount** | The amount and token that the user is selling. |
| **Buy amount** | The amount and token that the user is buying. |
| **Limit price** | The least favorable price the owner authorized for a fill. |
| **Surplus** | The value gained on executed volume compared with the signed limit. [Surplus calculation](/cow-protocol/concepts/benefits/price-improvement) |
| **Created** | The date and time at which the order was submitted. The timezone is based on the browser locale settings. |
| **Status** | The order’s displayed lifecycle and fill progress. |

</details>
