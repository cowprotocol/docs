---
description: "Look up a settlement transaction in CoW Explorer to see the orders it filled and how it routed trades."
sidebar_position: 3
id: batch-auction
---

# By batch auction

Use the settlement transaction hash as the search key. One EVM auction can select several compatible winning solutions, each with its own settlement attempt. [Auction winner selection](/cow-protocol/concepts/introduction/fair-combinatorial-auction#fairness-and-winner-selection)

The batch auction details page provides:

- A list of orders filled by this settlement transaction
- A graph showing the routing within the settlement

Let's take a look at the example batch auction [`0x35f6...0fac`](https://explorer.cow.fi/tx/0x35f65ec4a9d84e27bdb6844f13e7cb72d9de62e6ef95855181bf577d69300fac) below...

## Orders

In the "Orders" tab, the user can see the orders filled in this transaction. If the user clicks on the respective order ID, they will be taken to the order details page for that order.

![Orders tab with the linked order IDs and sell amounts](/img/explorer/batch_orders-detail.png)

[Full screenshot](/img/explorer/batch_orders.png)

## Settlement graph

This is perhaps one of the most interesting areas, where one can take what was previously an abstract concept of a batch auction, and visualize it in a way that is easy to understand.

This is a visual representation of the routing that was used to settle the batch auction. 

There are two types of visualizations, which can be toggled in the controls at the top right of the graph tab:

![Transfer based and Trade based choices in the graph selector](/img/explorer/batch_graph_selector-detail.png)

[Full screenshot](/img/explorer/batch_graph_selector.png)

### Transfer based

The default visualization method.
This graph shows the orders and token transfers in the selected transaction.
The graph is interactive, and the user can hover over any of the edges to see the amount that was settled between the respective nodes of the graph.

![Transfer graph with the solver, traders and liquidity sources](/img/explorer/batch_graph_transfer-based-detail.png)

[Full screenshot](/img/explorer/batch_graph_transfer-based.png)

### Trade based

This graph shows the tokens traded as nodes, and the edges are the flow between them.
Green arrows denote protocol trades; red arrows represent token flows through the various pools/AMMs/liquidity sources which make the trades possible. 

![Trade graph showing the token nodes and flows](/img/explorer/batch_graph_trade-based-detail.png)

[Full screenshot](/img/explorer/batch_graph_trade-based.png)
