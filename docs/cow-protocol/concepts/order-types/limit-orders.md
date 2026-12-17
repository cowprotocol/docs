---
sidebar_position: 2
description: "Set the worst price you will accept and the deadline for a limit order on CoW Protocol."
---

# Limit orders

A solver can fill an eligible buy or sell order at its limit or a better price. [Compare order types and capabilities](/protocol/order-types). A market price touching that limit does not ensure a fill. The route must also cover costs, the sell funds must be available, and the settlement must land before expiry.

## How CoW Protocol does limit orders

- **Management.** An EVM wallet can sign an ordinary limit order off-chain. An eligible wallet can sign an off-chain cancellation or a replacement. On-chain invalidation and token approval require transactions. [Cancel or replace an order](/build/guides/cancel-or-replace)
- **Concurrent orders.** Several orders can draw on the same balance and allowance. Filling one can leave too little for another. A partially fillable order can expire with an unfilled remainder.
- **Surplus.** A better execution price can benefit the trader. Compare the net amount received or spent with the signed limit for the executed quantity, accounting for applicable fees. [Price improvement and surplus](../benefits/price-improvement)

## Getting started

Wanting to place a limit order? Check out our [limit order tutorial](/cow-protocol/tutorials/cow-swap/limit). You can also [read about limit orders on our blog.](https://blog.cow.fi/the-cow-has-no-limits-342e7eae8794)
