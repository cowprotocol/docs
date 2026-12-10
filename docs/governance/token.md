---
description: "Find COW and vCOW contract addresses and understand token distribution, supply and voting rights."
sidebar_position: 2
---

# Token

At the core of CoW Protocol lies the COW token, which serves as a governance token within the CoW Protocol ecosystem, allowing stakeholders to participate directly in the decision-making processes that guide the protocol's development and evolution. The governance framework is designed to align incentives between the protocol's users, developers, and supporters, creating a robust and community-driven governance system.

## Contract address

### `COW` - main token

The Ethereum contract issues COW. The other addresses below are bridged versions listed by CoW Swap. [CoW Swap token list](https://github.com/cowprotocol/token-lists/blob/5bf08951594e25adfdae8485aaaf72ed813236f4/src/public/CowSwap.json)

| **Chain**    | **COW Token Address**                                                                                                                     |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Ethereum     | [`0xDEf1CA1fb7FBcDC777520aa7f396b4E015F497aB`](https://etherscan.io/token/0xDEf1CA1fb7FBcDC777520aa7f396b4E015F497aB)                     |
| Gnosis Chain | [`0x177127622c4a00f3d409b75571e12cb3c8973d3c`](https://gnosisscan.io/token/0x177127622c4a00f3d409b75571e12cb3c8973d3c) [^bridgedTokens]   |
| Arbitrum One | [`0xcb8b5cd20bdcaea9a010ac1f8d835824f5c87a04`](https://arbiscan.io/token/0xcb8b5cd20bdcaea9a010ac1f8d835824f5c87a04) [^bridgedTokens]     |
| Base         | [`0xc694a91e6b071bf030a18bd3053a7fe09b6dae69`](https://basescan.org/token/0xc694a91e6b071bf030a18bd3053a7fe09b6dae69) [^bridgedTokens]    |
| Polygon      | [`0x2f4efd3aa42e15a1ec6114547151b63ee5d39958`](https://polygonscan.com/token/0x2f4efd3aa42e15a1ec6114547151b63ee5d39958) [^bridgedTokens] |
| Avalanche    | N/A                                                                                                                                       |
| BNB          | [`0x5bfdaa3f7c28b9994b56135403bf1acea02595b0`](https://bscscan.com/token/0x5bfdaa3f7c28b9994b56135403bf1acea02595b0) [^stargateBridge]    |
| Linea        | N/A                                                                                                                                       |
| Plasma       | N/A                                                                                                                                       |
| Ink          | N/A                                                                                                                                       |
| Robinhood    | N/A                                                                                                                                       |

[^bridgedTokens]:
    These contracts were not developed nor deployed by CoW DAO, however, they are the bridged versions of the canonical token from Ethereum, using the official bridges.
    [Omni bridge](https://gnosisscan.io/address/0xf6A78083ca3e2a662D6dd1703c939c8aCE2e268d#code) for Gnosis Chain, [Arbitrum One bridge](https://arbiscan.io/address/0x09e9222e96e7b4ae2a407b98d48e330053351eee#code) for Arbitrum one, [Superbridge](https://basescan.org/tx/0xf76a915b7db279a4e559dbc382462e23cb63615f3d3a87ddf36bd96cedf4ca56) for Base, and [Polygon Bridge](https://portal.polygon.technology/bridge) for Polygon.

[^stargateBridge]:
    These contracts were not developed nor deployed by CoW DAO, however, they are the bridged versions deployed using [Stargate](https://stargate.finance/).

### `vCOW` - vesting token

| **Chain**    | **vCOW Token Address**                                                                                                 |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Ethereum     | [`0xD057B63f5E69CF1B929b356b579Cba08D7688048`](https://etherscan.io/token/0xD057B63f5E69CF1B929b356b579Cba08D7688048)  |
| Gnosis Chain | [`0xc20C9C13E853fc64d054b73fF21d3636B2d97eaB`](https://gnosisscan.io/token/0xc20C9C13E853fc64d054b73fF21d3636B2d97eaB) |
| Arbitrum One | N/A                                                                                                                    |
| Base         | N/A                                                                                                                    |
| Avalanche    | N/A                                                                                                                    |
| Polygon      | N/A                                                                                                                    |
| BNB          | N/A                                                                                                                    |
| Linea        | N/A                                                                                                                    |
| Plasma       | N/A                                                                                                                    |
| Ink          | N/A                                                                                                                    |
| Robinhood    | N/A                                                                                                                    |

## Supply & inflation schedule

Only CoW DAO can mint additional COW on Ethereum. Each mint is limited to 3% of the total supply at the time of minting. At least 365 days must pass after deployment or the previous mint. [Token minting contract](https://github.com/cowprotocol/token/blob/main/src/contracts/mixins/InflationaryToken.sol)

## How many tokens were issued?

There were 1 billion tokens issued during the TGE.

## How were tokens distributed?

The allocation of the initial 1 Billion COW token supply is as follows:

- CoW DAO Treasury: 44.4%. This significant share underscores the community's central role in the protocol's ongoing development and maintenance.

- Team: 15%, rewarding the individuals who have built and continue to enhance the CoW Protocol.

- GnosisDAO: 10%, recognizing their partnership and collaboration in the CoW Protocol venture.

- CoWmunity Airdrop: 10%, ensuring that early users and contributors are acknowledged and retained.

- CoWmunity Investment: 10%, as an option to increase early users' stakes on the protocol in exchange for a financial contribution to the protocol, fostering engagement and long-term commitment from the broader CoW Protocol community.

- CoW Advisory: 0.6%, rewarding strategic guidance and expertise provided to the protocol.

- Investment Round: 10%, providing necessary funding and financial support for the protocol's growth.

## The difference between COW and vCOW

vCOW is a non-transferable claim on COW. Holders can swap the eligible balance for COW at 1:1. Some original allocations were immediately swappable, while vesting allocations unlocked over four years from deployment. [Token distribution contracts](https://github.com/cowprotocol/token#overview)

## How does vCOW affect the circulating supply of COW tokens?

The circulating-supply calculation includes vested, swappable COW held for vCOW holders, even before they convert their claims.

## How is the circulating supply calculated?

The CoW token supply API calculates circulating supply from the canonical Ethereum token, the vesting schedules in its configuration and the COW balances of its listed treasury addresses. [Supply calculation](https://github.com/cowprotocol/cow-token-supply-api/blob/4b6f37f8bcba97b2451d253933832ec00381f0c8/src/supply_handlers.py) · [Included addresses and schedules](https://github.com/cowprotocol/cow-token-supply-api/blob/4b6f37f8bcba97b2451d253933832ec00381f0c8/src/cfg.py)

Circulating Supply = Total Supply - Unvested Tokens - DAO Treasury Holdings

Here's what each of those components means:

1. **Total supply.** Use the canonical Ethereum token’s `totalSupply()` at the measurement block. One billion COW was the initial issuance.
2. **Unvested tokens.** Subtract the unvested portion of each configured schedule. The three schedules in this revision ended in February 2026.
3. **DAO treasury holdings.** Sum the balances at the six configured Ethereum addresses, including the DAO, managed treasury and solver payouts Safes. Subtract that sum once.
