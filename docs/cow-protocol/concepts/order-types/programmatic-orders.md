---
sidebar_position: 4
description: "Choose where to enforce a schedule, oracle trigger or custom condition on an order."
---

# Programmatic orders

A limit sets the worst price you will accept. A schedule, oracle trigger or custom rule adds a separate test for when an order can trade.

## Creating & using programmatic orders

| What you want | Use | What to check |
| --- | --- | --- |
| Trade at a limit price or better before expiry | [Limit order](/build/guides/place-orders) | Set the price bound, expiry and whether partial fills are allowed. If the market already meets your limit, the order can fill immediately. |
| Spread one sell across time windows | [TWAP](/cow-protocol/concepts/order-types/twap-orders) | Set the number and size of the parts, their windows and the minimum per part. A missed part stays unsold. |
| Sell when an oracle price falls to or below a threshold | [Oracle stop-loss](/build/advanced/programmatic-orders/stop-loss) | Choose two price feeds that quote the same currency, a strike, the maximum age of either feed and a separate execution limit. |
| Enforce a condition specific to your integration | [Custom condition](/build/advanced/programmatic-orders/custom-conditional-order) | Encode the terms the account can authorize and verify them when the order is validated at settlement. |

For an oracle stop-loss, the strike and execution limit serve different purposes. For example, use WETH/USD and USDC/USD feeds to offer 1 WETH when the oracle ratio is at or below 1,800 USDC per WETH. A minimum output of 1,750 USDC still applies to the fill. The handler rejects expired orders and nonpositive prices, and asks the relay to check again if a feed is stale or the strike has yet to be reached. A crossed strike can leave the order unfilled if the market offers less than the minimum. This is a contract integration path. Check handler deployments and relay coverage for your network. [Pinned StopLoss handler](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/types/StopLoss.sol#L63-L118)

### Decide where to enforce the condition

A regular EVM wallet (an externally owned account, or EOA) can sign a limit order. Your app can hold that order and submit it when an off-chain signal fires. If the signal reverses after submission, the order can still fill on its signed terms. To require the trigger **at settlement**, use a verifying contract account. [Signing and wallet types](/build/concepts/signing)

A Safe or a custom ERC-1271 account can authorize a handler through ComposableCoW. For a Safe, [configure its fallback handler and settlement-domain verifier](/build/advanced/programmatic-orders/custom-conditional-order#configure-the-safe). For a custom owner, [check the interface probe and validate the returned signature](/cow-protocol/reference/contracts/periphery/composable-cow#signature-verification). When settlement validates a signature, a `BaseConditionalOrder` handler regenerates the order under the current conditions and checks its digest. A relay must still discover or receive the rule, read eligible orders and submit them. Check whether a hosted relay watches your handler on the chosen network, or run your own. [Pinned digest verification](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/BaseConditionalOrder.sol#L24-L39) · [Relay and monitor conditional orders](/build/advanced/programmatic-orders/relay-and-monitor)

CoW Swap’s [EOA TWAP](/cow-protocol/tutorials/cow-swap/twap#eoa-twap) uses a contract account proxy controlled by the connected wallet. The proxy owns the schedule and validates its parts. The EOA authorizes funding from its tokens.

## Getting started

- To trade in CoW Swap, follow [TWAP for a regular EVM wallet or Safe](/cow-protocol/tutorials/cow-swap/twap).
- To integrate a rule, [choose a mechanism](/build/advanced/choose-a-mechanism), then [build a fixed-window handler](/build/advanced/programmatic-orders/custom-conditional-order) and [verify how the relay posts and tracks each part](/build/advanced/programmatic-orders/relay-and-monitor).
