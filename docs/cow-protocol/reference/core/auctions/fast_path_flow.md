---
id: fast-path
sidebar_position: 5
description: "Follow fast-path competition from the winning quote through the settlement deadline and eligibility for regular auctions."
---

# Fast-path flow

Besides the regular auctions, there is a [fast-path flow](/cow-protocol/concepts/order-types/fast-path-orders) in which the competition among solvers takes place at the quoting stage. A quote request can set the `enableFastPath` flag. If a user then signs an order that matches the winning quote and meets the [fast-path conditions](/cow-protocol/concepts/order-types/fast-path-orders#which-orders-can-use-fast-path), Autopilot selects the solver that provided the winning quote as the winner of the competition.

## Inclusion deadline

Right after the order is created, Autopilot calls the [`/settle_fast_path` endpoint](/cow-protocol/reference/apis/driver) of that solver's driver, with the sell and buy amounts at which the order must be filled and the last block in which the settlement transaction can be included.

The exclusivity window is configured in blocks for each deployment. Autopilot adds that window to the latest observed block number to get the inclusion deadline. Use the absolute block deadline sent to the driver for this attempt.

Configured fast-path windows by network:

- Mainnet: 1 block
- Gnosis chain: 1 block
- Arbitrum: 8 blocks
- Base: 10 blocks
- Avalanche: 2 blocks
- Polygon: 2 blocks
- BNB: 5 blocks
- Linea: 1 block
- Plasma: 2 blocks
- Ink: 2 blocks
- Robinhood: 20 blocks

Sources: [Deadline calculation](https://github.com/cowprotocol/services/blob/a43632e1551cd53767703e62285b6ca9f235fdae/crates/autopilot/src/fast_path.rs#L504-L523)

## Fallback to a regular auction

If no transaction filling the order is included on-chain by that block, the order becomes eligible for subsequent regular auctions, like any other order. For regular-auction eligibility, Autopilot adds the estimated window duration to the observed block’s timestamp.

Sources: [Fast-path scheduling and deadline](https://github.com/cowprotocol/services/blob/68421fd67eed073ad361b874fcfb9a6173021574/crates/autopilot/src/fast_path.rs#L1-L29)

## Scoring and rewards

The fast-path flow can be viewed as a single-order auction held at the quoting stage, so the rules and accounting described in the previous sections apply to it. Each quote response is a bid in this auction, and the settlement transaction for the selected bid must fill the order at the amounts of that bid. The reference score is the best score among non-winning, unfiltered bids, or zero if there are none. The accounting uses deadline and settlement evidence when calculating [performance rewards and penalties](rewards#performance-rewards). Fast-path penalty caps depend on deployment configuration.

Sources: [Reference score implementation](https://github.com/cowprotocol/services/blob/a43632e1551cd53767703e62285b6ca9f235fdae/crates/autopilot/src/fast_path.rs#L590-L618) · [Penalty-cap configuration](https://github.com/cowprotocol/services/blob/a43632e1551cd53767703e62285b6ca9f235fdae/crates/autopilot/src/run.rs#L679-L693)
