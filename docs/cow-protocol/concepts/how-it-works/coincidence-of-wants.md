---
sidebar_position: 2
description: "See how solvers match compatible orders directly, including batches and rings of trades."
title: "Coincidence of wants"
---

**CoW (Coincidence of Wants)**: An economic phenomenon where two parties - each holding the asset that the other needs - exchange assets directly in an equivalent barter.

Thanks to CoW Protocol's batching mechanism, users can make  peer-to-peer swaps in cases where they're trading the same assets.

For example, if one trader in a batch wants to sell \$2,000 of DAI for 0.5 ETH and another trader in the same batch wants to sell 0.5 ETH for $2,000 DAI, a solver may match both traders together when their authorized conditions and execution costs permit it so they can swap assets without tapping into on-chain liquidity - saving them from incurring liquidity provider fees.

Peer matching avoids external pool LP fees on the matched volume and can reduce external calls. Settlement still happens on-chain and can incur network/protocol fees; partial matching or additional order features can require other contracts.

CoWs can cover all or part of the trading volume. If the matched volume is smaller than an intended fill, the solver needs another source for the difference.

## Types of CoWs


### Simple

![Simple CoW](/img/concepts/simple-cow.png)

A simple CoW is where two traders are each selling what the other is buying.
They swap assets with each other instead of interacting with AMM liquidity pools.
A simple CoW can cover both orders in full or match just the overlapping volume.
In the latter case, the remaining volume needs other liquidity if the order is to be filled completely. Both the peer-matched and externally routed portions settle on-chain.

### Batching

![Batching CoW](/img/concepts/batching-cow.png)

Often, a batch auction contains multiple intents from different users who all want to perform the same trade.
Instead of sending their trades individually one by one, solvers can batch all of the intents together and execute them as a single trade on-chain.
Although a batching CoW goes on-chain, this optimization can reduce gas costs by using fewer AMM interactions than separate execution.

### Intermediate

![Intermediate CoW](/img/concepts/intermediate-cow.png)

An intermediate CoW occurs when there are "intermediate" trades that can be settled peer-to-peer.
For example, if one party is trading CRV for USDT and another party is trading USDT for COW, the trades may require an intermediate "ETH" trade.
The first trader may need to go from CRV to ETH and then ETH to USDT.
The second trader may need to go USDT to ETH and then ETH to COW.
In this example, the ETH to USDT trade of the first trader and USDT to ETH trade of the second trader can be filled peer-to-peer as a CoW.

### Multidimensional (ring)

![Multidimensional CoW](/img/concepts/ring-cow.png)

A multidimensional CoW consists of three or more users and shares liquidity between each of their trades.
It often includes multiple assets and relies on the solvers to find the optimal path from each user to the next in order to maximize off-chain liquidity utilization.

While some orders are filled entirely through a CoW, many are only partially filled peer-to-peer.
In these latter cases, a solver must source the remainder from other liquidity to propose a complete fill. It can also leave the order unfilled, or propose a partial fill if authorized. A CoW opportunity alone does not guarantee execution.
