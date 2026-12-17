---
sidebar_position: 9
description: Fast-path orders settle out of competition for faster execution. What they are, when to use them, and how to opt in.
---

# Fast-path orders

On CoW Protocol, orders aren't settled one at a time. They are collected and
solved together in a fair combinatorial auction: in each auction, the protocol
gathers the orders that are ready, solvers compete for the best execution on each
directed token pair, and the winning solutions are submitted on-chain. Solving
orders within an auction is what earns users the best prices, since solvers can
match trades directly against one another (a
[coincidence of wants](../how-it-works/coincidence-of-wants)) and compete on the
surplus they find. The tradeoff is time: putting a (batched) solution together
in every auction means an order waits for the next auction before it settles.

But sometimes speed matters more than the potential benefits of batching. A user
might want their order filled as quickly as possible, still at a fair price with
their limit respected, without waiting for the whole auction cycle and the next
auction to settle. That is what a fast-path order is for. The limit price is still
respected for settling the order; they simply trade the extra surplus a fully
fledged auction can potentially provide for a faster settlement.

A fast-path order reuses the quote the user already holds. Quotes go through
their own solver competition, and the winning quote is the one presented to the
user to sign. Once signed, the solver that provided the winning quote gets the
exclusive right to settle the order on-chain, using the solution it already
produced, within a short window.

## The flow

Fast path is decided at the quote stage, and the order settles in a few steps:

1. The user requests a quote with fast path enabled.
2. Solvers compete for it, and the winning quote is returned to the user.
3. The user signs that quote and places the order.
4. The winning solver settles it directly, outside of a standard auction, within a short
   exclusivity window set by the protocol.
5. If the window passes without a settlement, the order joins the next
   auction like any other order.

The exclusivity window on a fast-path order is set by the protocol.
`validFrom` and fast path are mutually exclusive. `validFrom` sets when a regular
order becomes eligible to enter the auction cycle, whereas fast path settles
right after placement, so a fast-path order ignores `validFrom`.

## Enabling fast path

Fast path is opt-in and changes nothing else about your order. Two things have to
line up:

1. **You opt in.** Set `enableFastPath` in the order's
   [`appData`](/cow-protocol/reference/core/intents/app-data). It is signed with
   the order, so without it an order is never fast-pathed. Eth-flow orders need
   one more step, described in [Eth-flow orders](#eth-flow-orders).
2. **The winning solver settles in time.** The solver that provided the winning
   quote settles the order within the fast-path deadline.

If both hold, the order is fast-pathed. If the solver doesn't settle in time,
the order settles through the normal auction.

## Which orders can use fast path

Fast path only fits orders that are ready to settle the moment they are placed.

Supported:

- **Market (fill-or-kill) orders** signed with
  [`EIP-712`](/cow-protocol/reference/core/signing-schemes#eip-712),
  [`eth_sign`](/cow-protocol/reference/core/signing-schemes#eth_sign) or
  [`ERC-1271`](/cow-protocol/reference/core/signing-schemes#erc-1271)
  (smart-contract wallets).
- **[Eth-flow](/cow-protocol/reference/contracts/periphery/eth-flow) orders**,
  see [Eth-flow orders](#eth-flow-orders).

Not supported, so these settle through the normal auction:

- **Partially fillable orders.**
- **[Pre-signed](/cow-protocol/reference/core/signing-schemes#presign)
  orders.** These aren't supported yet.

### What a fast-path order needs

The order has to use the fast-path quote you received, with the same tokens,
order kind and amount. It also has to be placed before the quote's
`expiration`, and fast-path quotes are short-lived. An order placed after its
quote expired settles through the normal auction.

The order's limit price can't be tighter than the quote minus volume fees. A
looser limit is fine, and the order still settles at the quoted price. An order
whose limit is too tight is rejected with `FastPathLimitTooTight` when it's
placed.

### Partner fees

The quoted amounts already include the protocol's volume fee but not a
[partner fee](/governance/fees/partner-fee). So with a partner fee, signing the
quote unchanged makes the limit too tight. To leave room for it, lower the buy
amount of a sell order, or raise the sell amount of a buy order, by at least the
partner fee.

### Eth-flow orders

An [Eth-flow](/cow-protocol/reference/contracts/periphery/eth-flow) order only
puts its `appData` hash on-chain. Register the full `appData` with the
[Order book API](/cow-protocol/reference/apis/orderbook) before calling
`createOrder`. An Eth-flow order whose `appData` isn't registered is rejected,
and its ETH is refunded once the order expires.

The protocol only picks up an Eth-flow order once its `createOrder` transaction
is mined. That's when the order counts as placed, so the transaction has to be
mined before the fast-path quote expires.

An Eth-flow order can't be rejected when it's placed. If its limit is too tight,
it settles through the normal auction instead.
